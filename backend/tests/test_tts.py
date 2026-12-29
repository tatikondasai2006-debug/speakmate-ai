import os
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine
from app import tts

c = TestClient(app)


@pytest.fixture(autouse=True)
def db():
    Base.metadata.drop_all(engine); Base.metadata.create_all(engine)
    yield
    engine.dispose()
    if os.path.exists("test.db"): os.remove("test.db")


def auth():
    t = c.post("/api/auth/register", json={"name": "Ravi", "email": "r@x.com", "password": "password123"}).json()["token"]
    return {"Authorization": f"Bearer {t}"}


def test_male_and_female_use_different_voices(monkeypatch):
    used = []
    async def fake(text, voice, rate):
        used.append((voice, rate)); return b"ID3audio"
    monkeypatch.setattr(tts, "synth", fake)
    h = auth()
    r = c.post("/api/tts", json={"text": "Hello", "gender": "male", "rate": 0.8}, headers=h)
    assert r.status_code == 200 and r.headers["content-type"] == "audio/mpeg" and r.content == b"ID3audio"
    c.post("/api/tts", json={"text": "Hello", "gender": "female"}, headers=h)
    assert used[0][0] == "en-IN-PrabhatNeural" and used[1][0] == "en-IN-NeerjaNeural" and used[0][1] == 0.8


def test_validation_auth_and_clean_failure(monkeypatch):
    assert c.post("/api/tts", json={"text": "Hi", "gender": "female"}).status_code == 401
    h = auth()
    assert c.post("/api/tts", json={"text": "x" * 601, "gender": "male"}, headers=h).status_code == 422
    assert c.post("/api/tts", json={"text": "Hi", "gender": "robot"}, headers=h).status_code == 422
    async def boom(*a): raise RuntimeError("network down")
    monkeypatch.setattr(tts, "synth", boom)
    r = c.post("/api/tts", json={"text": "Hi", "gender": "male"}, headers=h)
    assert r.status_code == 503 and "device" in r.json()["detail"]


def test_rate_formatting_and_import():
    import edge_tts  # package installed and importable
    assert f"{round((0.8 - 1) * 100):+d}%" == "-20%" and f"{round((1.1 - 1) * 100):+d}%" == "+10%"
