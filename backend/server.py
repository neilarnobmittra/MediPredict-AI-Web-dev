import os
import sqlite3
import datetime
from functools import wraps

import joblib
import numpy as np
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import bcrypt
import jwt

app = Flask(__name__)
CORS(app)

FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


SECRET_KEY = "ai-disease-prediction-secret-key-2024"
DB_PATH = os.path.join(os.path.dirname(__file__), "database.db")
MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")

# -------------------- Database --------------------
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS predictions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            disease TEXT NOT NULL,
            confidence REAL NOT NULL,
            risk TEXT NOT NULL,
            age REAL,
            bp REAL,
            glucose REAL,
            cholesterol REAL,
            bmi REAL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    """)
    # Demo user
    cur = conn.execute("SELECT id FROM users WHERE email = ?", ("admin@ai.com",))
    if not cur.fetchone():
        hashed = bcrypt.hashpw(b"123456", bcrypt.gensalt()).decode()
        conn.execute(
            "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
            ("Demo User", "admin@ai.com", hashed)
        )
    conn.commit()
    conn.close()

# -------------------- Auth helpers --------------------
def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
        if not token:
            return jsonify({"error": "Token missing"}), 401
        try:
            data = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
            conn = get_db()
            user = conn.execute("SELECT * FROM users WHERE id = ?", (data["user_id"],)).fetchone()
            conn.close()
            if not user:
                return jsonify({"error": "User not found"}), 401
            request.user = dict(user)
        except Exception:
            return jsonify({"error": "Invalid or expired token"}), 401
        return f(*args, **kwargs)
    return decorated

# -------------------- Load ML models --------------------
MODELS = {}
SCALERS = {}
DISEASE_MAP = {
    "Diabetes": "diabetes",
    "Heart Disease": "heart",
    "Kidney Disease": "kidney",
    "Liver Disease": "liver",
    "Stroke": "stroke"
}


# Symptom multi-disease model
SYMPTOM_MODEL = None
SYMPTOM_LE = None
SYMPTOM_LIST = []
DISEASE_SYMPTOM_MAP = {}
SYMPTOM_METRICS = {}

def load_symptom_model():
    global SYMPTOM_MODEL, SYMPTOM_LE, SYMPTOM_LIST, DISEASE_SYMPTOM_MAP, SYMPTOM_METRICS
    try:
        SYMPTOM_MODEL = joblib.load(os.path.join(MODELS_DIR, "symptom_disease_model.joblib"))
        SYMPTOM_LE = joblib.load(os.path.join(MODELS_DIR, "symptom_label_encoder.joblib"))
        SYMPTOM_LIST = joblib.load(os.path.join(MODELS_DIR, "symptom_list.joblib"))
        DISEASE_SYMPTOM_MAP = joblib.load(os.path.join(MODELS_DIR, "disease_symptom_map.joblib"))
        SYMPTOM_METRICS = joblib.load(os.path.join(MODELS_DIR, "symptom_model_metrics.joblib"))
        print(f"Loaded symptom model ({len(SYMPTOM_LE.classes_)} diseases, {len(SYMPTOM_LIST)} symptoms)")
    except Exception as e:
        print(f"Symptom model not loaded: {e}")

def load_models():
    for key, name in DISEASE_MAP.items():
        model_path = os.path.join(MODELS_DIR, f"{name}_model.joblib")
        scaler_path = os.path.join(MODELS_DIR, f"{name}_scaler.joblib")
        if os.path.exists(model_path) and os.path.exists(scaler_path):
            MODELS[key] = joblib.load(model_path)
            SCALERS[key] = joblib.load(scaler_path)
            print(f"Loaded model: {key}")
        else:
            print(f"WARNING: Model not found for {key}")

# -------------------- Routes --------------------

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "message": "AI Disease Prediction Backend running"})

@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not name or not email or not password:
        return jsonify({"error": "Name, email and password are required"}), 400
    if len(password) < 4:
        return jsonify({"error": "Password must be at least 4 characters"}), 400

    conn = get_db()
    try:
        hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
        conn.execute(
            "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
            (name, email, hashed)
        )
        conn.commit()
        user = conn.execute("SELECT id, name, email FROM users WHERE email = ?", (email,)).fetchone()
        token = jwt.encode(
            {"user_id": user["id"], "exp": datetime.datetime.utcnow() + datetime.timedelta(days=7)},
            SECRET_KEY, algorithm="HS256"
        )
        return jsonify({
            "message": "Registration successful",
            "token": token,
            "user": {"id": user["id"], "name": user["name"], "email": user["email"]}
        }), 201
    except sqlite3.IntegrityError:
        return jsonify({"error": "Email already exists"}), 409
    finally:
        conn.close()

@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    conn = get_db()
    user = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    conn.close()

    if not user or not bcrypt.checkpw(password.encode(), user["password"].encode()):
        return jsonify({"error": "Invalid email or password"}), 401

    token = jwt.encode(
        {"user_id": user["id"], "exp": datetime.datetime.utcnow() + datetime.timedelta(days=7)},
        SECRET_KEY, algorithm="HS256"
    )
    return jsonify({
        "message": "Login successful",
        "token": token,
        "user": {"id": user["id"], "name": user["name"], "email": user["email"]}
    })

@app.route("/api/me", methods=["GET"])
@token_required
def me():
    u = request.user
    return jsonify({"id": u["id"], "name": u["name"], "email": u["email"]})

@app.route("/api/profile", methods=["PUT"])
@token_required
def update_profile():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    password = data.get("password") or ""

    conn = get_db()
    if name:
        conn.execute("UPDATE users SET name = ? WHERE id = ?", (name, request.user["id"]))
    if password.strip():
        hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
        conn.execute("UPDATE users SET password = ? WHERE id = ?", (hashed, request.user["id"]))
    conn.commit()
    user = conn.execute("SELECT id, name, email FROM users WHERE id = ?", (request.user["id"],)).fetchone()
    conn.close()
    return jsonify({"message": "Profile updated", "user": dict(user)})

@app.route("/api/predict", methods=["POST"])
@token_required
def predict():
    data = request.get_json() or {}
    disease = data.get("disease")
    try:
        age = float(data.get("age"))
        bp = float(data.get("bp"))
        glucose = float(data.get("glucose"))
        cholesterol = float(data.get("cholesterol"))
        bmi = float(data.get("bmi"))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid numeric inputs"}), 400

    if disease not in MODELS:
        return jsonify({"error": f"Unknown disease model: {disease}"}), 400

    features = np.array([[age, bp, glucose, cholesterol, bmi]])
    scaler = SCALERS[disease]
    model = MODELS[disease]
    features_scaled = scaler.transform(features)

    proba = model.predict_proba(features_scaled)[0]
    # proba[1] = probability of having the disease
    disease_prob = float(proba[1]) * 100
    confidence = round(disease_prob, 1)

    if confidence >= 65:
        risk = "High"
    elif confidence >= 35:
        risk = "Medium"
    else:
        risk = "Low"

    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    conn = get_db()
    cur = conn.execute(
        """INSERT INTO predictions
           (user_id, disease, confidence, risk, age, bp, glucose, cholesterol, bmi, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (request.user["id"], disease, confidence, risk, age, bp, glucose, cholesterol, bmi, now)
    )
    conn.commit()
    pred_id = cur.lastrowid
    conn.close()

    return jsonify({
        "id": pred_id,
        "disease": disease,
        "confidence": confidence,
        "risk": risk,
        "date": now,
        "inputs": {"age": age, "bp": bp, "glucose": glucose, "cholesterol": cholesterol, "bmi": bmi}
    })

