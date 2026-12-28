# Kaushlify — Proof Over Pedigree (नाम नहीं, काम की पहचान)

A blind, skill-first recruitment platform MVP built with **FastAPI + SQLite (PostgreSQL-ready)**, **React + Vite + Tailwind CSS**, English/Hindi toggle, and a **Google Gemini API Blind Skill Evaluation Engine**.

## What Makes Kaushlify Different

1. **Strict API-Level Blindness Guarantee**
   - Unshortlisted applicants are serialized through `BlindApplicantResponse`, which **physically omits** `name`, `college`, `college_tier`, `degree`, `cgpa`, `email`, `portfolio_url`, and `submission_url`.
   - Click **Inspect Raw API JSON** inside the Recruiter view or call `GET /audit/blindness` to verify live that zero PII leaves the server before shortlisting.
   - Real identity is only unlocked via `POST /applications/{id}/shortlist`.

2. **Gemini API Blind Evaluation Engine** ([`backend/evaluator.py`](./backend/evaluator.py))
   - Before anything touches an AI model, a PII scrubber strips emails, phone numbers, URLs, explicit CGPA mentions, and inline name/college strings.
   - **Interactions API (`gemini-helium`)**: Structured JSON output producing explainable rubric scores (`Problem Solving`, `Code Quality`, `Relevance`), evidence highlights, strengths, and growth gaps.
   - **Decisions API (`gemini-decision-2`, `v1beta`)**: Calibrated zero-output-token signals for task requirement alignment (`noul`), copy-paste/template risk (`noul`), and practical engineering depth (`score`, 0–4 rubric).
   - **Zero-key Demo Safety**: If `GEMINI_API_KEY` is blank, the backend seamlessly runs a deterministic offline rubric evaluator so the demo works immediately out of the box.

3. **Live Identity Reveal ("Before vs After")**
   - Pre-seeded with **2 practical jobs** and **4 realistic students** across Tier-1, Tier-2, Tier-3, and Self-Taught backgrounds where a **Tier-3 Nagpur student ranks #1** and a **Self-Taught Ayodhya student ranks #1** on the Data role — purely on proof of work.
   - Clicking **Shortlist & Reveal Identity** opens an animated split modal showing the locked blind card vs the unlocked real identity. Includes a **Re-Blind (Replay Demo)** button so you can replay the moment for judges!

4. **Built for India (Mobile-First + EN | हिंदी)**
   - Bottom navigation on mobile screens and a live English/Hindi toggle in the navbar.

---

## Quick Start (Local)

### 1. Backend (FastAPI on port 8000)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# Optional: paste your GEMINI_API_KEY inside backend\.env to enable live Gemini evaluation
uvicorn main:app --reload --port 8000
```

API docs: http://localhost:8000/docs  
Blindness audit: http://localhost:8000/audit/blindness

### 2. Frontend (React + Vite on port 5173)

```powershell
cd frontend
npm install
npm run dev
```

Open: http://localhost:5173

---

## Docker (Optional)

```powershell
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000

## Cloud Deployment

- **Frontend (Vercel)**: Import `frontend/`, set build command `npm run build`, output `dist`, and env var `VITE_API_URL=https://<your-backend-url>`.
- **Backend (Render / Railway)**: Root directory `backend/`, start command `uvicorn main:app --host 0.0.0.0 --port $PORT`. Set `DATABASE_URL` to your PostgreSQL URL, `GEMINI_API_KEY`, and `ALLOWED_ORIGINS` to your Vercel URL.

## Project Structure

```text
Kaushlify/
├── backend/
│   ├── main.py           # FastAPI app, blind serialization & endpoints
│   ├── evaluator.py      # PII scrubber + Gemini (helium + decision-2) + offline fallback
│   ├── models.py         # SQLAlchemy models (SQLite / PostgreSQL)
│   ├── schemas.py        # Strict BlindApplicantResponse vs ShortlistedApplicantResponse
│   ├── seed.py           # 2 jobs + 4 realistic demo candidates
│   ├── database.py       # DB engine/session setup
│   ├── requirements.txt
│   ├── .env.example
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── i18n.js       # English & Hindi translations
│   │   └── components/
│   │       ├── Navbar.jsx
│   │       ├── ScoreBar.jsx
│   │       ├── IdentityRevealModal.jsx
│   │       ├── StudentView.jsx
│   │       ├── RecruiterView.jsx
│   │       └── AdminView.jsx
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── nginx.conf
│   └── Dockerfile
└── docker-compose.yml
```
