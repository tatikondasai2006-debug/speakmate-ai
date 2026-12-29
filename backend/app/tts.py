"""Server-side text-to-speech with a fixed male and female neural voice.
Uses the free `edge-tts` package (no API key). It relies on Microsoft's online voice service, which is
unofficial, so the frontend falls back to browser voices whenever this endpoint returns an error."""
import asyncio
from collections import OrderedDict
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from . import ratelimit
from .config import settings
from .models import User
from .security import current_user

router = APIRouter(prefix="/api", tags=["tts"])
VOICES = {"female": "en-IN-NeerjaNeural", "male": "en-IN-PrabhatNeural"}
_CACHE_MAX = 64
_audio_cache: OrderedDict[tuple[str, str, float], bytes] = OrderedDict()


class TTSIn(BaseModel):
    text: str = Field(min_length=1, max_length=600)
    gender: Literal["male", "female"]
    rate: float = Field(default=0.95, ge=0.6, le=1.3)


async def synth(text: str, voice: str, rate: float) -> bytes:
    import edge_tts
    pct = round((rate - 1) * 100)
    chunks = []
    async for part in edge_tts.Communicate(text, voice, rate=f"{pct:+d}%").stream():
        if part["type"] == "audio" and part.get("data"):
            chunks.append(part["data"])
    if not chunks:
        raise RuntimeError("no audio returned")
    return b"".join(chunks)


@router.post("/tts")
async def speak(data: TTSIn, user: User = Depends(current_user)):
    if settings.tts_engine != "edge":
        raise HTTPException(503, "Server voices are turned off. Using your device voice instead.")
    ratelimit.check(user.id, limit=60)
    text = data.text.strip()
    if not text:
        raise HTTPException(422, "There is no text to speak.")
    key = (text, VOICES[data.gender], round(data.rate, 2))
    cached = _audio_cache.get(key)
    if cached is not None:
        _audio_cache.move_to_end(key)
        return Response(content=cached, media_type="audio/mpeg")
    try:
        audio = await asyncio.wait_for(synth(text, VOICES[data.gender], data.rate), timeout=8)
    except asyncio.TimeoutError:
        raise HTTPException(503, "Voice generation timed out. Using your device's voice instead.")
    except Exception:
        raise HTTPException(503, "Server voice is unavailable right now. Using your device's voice instead.")
    if not audio:
        raise HTTPException(503, "Voice generation returned empty audio. Using your device's voice instead.")
    _audio_cache[key] = audio
    if len(_audio_cache) > _CACHE_MAX:
        _audio_cache.popitem(last=False)
    return Response(content=audio, media_type="audio/mpeg")


@router.get("/tts/voices")
def voices():
    return {"enabled": settings.tts_engine == "edge", "voices": VOICES}
