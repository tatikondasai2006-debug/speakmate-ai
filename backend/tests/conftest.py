import os
os.environ["DATABASE_URL"] = "sqlite:///./test.db"
import pytest
from app import ratelimit


@pytest.fixture(autouse=True)
def _reset_limits():
    ratelimit.reset()
    yield
