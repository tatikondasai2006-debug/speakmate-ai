from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from . import llm, ratelimit
from .models import User
from .prompts import system_prompt, CATEGORY_BRIEF, LEVEL_BRIEF
from .security import current_user

router = APIRouter(prefix="/api/interview", tags=["interview"])


class Msg(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class TurnIn(BaseModel):
    interviewer_name: str = Field(max_length=40)
    category: str
    level: str
    duration_minutes: int = Field(ge=1, le=60)
    wrap_up: bool = False
    stage: Literal["chat", "topic", "feedback"] | None = None
    stage_start: bool = False
    mode: Literal["interview", "coach"] = "interview"
    messages: list[Msg] = Field(default_factory=list, max_length=80)


@router.post("/turn")
async def turn(data: TurnIn, user: User = Depends(current_user)):
    if data.category not in CATEGORY_BRIEF or data.level not in LEVEL_BRIEF:
        raise HTTPException(422, "Unknown category or level.")
    ratelimit.check(user.id)
    msgs = [{"role": "system", "content": system_prompt(data.interviewer_name, data.category, data.level, data.duration_minutes, data.wrap_up, data.stage, data.stage_start, data.mode)}]
    if not data.messages:
        if data.mode == "coach":
            msgs.append({"role": "user", "content": "[The student has just joined for English practice. Greet them warmly as their friendly coach in one sentence, then ask your first easy speaking question.]"})
        else:
            msgs.append({"role": "user", "content": "[The student has just joined. Greet them by introducing yourself in one sentence, then ask your first question.]"})
    else:
        msgs += [m.model_dump() for m in data.messages]
    try:
        reply = (await llm.chat(msgs, temperature=0.8)).strip()
    except llm.LLMError as e:
        raise HTTPException(503, f"The interviewer is unavailable right now. {e}")
    if not reply:
        raise HTTPException(503, "The interviewer returned an empty response. Please try again.")
    return {"reply": reply}
