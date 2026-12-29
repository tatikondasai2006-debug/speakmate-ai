import json, os
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine, SessionLocal
from app.models import InterviewSession

c = TestClient(app)


@pytest.fixture(autouse=True)
def fresh():
    Base.metadata.drop_all(engine); Base.metadata.create_all(engine)
    yield
    engine.dispose()
    if os.path.exists("test.db"): os.remove("test.db")


def user(email="a@x.com"):
    r = c.post("/api/auth/register", json={"name": "Asha", "email": email, "password": "password123"}).json()
    return r["user"]["id"], {"Authorization": f"Bearer {r['token']}"}


def add(uid, overall, orig="I am going yesterday", cat="hr"):
    rep = {"overall": overall, "scores": {"grammar": overall, "vocabulary": overall, "fluency": overall, "relevance": overall},
           "metrics": {"fillers": {"like": 2}}, "strengths": [], "weaknesses": ["Tenses"], "exercises": ["Describe your day"],
           "corrections": [{"original": orig, "corrected": "I went yesterday", "explanation": "Past", "better_vocabulary": ["Attended"], "alternative": ""}], "improvements": []}
    with SessionLocal() as db:
        s = InterviewSession(user_id=uid, category=cat, level="beginner", interviewer="Meera", duration_minutes=10, overall=overall, report_json=json.dumps(rep))
        db.add(s); db.commit(); return s.id


def test_empty_progress():
    _, h = user()
    assert c.get("/api/progress", headers=h).json()["count"] == 0
    assert c.get("/api/sessions", headers=h).json() == []


def test_progress_and_change():
    uid, h = user()
    for v in (50, 60, 70, 80): add(uid, v)
    p = c.get("/api/progress", headers=h).json()
    assert p["count"] == 4 and p["average"] == 65 and p["best"] == 80 and p["change"] == 20
    assert [t["overall"] for t in p["trend"]] == [50, 60, 70, 80]


def test_sessions_are_private():
    a, ha = user("a@x.com"); _, hb = user("b@x.com")
    sid = add(a, 70)
    assert c.get(f"/api/sessions/{sid}", headers=ha).json()["report"]["overall"] == 70
    assert c.get(f"/api/sessions/{sid}", headers=hb).status_code == 404
    assert c.delete(f"/api/sessions/{sid}", headers=hb).status_code == 404
    assert c.delete(f"/api/sessions/{sid}", headers=ha).status_code == 204


def test_improve_dedupes_from_own_history():
    uid, h = user()
    add(uid, 60); add(uid, 70)
    i = c.get("/api/improve", headers=h).json()
    assert len(i["corrections"]) == 1 and i["vocabulary"] == ["attended"] and i["fillers"] == {"like": 4}


def test_profile_password_and_delete():
    uid, h = user(); add(uid, 60)
    assert c.patch("/api/auth/me", json={"name": "Asha K"}, headers=h).json()["name"] == "Asha K"
    assert c.post("/api/auth/password", json={"current_password": "bad", "new_password": "newpassword1"}, headers=h).status_code == 400
    assert c.post("/api/auth/password", json={"current_password": "password123", "new_password": "newpassword1"}, headers=h).status_code == 200
    assert c.post("/api/auth/login", json={"email": "a@x.com", "password": "newpassword1"}).status_code == 200
    assert c.post("/api/auth/delete-account", json={"password": "wrong"}, headers=h).status_code == 400
    assert c.post("/api/auth/delete-account", json={"password": "newpassword1"}, headers=h).status_code == 200
    assert c.get("/api/auth/me", headers=h).status_code == 401
    with SessionLocal() as db:
        assert db.query(InterviewSession).count() == 0
