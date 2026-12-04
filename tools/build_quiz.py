#!/usr/bin/env python3
"""Embeds the CyberBilim question bank (data/quiz.json: 5 topics x 20 questions, Kazakh + Russian)
into qalqan-ai.html between the QUIZ markers and adds the Russian strings to i18n/ru.json.
Run: python3 tools/build_quiz.py && python3 build.py"""
import json, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
bank = json.loads((root / "data" / "quiz.json").read_text(encoding="utf8"))
for t in bank["topics"]:
    n = [q for q in bank["items"] if q["t"] == t["id"]]
    assert len(n) == 20, (t["id"], len(n))
    assert sum(q["l"] == "h" for q in n) == 10, t["id"]
quiz = {"topics": [{"id": t["id"], "name": t["kk"]} for t in bank["topics"]],
        "items": [{"t": q["t"], "l": q["l"], "ok": q["ok"], **q["kk"]} for q in bank["items"]]}
js = json.dumps(quiz, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
src = (root / "qalqan-ai.html").read_text(encoding="utf8")
src, n = re.subn(r"/\*QUIZ\*/.*?/\*/QUIZ\*/", lambda _: "/*QUIZ*/" + js + "/*/QUIZ*/", src, count=1, flags=re.S)
assert n == 1, "QUIZ markers not found"
(root / "qalqan-ai.html").write_text(src, encoding="utf8")
ru_path = root / "i18n" / "ru.json"
ru = json.loads(ru_path.read_text(encoding="utf8"))
add = {t["kk"]: t["ru"] for t in bank["topics"]}
for q in bank["items"]:
    for f in ("from", "msg", "why"):
        if q["ru"].get(f): add[q["kk"][f]] = q["ru"][f]
    for a, b in zip(q["kk"]["opts"], q["ru"]["opts"] or []):
        if b: add[a] = b
ru["exact"].update(add)
ru_path.write_text(json.dumps(ru, ensure_ascii=False, indent=1), encoding="utf8")
print("quiz:", len(bank["items"]), "questions,", len(add), "Russian strings")
