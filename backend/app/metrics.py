"""Deterministic speech metrics computed from the real transcript and timings. No LLM involved."""
import re

FILLERS = ["um", "uh", "er", "like", "you know", "basically", "actually", "i mean", "so", "kind of", "sort of"]
HEDGES = ["maybe", "i think", "i guess", "probably", "not sure", "sort of", "kind of"]


def _count(text: str, phrase: str) -> int:
    return len(re.findall(rf"\b{re.escape(phrase)}\b", text))


def compute(answers: list[dict]) -> dict:
    """answers: [{content, words, duration_ms}]"""
    text = " ".join(a["content"] for a in answers).lower()
    words = re.findall(r"[a-z']+", text)
    total = len(words)
    timed = [a for a in answers if a.get("duration_ms", 0) > 3000 and a["words"] > 0]
    wpm = None
    if timed:
        mins = sum(a["duration_ms"] for a in timed) / 60000
        wpm = round(sum(a["words"] for a in timed) / mins)
    fillers = {f: n for f in FILLERS if (n := _count(text, f))}
    repeats = [w for a, w in zip(words, words[1:]) if a == w and len(a) > 1]
    rep_counts: dict[str, int] = {}
    for w in repeats:
        rep_counts[w] = rep_counts.get(w, 0) + 1
    filler_total = sum(fillers.values())
    return {
        "answers": len(answers),
        "total_words": total,
        "avg_answer_words": round(total / len(answers)) if answers else 0,
        "wpm": wpm,
        "pace": None if wpm is None else "slow" if wpm < 100 else "fast" if wpm > 170 else "comfortable",
        "timed_answers": len(timed),
        "filler_total": filler_total,
        "filler_per_100_words": round(100 * filler_total / total, 1) if total else 0,
        "fillers": dict(sorted(fillers.items(), key=lambda kv: -kv[1])[:5]),
        "repeated_words": dict(sorted(rep_counts.items(), key=lambda kv: -kv[1])[:5]),
        "hedging_phrases": sum(_count(text, h) for h in HEDGES),
        "vocab_variety": round(len(set(words)) / total, 2) if total >= 30 else None,
    }
