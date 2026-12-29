import json, os
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine
from app.metrics import compute
from app import llm

c = TestClient(app)
GOOD = {"grammar_score": 70, "vocabulary_score": 60, "fluency_score": 80, "relevance_score": 90, "strengths": ["Clear"],
        "weaknesses": ["Tense"], "corrections": [{"original": "I am going to college yesterday.", "corrected": "I went to college yesterday.", "explanation": "Use past tense.", "better_vocabulary": ["attended"], "alternative": "I attended college yesterday."}],
        "improvements": ["Practise tenses"], "exercises": ["Describe yesterday"]}
TURNS = [{"role": "assistant", "content": "Tell me about yourself."},
         {"role": "user", "content": "Um I am going to college yesterday and I like like coding", "words": 12, "duration_ms": 6000},
         {"role": "assistant", "content": "Nice."}, {"role": "user", "content": "I know Java and Python", "words": 5, "duration_ms": 3500}]
BODY = {"interviewer_name": "Meera", "category": "hr", "level": "beginner", "duration_minutes": 10, "turns": TURNS}


@pytest.fixture(autouse=True)
def setup(monkeypatch):
    Base.metadata.drop_all(engine); Base.metadata.create_all(engine)
    state = {"out": json.dumps(GOOD), "calls": 0}
    async def fake(messages, temperature=0.7, json_mode=False):
        state["calls"] += 1
        return state["out"]
    monkeypatch.setattr(llm, "chat", fake)
    yield state
    engine.dispose()
    if os.path.exists("test.db"): os.remove("test.db")


def auth():
    t = c.post("/api/auth/register", json={"name": "Ravi", "email": "r@x.com", "password": "password123"}).json()["token"]
    return {"Authorization": f"Bearer {t}"}


def test_metrics_are_computed_not_guessed():
    m = compute([{"content": "um I like like coding so much", "words": 7, "duration_ms": 6000},
                 {"content": "I code a lot", "words": 4, "duration_ms": 1000}])
    assert m["wpm"] == 70 and m["pace"] == "slow" and m["timed_answers"] == 1
    assert m["fillers"]["like"] == 2 and m["repeated_words"] == {"like": 1}


def test_report_and_overall_weighting():
    r = c.post("/api/interview/analyze", json=BODY, headers=auth()).json()["report"]
    assert r["overall"] == round(70 * .30 + 60 * .20 + 80 * .25 + 90 * .25)
    assert "pronunciation" in r["notes"] and r["corrections"][0]["corrected"].startswith("I went")


def test_scores_clamped_and_fenced_json(setup):
    setup["out"] = "```json\n" + json.dumps({**GOOD, "grammar_score": 250}) + "\n```"
    assert c.post("/api/interview/analyze", json=BODY, headers=auth()).json()["report"]["scores"]["grammar"] == 100


def test_unreadable_llm_output_and_too_short(setup):
    h = auth()
    setup["out"] = "not json"
    assert c.post("/api/interview/analyze", json=BODY, headers=h).status_code == 502
    assert setup["calls"] == 2
    assert c.post("/api/interview/analyze", json={**BODY, "turns": TURNS[:2]}, headers=h).status_code == 422
    assert c.post("/api/interview/analyze", json=BODY).status_code == 401
