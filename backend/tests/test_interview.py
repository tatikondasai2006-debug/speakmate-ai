import os
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine
from app import llm

c = TestClient(app)
BODY = {"interviewer_name": "Meera", "category": "hr", "level": "beginner", "duration_minutes": 10, "messages": []}


@pytest.fixture(autouse=True)
def setup(monkeypatch):
    Base.metadata.drop_all(engine); Base.metadata.create_all(engine)
    seen = {}
    async def fake(messages, temperature=0.7, json_mode=False):
        seen["messages"] = messages
        return " Hello, I'm Meera. Tell me about yourself. "
    monkeypatch.setattr(llm, "chat", fake)
    yield seen
    engine.dispose()
    if os.path.exists("test.db"): os.remove("test.db")


def auth():
    t = c.post("/api/auth/register", json={"name": "Ravi", "email": "r@x.com", "password": "password123"}).json()["token"]
    return {"Authorization": f"Bearer {t}"}


def test_requires_login():
    assert c.post("/api/interview/turn", json=BODY).status_code == 401


def test_opening_and_context(setup):
    h = auth()
    r = c.post("/api/interview/turn", json=BODY, headers=h)
    assert r.json()["reply"] == "Hello, I'm Meera. Tell me about yourself."
    body = {**BODY, "messages": [{"role": "assistant", "content": "Tell me about yourself."}, {"role": "user", "content": "I study CSE."}]}
    c.post("/api/interview/turn", json=body, headers=h)
    assert setup["messages"][-1]["content"] == "I study CSE."
    assert "ONE question" in setup["messages"][0]["content"]


def test_wrap_up_and_validation(setup):
    h = auth()
    c.post("/api/interview/turn", json={**BODY, "wrap_up": True}, headers=h)
    assert "time is up" in setup["messages"][0]["content"]
    assert c.post("/api/interview/turn", json={**BODY, "category": "nope"}, headers=h).status_code == 422
    assert c.post("/api/interview/turn", json={**BODY, "messages": [{"role": "user", "content": "x" * 2001}]}, headers=h).status_code == 422


def test_llm_failure_is_clean(monkeypatch):
    async def boom(*a, **k): raise llm.LLMError("GROQ_API_KEY is not set")
    monkeypatch.setattr(llm, "chat", boom)
    r = c.post("/api/interview/turn", json=BODY, headers=auth())
    assert r.status_code == 503 and "unavailable" in r.json()["detail"]
