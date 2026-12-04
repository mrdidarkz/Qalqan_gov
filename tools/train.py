#!/usr/bin/env python3
"""Trains the on-device Naive Bayes scam classifier and writes model.json.

Features: whole words ("w:") and character 3-grams inside words ("c:"), on text that is lower-cased,
with ё→е and every digit turned into 0. The tokenizer must stay identical to nbFeatures() in
qalqan-ai.html; build.py embeds model.json there.

The model stores one number per feature: log P(f|scam) - log P(f|legit), with Laplace smoothing.
Run: python3 tools/train.py   (prints held-out metrics, then trains on everything)
"""
import json, math, random, re, pathlib
from collections import Counter

root = pathlib.Path(__file__).resolve().parent.parent
items = json.loads((root / "data" / "sms-corpus.json").read_text(encoding="utf8"))["items"]
MAX_FEATURES = 3000
TEMPERATURE = 4.0   # divides the log-odds: Naive Bayes is overconfident on correlated features

def features(text):
    t = text.lower().replace("ё", "е")
    t = re.sub(r"\d", "0", t)
    toks = re.findall(r"[^\W_]+", t)
    out = []
    for w in toks:
        if len(w) >= 2: out.append("w:" + w)
        if len(w) >= 3:
            p = "^" + w + "$"
            out += ["c:" + p[i:i + 3] for i in range(len(p) - 2)]
    return out

def train(data):
    cnt = {"scam": Counter(), "legit": Counter()}
    df = Counter()
    for it in data:
        f = features(it["text"])
        cnt[it["label"]].update(f)
        df.update(set(f))
    vocab = [f for f, n in df.most_common() if n >= 2][:MAX_FEATURES]
    V = len(vocab)
    tot = {k: sum(cnt[k][f] for f in vocab) for k in cnt}
    w = {}
    for f in vocab:
        ls = math.log((cnt["scam"][f] + 1) / (tot["scam"] + V))
        ll = math.log((cnt["legit"][f] + 1) / (tot["legit"] + V))
        w[f] = round(ls - ll, 3)
    ns = sum(1 for it in data if it["label"] == "scam")
    prior = round(math.log(ns / (len(data) - ns)), 3)
    return {"prior": prior, "t": TEMPERATURE, "w": w}

def prob(model, text):
    z = model["prior"] + sum(model["w"].get(f, 0) for f in features(text))
    return 1 / (1 + math.exp(-max(-60, min(60, z / model["t"]))))

def metrics(model, data):
    tp = fp = tn = fn = 0
    for it in data:
        s = prob(model, it["text"]) >= 0.5
        if it["label"] == "scam": tp += s; fn += not s
        else: fp += s; tn += not s
    acc = (tp + tn) / len(data)
    prec = tp / (tp + fp) if tp + fp else 0
    rec = tp / (tp + fn) if tp + fn else 0
    return acc, prec, rec

if __name__ == "__main__":
    data = items[:]
    random.Random(7).shuffle(data)
    cut = int(len(data) * 0.8)
    m = train(data[:cut])
    acc, prec, rec = metrics(m, data[cut:])
    print(f"held-out ({len(data) - cut} messages): accuracy {acc:.2f}, precision {prec:.2f}, recall {rec:.2f}")
    print("  (synthetic data: real-world accuracy will be lower)")
    full = train(data)
    full["meta"] = {"trained_on": len(data), "synthetic": True,
                    "heldout": {"accuracy": round(acc, 3), "precision": round(prec, 3), "recall": round(rec, 3)}}
    (root / "model.json").write_text(json.dumps(full, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print("model.json:", (root / "model.json").stat().st_size // 1024, "KB,", len(full["w"]), "features")
