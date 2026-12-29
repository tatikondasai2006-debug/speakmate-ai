import os
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(engine); Base.metadata.create_all(engine)
    yield
    engine.dispose()
    if os.path.exists("test.db"): os.remove("test.db")


c = TestClient(app)
U = {"name": "Asha", "email": "Asha@Example.com", "password": "strongpass1"}


def test_register_login_me():
    r = c.post("/api/auth/register", json=U)
    assert r.status_code == 201
    assert c.post("/api/auth/register", json=U).status_code == 409
    t = c.post("/api/auth/login", json={"email": "asha@example.com", "password": U["password"]}).json()["token"]
    assert c.get("/api/auth/me", headers={"Authorization": f"Bearer {t}"}).json()["name"] == "Asha"


def test_bad_login_and_unauthenticated():
    c.post("/api/auth/register", json=U)
    assert c.post("/api/auth/login", json={"email": U["email"], "password": "wrongpass1"}).status_code == 401
    assert c.get("/api/auth/me").status_code == 401


def test_short_password_rejected():
    assert c.post("/api/auth/register", json={**U, "password": "short"}).status_code == 422
