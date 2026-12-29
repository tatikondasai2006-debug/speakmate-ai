"""Provider-agnostic LLM client. Both supported providers have free tiers.
Keys are read from the server environment only."""
import asyncio
import httpx
from .config import settings

_client: httpx.AsyncClient | None = None
_client_loop: asyncio.AbstractEventLoop | None = None


def _get_client() -> httpx.AsyncClient:
    """Reuse one keep-alive HTTP client per event loop to skip repeated TLS handshakes."""
    global _client, _client_loop
    loop = asyncio.get_running_loop()
    if _client is None or _client.is_closed or _client_loop is not loop:
        _client = httpx.AsyncClient(
            timeout=settings.llm_timeout_seconds,
            limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
        )
        _client_loop = loop
    return _client


class LLMError(RuntimeError):
    pass


def _friendly_status(provider: str, status: int) -> str:
    if status in (401, 403):
        return f"{provider} API key is invalid or lacks permission. Check the server LLM settings."
    if status == 404:
        return f"{provider} model was not found. Check the configured model name."
    if status == 429:
        return f"{provider} rate limit or quota reached. Please wait and try again."
    if 500 <= status <= 599:
        return f"{provider} service is temporarily unavailable (HTTP {status}). Please try again."
    return f"{provider} request failed (HTTP {status})."


async def chat(messages: list[dict], temperature: float = 0.7, json_mode: bool = False) -> str:
    provider = settings.llm_provider.lower()
    if provider == "groq":
        return await _groq(messages, temperature, json_mode)
    if provider == "gemini":
        return await _gemini(messages, temperature, json_mode)
    raise LLMError("LLM provider is not configured correctly. Use 'groq' or 'gemini'.")


async def _post_json(url: str, *, headers: dict, payload: dict) -> dict:
    try:
        r = await _get_client().post(url, headers=headers, json=payload)
    except httpx.TimeoutException:
        raise LLMError("The AI service timed out. Please try again.")
    except httpx.RequestError:
        raise LLMError("Could not reach the AI service. Check the server internet connection and try again.")
    if r.status_code != 200:
        # Do not include response body (may contain provider details). Status is enough.
        provider = "Gemini" if "googleapis" in url else "Groq"
        raise LLMError(_friendly_status(provider, r.status_code))
    try:
        return r.json()
    except ValueError:
        raise LLMError("The AI service returned an unreadable response. Please try again.")


async def _groq(messages, temperature, json_mode):
    if not settings.groq_api_key:
        raise LLMError("Groq API key is not configured on the server.")
    payload = {"model": settings.groq_model, "messages": messages, "temperature": temperature}
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    else:
        payload["max_tokens"] = 160  # live turns are 1-3 short spoken sentences
    data = await _post_json(
        "https://api.groq.com/openai/v1/chat/completions",
        headers={"Authorization": f"Bearer {settings.groq_api_key}"},
        payload=payload,
    )
    try:
        text = data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError):
        raise LLMError("The AI service returned an unexpected response. Please try again.")
    if not isinstance(text, str) or not text.strip():
        raise LLMError("The AI service returned an empty response. Please try again.")
    return text


async def _gemini(messages, temperature, json_mode):
    if not settings.gemini_api_key:
        raise LLMError("Gemini API key is not configured on the server.")
    system = "\n".join(m["content"] for m in messages if m["role"] == "system")
    contents = [
        {"role": "model" if m["role"] == "assistant" else "user", "parts": [{"text": m["content"]}]}
        for m in messages if m["role"] != "system"
    ]
    body = {"contents": contents, "generationConfig": {"temperature": temperature}}
    if system:
        body["systemInstruction"] = {"parts": [{"text": system}]}
    if json_mode:
        body["generationConfig"]["responseMimeType"] = "application/json"
    else:
        body["generationConfig"]["maxOutputTokens"] = 160
        if "2.5" in settings.gemini_model:
            body["generationConfig"]["thinkingConfig"] = {"thinkingBudget": 0}
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent"
    data = await _post_json(url, headers={"x-goog-api-key": settings.gemini_api_key}, payload=body)
    try:
        parts = data["candidates"][0]["content"]["parts"]
        text = "".join(p.get("text", "") for p in parts if isinstance(p, dict))
    except (KeyError, IndexError, TypeError):
        raise LLMError("The AI service returned an unexpected response. Please try again.")
    if not text.strip():
        raise LLMError("The AI service returned an empty response. Please try again.")
    return text
