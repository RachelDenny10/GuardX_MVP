# app.py — balanced scoring (JSON-safe + safe-host override + debug meta + penalty compat)
from flask import Flask, request, jsonify
from flask_cors import CORS
import joblib
from url_feature_extractor import extract_features

app = Flask(__name__)
CORS(app)

MODEL_PATH = 'guardx_text_pipeline.pkl'

# ---- load model + determine safe class index ----
model_pipeline = None
safe_index = 0
classes_ = []
try:
    model_pipeline = joblib.load(MODEL_PATH)
    classes_ = list(getattr(model_pipeline, 'classes_', []))
    # common pipelines: ['ham','spam'] or ['spam','ham']; ham/safe should be the "safe" index
    if 'ham' in classes_:
        safe_index = classes_.index('ham')
    elif 'safe' in classes_:
        safe_index = classes_.index('safe')
    elif 0 in classes_:  # if labels are 0/1 with 0 meaning safe
        safe_index = classes_.index(0)
    else:
        safe_index = 0  # fallback
except Exception as e:
    print("⚠️ Model load error:", e)

# ---- JSON safety helpers (NumPy → Python) ----
def to_py(o):
    try:
        import numpy as np
        if isinstance(o, np.integer):
            return int(o)
        if isinstance(o, np.floating):
            return float(o)
        if isinstance(o, np.ndarray):
            return o.tolist()
    except Exception:
        pass
    return o

classes_serializable = [to_py(c) if not isinstance(c, str) else c for c in classes_]

# ---- heuristics / lists ----
MOCK_BLACKLIST = {"login.verify.com", "secure-account.net", "urgent-transfer.co"}
URGENCY_WORDS = {"urgent","immediately","warning","suspension","deactivated","fraud","verify","login"}

# allow base-domain + any subdomain (e.g., en.wikipedia.org)
SAFE_SUFFIXES = (
    ".google.com",
    ".wikipedia.org",
    ".microsoft.com",
    ".live.com",
    ".github.com",
    ".apple.com",
)
SAFE_EXACT = {
    "google.com","www.google.com","accounts.google.com",
    "wikipedia.org","www.wikipedia.org",
    "microsoft.com","www.microsoft.com","live.com",
    "github.com","www.github.com",
    "apple.com","www.apple.com"
}

def is_safe_host(host: str) -> bool:
    if not host:
        return False
    h = host.lower()
    if h in SAFE_EXACT:
        return True
    return any(h.endswith(sfx) for sfx in SAFE_SUFFIXES)

def calculate_trust_score(text: str, urls_csv: str):
    # 1) base from ML (if model missing, choose neutral-safe)
    if model_pipeline is None:
        base = 0.75
    else:
        probs = model_pipeline.predict_proba([text])[0]
        base = float(probs[safe_index]) if len(probs) > safe_index else float(probs[0])

    # 2) per-link penalties (averaged)
    urls = [u for u in (urls_csv or '').split(',') if u.strip()]
    penalties = []
    checked = 0
    has_known_safe = False
    hit_major = False  # major red flags like IP host or blacklist

    for u in urls:
        f = extract_features(u)
        host = f.get('hostname','')

        if is_safe_host(host):
            has_known_safe = True

        pen = 0.0
        # --- major signals ---
        if any(bad in u for bad in MOCK_BLACKLIST):
            pen += 0.20
            hit_major = True
        if f.get('has_ip_address', 0) == 1:
            pen += 0.22
            hit_major = True
        # --- minor signals ---
        if f.get('url_length', 0) > 120:
            pen += 0.08
        if f.get('suspicious_char_count', 0) >= 1:
            pen += 0.06

        penalties.append(pen)
        checked += 1

    avg_pen = float(sum(penalties)/len(penalties)) if penalties else 0.0

    # 3) urgency penalty
    lower = (text or "").lower()
    urgency = any(w in lower for w in URGENCY_WORDS)
    urgency_pen = 0.05 if urgency else 0.0
    avg_pen += urgency_pen

    # 4) SAFE-HOST OVERRIDE (only if NO major hit)
    if has_known_safe and not hit_major:
        base = max(base, 0.90)
        avg_pen = min(avg_pen, 0.05)

    # 5) combine
    final_score = max(0.0, min(1.0, base - min(avg_pen, 0.5)))

    # 6) DEMO CAPS FOR RELIABILITY
    if hit_major:
        final_score = min(final_score, 0.25)  # force DANGER cap
    elif urgency:
        final_score = min(final_score, 0.70)  # force CAUTION cap

    meta = {
        "base": float(base),
        "avg_penalty": float(avg_pen),
        "links_checked": int(checked),
        "has_known_safe": bool(has_known_safe),
        "hit_major": bool(hit_major),
        "urgency": bool(urgency),
        "classes": classes_serializable
    }
    # ✅ backward-compat for popup code expecting 'penalty'
    meta["penalty"] = meta.get("avg_penalty", 0.0)

    return float(final_score), meta

@app.route('/predict', methods=['POST'])
def predict():
    data = request.get_json(silent=True) or {}
    text = data.get('text', '')
    urls = data.get('urls', '')

    score, meta = calculate_trust_score(text, urls)

    return jsonify({
        'status': 'success',
        'trust_score': round(float(score), 4),
        'detection_method': 'AI+NLP+URL Features',
        'meta': meta,
        'message': f"Trust Score: {float(score):.2f}"
    })

if __name__ == '__main__':
    print("GuardX AI API started on http://127.0.0.1:5000")
    app.run(debug=True, port=5000)
