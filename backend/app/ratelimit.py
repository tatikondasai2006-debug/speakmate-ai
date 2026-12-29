"""Small in-memory rate limiter. Fine for one server process; use Redis if you run several."""
import time
from collections import defaultdict, deque
from fastapi import HTTPException

_hits: dict = defaultdict(deque)


def _prune(q: deque, window: int):
    now = time.monotonic()
    while q and now - q[0] > window:
        q.popleft()
    return now


def check(user_id: int, limit: int = 30, window: int = 60):
    """Count one request for this user; reject when over the limit."""
    q = _hits[("user", user_id)]
    now = _prune(q, window)
    if len(q) >= limit:
        raise HTTPException(429, "You're going a bit fast. Wait a few seconds and try again.")
    q.append(now)


def blocked(key: str, limit: int, window: int) -> bool:
    q = _hits[key]
    _prune(q, window)
    return len(q) >= limit


def record(key: str, window: int):
    q = _hits[key]
    _prune(q, window)
    q.append(time.monotonic())


def clear(key: str):
    _hits.pop(key, None)


def reset():
    _hits.clear()
