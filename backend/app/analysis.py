import json
import re
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy.orm import Session
from . import llm, ratelimit
from .database import get_db
from .metrics import compute
from .models import User, InterviewSession
from .prompts import CATEGORY_BRIEF, LEVEL_BRIEF, COACH_CATEGORIES
from .security import current_user

router = APIRouter(prefix="/api/interview", tags=["analysis"])
WEIGHTS = {"grammar": 0.30, "vocabulary": 0.20, "fluency": 0.25, "relevance": 0.25}


class Turn(BaseModel):
    role: str
    content: str = Field(min_length=1, max_length=2000)
    words: int = Field(default=0, ge=0, le=2000)
    duration_ms: int = Field(default=0, ge=0, le=900_000)


class AnalyzeIn(BaseModel):
    interviewer_name: str = Field(max_length=40)
    category: str
    level: str
    duration_minutes: int = Field(ge=1, le=60)
    mode: str = "interview"
    turns: list[Turn] = Field(max_length=80)


class Correction(BaseModel):
    original: str
    corrected: str
    explanation: str
    type: str = "grammar"
    example: str = ""
    better_vocabulary: list[str] = []
    alternative: str = ""


class LLMReport(BaseModel):
    grammar_score: int
    vocabulary_score: int
    fluency_score: int
    relevance_score: int
    strengths: list[str] = []
    weaknesses: list[str] = []
    corrections: list[Correction] = []
    improvements: list[str] = []
    exercises: list[str] = []


def _clamp(n: int) -> int:
    return max(0, min(100, int(n)))


def _prompt(level: str, category: str, metrics: dict, mode: str) -> str:
    coach_note = "The student was in a friendly daily English coaching session. Be encouraging and practical." if (mode == "coach" or category in COACH_CATEGORIES) else "The student was in an interview practice session."
    return f"""You are an English speaking coach reviewing a spoken transcript ({CATEGORY_BRIEF.get(category, category)}, {level} level).
{coach_note}
The transcript comes from speech recognition, so ignore missing punctuation, capitalisation and likely recognition errors. Judge only the language the student used.
Measured facts (do not contradict them): {json.dumps({k: metrics[k] for k in ('avg_answer_words','wpm','pace','filler_per_100_words','fillers','repeated_words')})}

Return ONLY a JSON object with exactly these keys:
grammar_score, vocabulary_score, fluency_score, relevance_score: integers 0-100. Be honest, calibrated to a {level} learner; most learners score 40-85.
strengths: 2-4 short specific strings. weaknesses: 2-4 short specific strings.
corrections: up to 6 objects, each {{"original": exact student sentence, "corrected": fixed sentence, "explanation": one simple sentence on the rule, "type": one of grammar|tense|preposition|article|sentence_structure|word_usage|pronunciation|fluency, "example": one short additional example sentence showing the correct pattern, "better_vocabulary": up to 3 stronger simple words or phrases, "alternative": a natural way to say it}}. Only include sentences that really contain an error or weak phrasing. Never invent mistakes: return an empty list if there are none.
improvements: 3-5 actionable strings. exercises: 3-4 short practice tasks the student can do today.
Use simple, kind language. Never be harsh. Do not suggest unnecessarily complicated words."""


async def _ask_llm(system: str, transcript: str) -> LLMReport:
    msgs = [{"role": "system", "content": system}, {"role": "user", "content": transcript}]
    for _ in range(2):
        raw = await llm.chat(msgs, temperature=0.3, json_mode=True)
        raw = re.sub(r"^```(?:json)?|```$", "", raw.strip(), flags=re.M).strip()
        try:
            return LLMReport.model_validate(json.loads(raw))
        except (json.JSONDecodeError, ValidationError):
            continue
    raise HTTPException(502, "The coach returned an unreadable report. Please try again.")


@router.post("/analyze")
async def analyze(data: AnalyzeIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if data.category not in CATEGORY_BRIEF or data.level not in LEVEL_BRIEF:
        raise HTTPException(422, "Unknown category or level.")
    answers = [{"content": t.content, "words": t.words or len(t.content.split()), "duration_ms": t.duration_ms} for t in data.turns if t.role == "user"]
    if len(answers) < 2:
        raise HTTPException(422, "Answer at least two questions to get a useful report.")
    ratelimit.check(user.id, limit=10)
    metrics = compute(answers)
    lines = []
    for t in data.turns:
        lines.append(f"{data.interviewer_name if t.role == 'assistant' else 'Student'}: {t.content}")
    try:
        rep = await _ask_llm(_prompt(data.level, data.category, metrics, data.mode), "\n".join(lines))
    except llm.LLMError as e:
        raise HTTPException(503, f"The coach is unavailable right now. {e}")
    scores = {"grammar": _clamp(rep.grammar_score), "vocabulary": _clamp(rep.vocabulary_score),
              "fluency": _clamp(rep.fluency_score), "relevance": _clamp(rep.relevance_score)}
    overall = round(sum(scores[k] * w for k, w in WEIGHTS.items()))
    report = {
        "overall": overall, "scores": scores, "metrics": metrics,
        "mode": "coach" if (data.mode == "coach" or data.category in COACH_CATEGORIES) else "interview",
        "category": data.category,
        "strengths": rep.strengths[:4], "weaknesses": rep.weaknesses[:4],
        "corrections": [c.model_dump() for c in rep.corrections[:6]],
        "improvements": rep.improvements[:5], "exercises": rep.exercises[:4],
        "notes": {"scores_are_ai_estimates": True, "pronunciation": "Not scored: browser speech recognition gives no reliable audio analysis.", "pauses": "Not measured separately; pace includes thinking time."},
    }
    row = InterviewSession(user_id=user.id, category=data.category, level=data.level, interviewer=data.interviewer_name,
                           duration_minutes=data.duration_minutes, overall=overall, report_json=json.dumps(report))
    db.add(row); db.commit()
    return {"session_id": row.id, "report": report}
