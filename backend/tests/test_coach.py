import json, os
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine
from app import llm

c = TestClient(app)


@pytest.fixture(autouse=True)
def setup(monkeypatch):
    Base.metadata.drop_all(engine); Base.metadata.create_all(engine)
    seen = {}

    async def fake(messages, temperature=0.7, json_mode=False):
        seen.setdefault("calls", []).append({"messages": messages, "temperature": temperature, "json_mode": json_mode})
        if json_mode:
            return json.dumps({
                "grammar_score": 72, "vocabulary_score": 65, "fluency_score": 70, "relevance_score": 80,
                "strengths": ["Clear idea"], "weaknesses": ["Tense mistakes"],
                "corrections": [{"original": "I am going yesterday.", "corrected": "I went yesterday.", "explanation": "Use past tense for yesterday.", "type": "tense", "example": "I went to college yesterday.", "better_vocabulary": ["visited"], "alternative": "I visited yesterday."}],
                "improvements": ["Practice past tense."], "exercises": ["Describe yesterday in 5 sentences."]
            })
        seen["system"] = messages[0]["content"]
        return "That's nice! What did you do after that?"

    monkeypatch.setattr(llm, "chat", fake)
    yield seen
    engine.dispose()
    if os.path.exists("test.db"):
        os.remove("test.db")


def auth():
    t = c.post("/api/auth/register", json={"name": "Ravi", "email": "r@x.com", "password": "password123"}).json()["token"]
    return {"Authorization": f"Bearer {t}"}


def test_coach_turn_uses_friendly_teacher_prompt(setup):
    h = auth()
    body = {"interviewer_name": "Arjun", "category": "coach_daily", "level": "beginner", "duration_minutes": 10, "mode": "coach", "messages": []}
    r = c.post("/api/interview/turn", json=body, headers=h)
    assert r.status_code == 200
    assert "friendly English-speaking coach" in setup["system"]
    assert "kind, patient English teacher" in setup["system"]
    assert "Do not interrupt or correct while the student is speaking" in setup["system"]


def test_coach_category_accepted_and_interview_mode_still_works(setup):
    h = auth()
    r = c.post("/api/interview/turn", json={"interviewer_name": "Meera", "category": "coach_intro", "level": "beginner", "duration_minutes": 10, "mode": "coach", "messages": []}, headers=h)
    assert r.status_code == 200
    # existing interview behavior
    r2 = c.post("/api/interview/turn", json={"interviewer_name": "Meera", "category": "hr", "level": "beginner", "duration_minutes": 10, "messages": []}, headers=h)
    assert r2.status_code == 200
    assert "professional human interviewer" in setup["system"]


def test_analysis_includes_correction_type_and_example(setup):
    h = auth()
    turns = [
        {"role": "assistant", "content": "Tell me about your day."},
        {"role": "user", "content": "I am going yesterday to college.", "words": 6, "duration_ms": 4000},
        {"role": "assistant", "content": "Nice."},
        {"role": "user", "content": "I attended class and meet friends.", "words": 6, "duration_ms": 3500},
    ]
    r = c.post("/api/interview/analyze", json={"interviewer_name": "Arjun", "category": "coach_daily", "level": "beginner", "duration_minutes": 10, "mode": "coach", "turns": turns}, headers=h)
    assert r.status_code == 200
    rep = r.json()["report"]
    assert rep["mode"] == "coach"
    c0 = rep["corrections"][0]
    assert c0["type"] == "tense"
    assert c0["example"] == "I went to college yesterday."


def test_coach_plan_computed_from_real_sessions(setup):
    h = auth()
    # no data yet
    r = c.get("/api/coach/plan", headers=h)
    assert r.status_code == 200
    assert r.json()["has_data"] is False
    # create a session via analyze
    turns = [
        {"role": "assistant", "content": "Tell me about your day."},
        {"role": "user", "content": "I am going yesterday to college.", "words": 6, "duration_ms": 4000},
        {"role": "assistant", "content": "Nice."},
        {"role": "user", "content": "I attended class and meet friends.", "words": 6, "duration_ms": 3500},
    ]
    c.post("/api/interview/analyze", json={"interviewer_name": "Arjun", "category": "coach_daily", "level": "beginner", "duration_minutes": 10, "mode": "coach", "turns": turns}, headers=h)
    r2 = c.get("/api/coach/plan", headers=h)
    body = r2.json()
    assert body["has_data"] is True
    assert len(body["daily_tasks"]) >= 1
    assert "summary" in body
