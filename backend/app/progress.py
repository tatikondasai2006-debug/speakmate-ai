import json
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from .database import get_db
from .models import User, InterviewSession
from .security import current_user

router = APIRouter(prefix="/api", tags=["progress"])


def _mine(db: Session, user: User, newest_first=True):
    order = InterviewSession.created_at.desc() if newest_first else InterviewSession.created_at.asc()
    return db.scalars(select(InterviewSession).where(InterviewSession.user_id == user.id).order_by(order, InterviewSession.id.desc() if newest_first else InterviewSession.id.asc())).all()


def _summary(s: InterviewSession) -> dict:
    r = json.loads(s.report_json)
    mode = r.get("mode") or ("coach" if str(s.category).startswith("coach_") or s.category == "daily15" else "interview")
    return {"id": s.id, "created_at": s.created_at.isoformat(), "category": s.category, "level": s.level,
            "interviewer": s.interviewer, "duration_minutes": s.duration_minutes, "overall": s.overall, "mode": mode, **r["scores"]}


def _week_key(dt: datetime) -> str:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    iso = dt.isocalendar()
    return f"{iso.year}-W{iso.week:02d}"


@router.get("/sessions")
def list_sessions(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return [_summary(s) for s in _mine(db, user)[:100]]


@router.get("/sessions/{sid}")
def get_session(sid: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    s = db.get(InterviewSession, sid)
    if not s or s.user_id != user.id:
        raise HTTPException(404, "Interview not found.")
    return {**_summary(s), "report": json.loads(s.report_json)}


@router.delete("/sessions/{sid}", status_code=204)
def delete_session(sid: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    s = db.get(InterviewSession, sid)
    if not s or s.user_id != user.id:
        raise HTTPException(404, "Interview not found.")
    db.delete(s); db.commit()


@router.get("/progress")
def progress(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = [_summary(s) for s in _mine(db, user, newest_first=False)]
    if not rows:
        return {"count": 0, "trend": [], "average": None, "best": None, "change": None, "by_category": {}, "weekly": [], "practice_minutes": 0}
    trend = rows[-20:]
    overall = [r["overall"] for r in rows]
    change = None
    if len(rows) >= 2:
        k = min(3, len(rows) // 2)
        change = round(sum(overall[-k:]) / k - sum(overall[:k]) / k)
    cats: dict[str, list[int]] = {}
    weekly: dict[str, dict] = defaultdict(lambda: {"week": "", "sessions": 0, "minutes": 0, "avg_overall": 0, "_sum": 0})
    for r in rows:
        cats.setdefault(r["category"], []).append(r["overall"])
        wk = _week_key(datetime.fromisoformat(r["created_at"]))
        w = weekly[wk]
        w["week"] = wk
        w["sessions"] += 1
        w["minutes"] += int(r.get("duration_minutes") or 0)
        w["_sum"] += int(r["overall"])
    weekly_out = []
    for wk in sorted(weekly.keys())[-8:]:
        w = weekly[wk]
        weekly_out.append({"week": wk, "sessions": w["sessions"], "minutes": w["minutes"], "avg_overall": round(w["_sum"] / w["sessions"])})
    return {"count": len(rows), "trend": trend, "average": round(sum(overall) / len(overall)), "best": max(overall),
            "latest": rows[-1], "change": change, "by_category": {c: round(sum(v) / len(v)) for c, v in cats.items()},
            "weekly": weekly_out, "practice_minutes": sum(int(r.get("duration_minutes") or 0) for r in rows)}


@router.get("/improve")
def improve(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Everything here is collected from the user's own past reports, nothing is invented."""
    corrections, seen = [], set()
    vocab, fillers, weak, exercises = Counter(), Counter(), Counter(), []
    for s in _mine(db, user)[:30]:
        r = json.loads(s.report_json)
        for c in r.get("corrections", []):
            key = (c.get("original") or "").strip().lower()
            if key and key not in seen and len(corrections) < 20:
                seen.add(key); corrections.append({**c, "session_id": s.id, "created_at": s.created_at.isoformat()})
            vocab.update(w.strip().lower() for w in c.get("better_vocabulary", []) if isinstance(w, str) and w.strip())
        fillers.update((r.get("metrics") or {}).get("fillers", {}))
        weak.update(w.strip() for w in r.get("weaknesses", []) if isinstance(w, str) and w.strip())
        for e in r.get("exercises", []):
            if isinstance(e, str) and e not in exercises and len(exercises) < 8:
                exercises.append(e)
    return {"corrections": corrections, "vocabulary": [w for w, _ in vocab.most_common(15)],
            "fillers": dict(fillers.most_common(5)), "weaknesses": [w for w, _ in weak.most_common(5)], "exercises": exercises}


@router.get("/coach/plan")
def coach_plan(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Computed from real stored sessions/reports. No fake data."""
    sessions = _mine(db, user)[:30]
    if not sessions:
        return {
            "has_data": False,
            "summary": "Complete a daily English practice session to get a personalized plan.",
            "daily_tasks": ["Do a 10-15 minute Daily English Coach session.", "Speak about your day in 5 sentences.", "Record one answer and listen for filler words."],
            "grammar_focus": [], "vocabulary_focus": [], "conversation_challenges": ["Introduce yourself for 1 minute.", "Describe your college or workplace."],
            "weekly_assessment": "After 3 practice sessions, take one full mock interview and compare your scores.",
            "next_mode": "coach_daily",
        }
    reports = [json.loads(s.report_json) for s in sessions]
    latest = reports[0]
    weak = Counter()
    mistake_types = Counter()
    vocab = Counter()
    fillers = Counter()
    for r in reports:
        weak.update(w.strip() for w in r.get("weaknesses", []) if isinstance(w, str) and w.strip())
        for c in r.get("corrections", []):
            t = (c.get("type") or "grammar").strip().lower().replace(" ", "_")
            mistake_types.update([t])
            vocab.update(w.strip().lower() for w in c.get("better_vocabulary", []) if isinstance(w, str) and w.strip())
        fillers.update((r.get("metrics") or {}).get("fillers", {}))
    top_weak = [w for w, _ in weak.most_common(3)]
    top_types = [t for t, _ in mistake_types.most_common(3)]
    top_vocab = [w for w, _ in vocab.most_common(6)]
    top_fillers = [w for w, _ in fillers.most_common(3)]

    grammar_focus = []
    for t in top_types:
        label = t.replace("_", " ")
        examples = [c.get("example") for c in latest.get("corrections", []) if (c.get("type") or "").lower().replace(" ", "_") == t and c.get("example")]
        grammar_focus.append({"type": label, "practice": f"Practice 5 sentences that fix {label} mistakes.", "example": examples[0] if examples else ""})
    if not grammar_focus and top_weak:
        grammar_focus = [{"type": "speaking clarity", "practice": f"Work on: {top_weak[0]}", "example": ""}]

    vocab_focus = top_vocab[:5]
    daily_tasks = []
    if top_types:
        daily_tasks.append(f"Spend 5 minutes practicing {top_types[0].replace('_',' ')} corrections from your last session.")
    daily_tasks.append("Do one 15-minute Daily English Coach session (conversation + topic + feedback).")
    if top_fillers:
        daily_tasks.append(f"Answer 3 questions while avoiding filler words: {', '.join(top_fillers)}. Pause silently instead.")
    else:
        daily_tasks.append("Answer 3 questions slowly and clearly. Pause silently instead of using fillers.")
    daily_tasks.append("Repeat 3 corrected sentences from your report out loud.")

    challenges = [
        "Tell a 1-minute story about something that happened today.",
        "Explain a technology topic you like in simple English.",
        "Describe a college or work situation and how you handled it.",
    ]
    # pick next mode based on weak areas / variety
    next_mode = "coach_daily"
    cat_counts = Counter(s.category for s in sessions)
    for candidate in ["coach_daily", "coach_intro", "coach_college", "coach_tech", "coach_explain", "coach_situation", "coach_story", "coach_professional", "coach_interview"]:
        if cat_counts[candidate] == 0:
            next_mode = candidate
            break

    recent = [r.get("overall", 0) for r in reports[:3]]
    avg_recent = round(sum(recent) / len(recent)) if recent else None
    summary = f"Based on your last {len(sessions)} session(s), focus on {', '.join(top_weak[:2]) if top_weak else 'clear, complete answers'}."
    if avg_recent is not None:
        summary += f" Your recent average score is {avg_recent}/100."

    return {
        "has_data": True,
        "summary": summary,
        "recent_average": avg_recent,
        "daily_tasks": daily_tasks[:4],
        "grammar_focus": grammar_focus[:4],
        "vocabulary_focus": vocab_focus,
        "filler_words": top_fillers,
        "conversation_challenges": challenges,
        "weekly_assessment": "Do one timed 15-minute coach session and one mock interview this week. Compare grammar and fluency scores.",
        "next_mode": next_mode,
    }
