# MediPredict AI

AI health symptom checker with Firebase Auth and Python ML backend.

## Features
- Email / Google / Apple login
- Symptom checker (Top 5 diseases, ML)
- Vitals form
- Dashboard + history
- Nearby doctors (Google Maps)
- Mobile friendly + dark mode

## Project structure
```
AI-Disease-Prediction/
├── backend/           # Flask API + ML models
│   ├── server.py
│   ├── requirements.txt
│   ├── models/
│   └── train_*.py
├── css/  js/          # Frontend assets
├── *.html             # Pages
├── Dockerfile         # Hugging Face / Docker
├── netlify.toml
└── vercel.json
```

## 1) Run on localhost

**Terminal 1 – API**
```bash
cd backend
pip install -r requirements.txt
python server.py
```

**Terminal 2 – UI**
```bash
# from project root
python -m http.server 8000
```

Open: http://localhost:8000  
Register with email (e.g. `test@gmail.com` / `Test123`).

Optional: open http://127.0.0.1:5000 to use Flask-served UI (same origin).

## 2) Deploy frontend (GitHub → Netlify / Vercel)

1. Push this repo to GitHub  
2. Import on Netlify or Vercel (static site, no build)  
3. Firebase → Authentication → Authorized domains → add your site domain  
4. `js/config.js` auto-uses Render API for non-local hosts  

Render backend (example):
`https://medipredict-ai-4hjr.onrender.com`

## 3) Deploy on Hugging Face Spaces (Docker)

1. Create Space → SDK **Docker**  
2. Upload this full project (or git push to the Space)  
3. Wait until **Running**  
4. Firebase authorized domains → add `*.hf.space` / your space host  
5. Open the Space URL – API + UI on same origin  

Port inside container: **7860**

## 4) Firebase
- Email/Password enabled  
- Google / Apple optional  
- Firestore rules: `allow read, write: if request.auth != null;`

## Disclaimer
Educational use only. Not a medical diagnosis.
