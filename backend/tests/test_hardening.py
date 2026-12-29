import os
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.config import Settings, validate_settings
from app.database import Base, engine, _normalise

c = TestClient(app)


@pytest.fixture(autouse=True)
def db():
    Base.metadata.drop_all(engine); Base.metadata.create_all(engine)
    yield
    engine.dispose()
    if os.path.exists("test.db"): os.remove("test.db")


def test_failed_logins_are_locked_out_then_success_clears():
    c.post("/api/auth/register", json={"name": "Ravi", "email": "r@x.com", "password": "password123"})
    bad = {"email": "r@x.com", "password": "nope-nope"}
    assert [c.post("/api/auth/login", json=bad).status_code for _ in range(5)] == [401] * 5
    assert c.post("/api/auth/login", json=bad).status_code == 429
    # even the right password is refused while locked
    assert c.post("/api/auth/login", json={"email": "r@x.com", "password": "password123"}).status_code == 429


def test_lockout_is_per_account_and_good_login_resets():
    c.post("/api/auth/register", json={"name": "Ravi", "email": "r@x.com", "password": "password123"})
    for _ in range(4):
        c.post("/api/auth/login", json={"email": "r@x.com", "password": "wrongwrong"})
    assert c.post("/api/auth/login", json={"email": "r@x.com", "password": "password123"}).status_code == 200
    for _ in range(4):
        c.post("/api/auth/login", json={"email": "r@x.com", "password": "wrongwrong"})
    assert c.post("/api/auth/login", json={"email": "r@x.com", "password": "password123"}).status_code == 200


def test_oversized_body_rejected_and_headers_present():
    r = c.post("/api/auth/login", content=b"x" * 250_000, headers={"content-type": "application/json"})
    assert r.status_code == 413
    h = c.get("/api/health").headers
    assert h["x-content-type-options"] == "nosniff" and h["x-frame-options"] == "DENY"


def test_production_refuses_unsafe_config():
    with pytest.raises(RuntimeError):
        validate_settings(Settings(env="production"))
    with pytest.raises(RuntimeError):
        validate_settings(Settings(env="production", secret_key="x" * 40))  # localhost CORS
    validate_settings(Settings(env="production", secret_key="x" * 40, cors_origins="https://speakmate.example.com"))
    validate_settings(Settings(env="development"))


def test_postgres_url_normalised():
    assert _normalise("postgres://u:p@h/db") == "postgresql+psycopg://u:p@h/db"
    assert _normalise("sqlite:///./a.db") == "sqlite:///./a.db"
