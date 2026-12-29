import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi import Request
from fastapi.responses import JSONResponse
from sqlalchemy import text
from .config import settings, validate_settings
from .database import Base, engine
from . import models  # noqa: F401
from .auth import router as auth_router
from .interview import router as interview_router
from .analysis import router as analysis_router
from .progress import router as progress_router
from .tts import router as tts_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("speakmate")

Base.metadata.create_all(engine)

validate_settings(settings)
_prod = settings.env.lower() == "production"
app = FastAPI(title="SpeakMate AI API", version="1.0.0",
              docs_url=None if _prod else "/docs", redoc_url=None, openapi_url=None if _prod else "/openapi.json")


@app.middleware("http")
async def guard(request: Request, call_next):
    size = request.headers.get("content-length")
    if size and size.isdigit() and int(size) > settings.max_body_bytes:
        return JSONResponse({"detail": "Request is too large."}, status_code=413)
    try:
        response = await call_next(request)
    except Exception:
        logger.exception("Unhandled server error")
        return JSONResponse({"detail": "Something went wrong on the server. Please try again."}, status_code=500)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "no-store"
    return response
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(auth_router)
app.include_router(interview_router)
app.include_router(analysis_router)
app.include_router(progress_router)
app.include_router(tts_router)


def _health_payload():
    provider = settings.llm_provider.lower()
    key_set = bool(settings.groq_api_key if provider == "groq" else settings.gemini_api_key)
    db_ok = True
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "database": "ok" if db_ok else "error",
        "llm_provider": provider,
        "llm_key_configured": key_set,
    }


@app.get("/health")
def health():
    return _health_payload()


@app.get("/api/health")
def api_health():
    return _health_payload()