@app.route("/api/history", methods=["GET"])
@token_required
def get_history():
    conn = get_db()
    rows = conn.execute(
        """SELECT id, disease, confidence, risk, age, bp, glucose, cholesterol, bmi, created_at as date
           FROM predictions WHERE user_id = ? ORDER BY created_at DESC""",
        (request.user["id"],)
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route("/api/history/<int:pred_id>", methods=["DELETE"])
@token_required
def delete_prediction(pred_id):
    conn = get_db()
    conn.execute(
        "DELETE FROM predictions WHERE id = ? AND user_id = ?",
        (pred_id, request.user["id"])
    )
    conn.commit()
    conn.close()
    return jsonify({"message": "Deleted"})

@app.route("/api/history", methods=["DELETE"])
@token_required
def clear_history():
    conn = get_db()
    conn.execute("DELETE FROM predictions WHERE user_id = ?", (request.user["id"],))
    conn.commit()
    conn.close()
    return jsonify({"message": "History cleared"})

@app.route("/api/analytics", methods=["GET"])
@token_required
def analytics():
    conn = get_db()
    rows = conn.execute(
        "SELECT disease, risk, confidence FROM predictions WHERE user_id = ?",
        (request.user["id"],)
    ).fetchall()
    conn.close()

    total = len(rows)
    low = sum(1 for r in rows if r["risk"] == "Low")
    medium = sum(1 for r in rows if r["risk"] == "Medium")
    high = sum(1 for r in rows if r["risk"] == "High")

    disease_counts = {}
    for r in rows:
        disease_counts[r["disease"]] = disease_counts.get(r["disease"], 0) + 1

    return jsonify({
        "total": total,
        "low": low,
        "medium": medium,
        "high": high,
        "disease_counts": disease_counts
    })

# -------------------- Start --------------------

@app.route("/api/predict-ml", methods=["POST"])
def predict_ml():
    """ML only - no auth, no database. Frontend saves to Firebase."""
    data = request.get_json() or {}
    disease = data.get("disease")
    try:
        age = float(data.get("age"))
        bp = float(data.get("bp"))
        glucose = float(data.get("glucose"))
        cholesterol = float(data.get("cholesterol"))
        bmi = float(data.get("bmi"))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid numeric inputs"}), 400

    if disease not in MODELS:
        return jsonify({"error": f"Unknown disease model: {disease}"}), 400

    features = np.array([[age, bp, glucose, cholesterol, bmi]])
    scaler = SCALERS[disease]
    model = MODELS[disease]
    features_scaled = scaler.transform(features)

    proba = model.predict_proba(features_scaled)[0]
    disease_prob = float(proba[1]) * 100
    confidence = round(disease_prob, 1)

    if confidence >= 65:
        risk = "High"
    elif confidence >= 35:
        risk = "Medium"
    else:
        risk = "Low"

    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    return jsonify({
        "disease": disease,
        "confidence": confidence,
        "risk": risk,
        "date": now,
        "inputs": {"age": age, "bp": bp, "glucose": glucose, "cholesterol": cholesterol, "bmi": bmi}
    })



@app.route("/api/symptoms", methods=["GET"])
def get_symptoms():
    return jsonify({"symptoms": SYMPTOM_LIST, "diseases": list(SYMPTOM_LE.classes_) if SYMPTOM_LE is not None else []})

@app.route("/api/model-metrics", methods=["GET"])
def model_metrics():
    return jsonify(SYMPTOM_METRICS or {})

SPECIALIST_MAP = {
    "Diabetes": "Endocrinologist", "Heart Disease": "Cardiologist", "Hypertension": "Cardiologist",
    "Stroke Risk": "Neurologist", "Kidney Disease": "Nephrologist", "Liver Disease": "Hepatologist",
    "Asthma": "Pulmonologist", "Pneumonia": "Pulmonologist", "Tuberculosis": "Pulmonologist",
    "COVID-19": "General Physician / Infectious Disease", "Influenza": "General Physician",
    "Dengue": "General Physician", "Malaria": "General Physician", "Typhoid": "General Physician",
    "Migraine": "Neurologist", "Gastritis": "Gastroenterologist", "GERD": "Gastroenterologist",
    "Food Poisoning": "Gastroenterologist", "UTI": "Urologist", "Arthritis": "Rheumatologist",
    "Anxiety": "Psychiatrist", "Depression": "Psychiatrist", "Thyroid Disorders": "Endocrinologist",
    "PCOS": "Gynecologist", "Skin Disease": "Dermatologist", "Anemia": "Hematologist",
    "Common Cold": "General Physician", "Viral Fever": "General Physician",
}

PRECAUTIONS = {
    "Diabetes": "Monitor blood sugar, balanced diet, regular exercise, take prescribed medication.",
    "Heart Disease": "Low-salt diet, avoid smoking, moderate exercise, monitor BP and cholesterol.",
    "Hypertension": "Reduce salt, manage stress, exercise, take BP medicines as prescribed.",
    "Stroke Risk": "Control BP, avoid smoking, seek emergency care for sudden weakness or speech issues.",
    "Kidney Disease": "Stay hydrated, control diabetes/BP, limit painkillers, follow renal diet.",
    "Liver Disease": "Avoid alcohol, healthy weight, hepatitis vaccination if advised.",
    "Asthma": "Avoid triggers, use inhaler as prescribed, monitor peak flow.",
    "Pneumonia": "Rest, hydration, complete antibiotics if prescribed, seek care if breathing worsens.",
    "COVID-19": "Isolate if advised, monitor oxygen, hydrate, seek care for severe breathlessness.",
    "Dengue": "Hydration, rest, avoid aspirin, monitor platelets under medical guidance.",
    "Malaria": "Complete antimalarial course, mosquito protection, follow up with doctor.",
    "Migraine": "Rest in dark room, hydration, avoid triggers, prescribed pain relief.",
    "Anxiety": "Breathing exercises, sleep hygiene, limit caffeine, professional counseling if needed.",
    "Depression": "Seek professional help, stay connected, regular routine, never stop meds abruptly.",
    "UTI": "Hydration, complete antibiotics, hygiene, medical review if fever persists.",
    "Food Poisoning": "ORS/hydration, light diet, medical care if severe vomiting or blood in stool.",
    "Common Cold": "Rest, fluids, saline gargles; see doctor if symptoms worsen after a week.",
    "Gastritis": "Avoid spicy/fried food, small meals, avoid empty stomach long hours.",
    "Skin Disease": "Avoid scratching, keep area clean, dermatologist for persistent rash.",
}

@app.route("/api/predict-symptoms", methods=["POST"])
def predict_symptoms():
    if SYMPTOM_MODEL is None:
        return jsonify({"error": "Symptom model not loaded"}), 503

    data = request.get_json() or {}
    selected = data.get("symptoms") or []
    age = data.get("age")
    gender = data.get("gender")

    vec = np.zeros(len(SYMPTOM_LIST))
    matched = []
    for s in selected:
        s_norm = s.strip().lower().replace(" ", "_")
        if s_norm in SYMPTOM_LIST:
            vec[SYMPTOM_LIST.index(s_norm)] = 1
            matched.append(s_norm)
        elif s in SYMPTOM_LIST:
            vec[SYMPTOM_LIST.index(s)] = 1
            matched.append(s)

    if sum(vec) == 0:
        return jsonify({"error": "Please select at least one symptom"}), 400

    proba = SYMPTOM_MODEL.predict_proba([vec])[0]
    top_idx = np.argsort(proba)[::-1][:5]

    results = []
    for idx in top_idx:
        disease = SYMPTOM_LE.classes_[idx]
        conf = round(float(proba[idx]) * 100, 1)
        if conf < 1:
            continue
        typical = DISEASE_SYMPTOM_MAP.get(disease, [])
        matched_for_disease = [s for s in matched if s in typical]
        if conf >= 50:
            severity = "High"
        elif conf >= 25:
            severity = "Medium"
        else:
            severity = "Low"
        results.append({
            "disease": disease,
            "confidence": conf,
            "severity": severity,
            "matched_symptoms": matched_for_disease,
            "specialist": SPECIALIST_MAP.get(disease, "General Physician"),
            "precautions": PRECAUTIONS.get(disease, "Rest, stay hydrated, and consult a doctor if symptoms persist or worsen."),
        })

    return jsonify({
        "predictions": results,
        "selected_symptoms": matched,
        "age": age,
        "gender": gender,
        "disclaimer": "This application provides AI-generated health predictions for educational and informational purposes only. It is not a medical diagnosis and must not replace consultation with a licensed healthcare professional. In case of severe symptoms or a medical emergency, seek immediate medical care."
    })




@app.route("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")

@app.route("/<path:filename>")
def frontend_files(filename):
    # Prefer API 404 for /api/*
    if filename.startswith("api/"):
        return jsonify({"error": "Not found"}), 404
    full = os.path.join(FRONTEND_DIR, filename)
    if os.path.isfile(full):
        return send_from_directory(FRONTEND_DIR, filename)
    # also allow nested paths already covered by filename
    return jsonify({"error": "Not found"}), 404


if __name__ == "__main__":
    init_db()
    load_models()
    load_symptom_model()
    port = int(os.environ.get("PORT", 7860 if os.environ.get("SPACE_ID") else 5000))
    print(f"Server starting on http://0.0.0.0:{port}")
    app.run(host="0.0.0.0", port=port, debug=False)
