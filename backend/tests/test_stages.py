import os
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine
from app import llm

c = TestClient(app)
BODY = {"interviewer_name": "Arjun", "category": "daily15", "level": "beginner", "duration_minutes": 15, "messages": []}


@pytest.fixture(autouse=True)
def setup(monkeypatch):
    Base.metadata.drop_all(engine); Base.metadata.create_all(engine)
    seen = {}
    async def fake(messages, temperature=0.7, json_mode=False):
        seen["system"] = messages[0]["content"]; return "Okay."
    monkeypatch.setattr(llm, "chat", fake)
    yield seen
    engine.dispose()
    if os.path.exists("test.db"): os.remove("test.db")


def auth():
    t = c.post("/api/auth/register", json={"name": "Ravi", "email": "r@x.com", "password": "password123"}).json()["token"]
    return {"Authorization": f"Bearer {t}"}


def test_each_segment_gets_its_own_instructions(setup):
    h = auth()
    c.post("/api/interview/turn", json={**BODY, "stage": "chat"}, headers=h)
    assert "everyday conversation" in setup["system"] and "never correct" in setup["system"].lower()
    c.post("/api/interview/turn", json={**BODY, "stage": "topic", "stage_start": True}, headers=h)
    assert "topic-based speaking" in setup["system"] and "announcing it" in setup["system"]
    c.post("/api/interview/turn", json={**BODY, "stage": "feedback"}, headers=h)
    assert "you DO correct English" in setup["system"] and "never invent" in setup["system"]


def test_bad_stage_rejected_and_other_modes_unchanged(setup):
    h = auth()
    assert c.post("/api/interview/turn", json={**BODY, "stage": "party"}, headers=h).status_code == 422
    c.post("/api/interview/turn", json={**BODY, "category": "hr"}, headers=h)
    assert "Current part of the session" not in setup["system"]
