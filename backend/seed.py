"""Seed realistic Indian hackathon demo data: 2 jobs & 4 students (Tier-3 ranks #1!)."""

from sqlalchemy.orm import Session

from evaluator import evaluate_submission
from models import Application, Job, Student


def seed_database(db: Session) -> None:
    if db.query(Job).count() > 0 or db.query(Student).count() > 0:
        return

    # 4 realistic candidates spanning Tier-3, Tier-2, Tier-1, and Self-Taught backgrounds.
    # Crucially, a Tier-3 Nagpur student earns the highest proof-of-work score!
    students_data = [
        {
            "blind_id": "KF-1042",
            "name": "Aarav Deshmukh",
            "college": "G.H. Raisoni College of Engineering, Nagpur",
            "college_tier": "Tier-3",
            "degree": "B.Tech Computer Science",
            "cgpa": "7.4 / 10",
            "email": "aarav.deshmukh@example.in",
            "portfolio_url": "https://github.com/aarav-builds-nagpur",
            "skills": ["Python", "FastAPI", "React", "SQL", "Redis", "Docker", "pytest"],
        },
        {
            "blind_id": "KF-2087",
            "name": "Sneha Kulkarni",
            "college": "Institute of Engineering & Technology, DAVV Indore",
            "college_tier": "Tier-2",
            "degree": "B.E. Information Technology",
            "cgpa": "8.6 / 10",
            "email": "sneha.kulkarni@example.in",
            "portfolio_url": "https://github.com/sneha-data-indore",
            "skills": ["SQL", "Python", "PostgreSQL", "Pandas", "FastAPI", "React"],
        },
        {
            "blind_id": "KF-3115",
            "name": "Rohan Malhotra",
            "college": "National Institute of Technology, Jaipur",
            "college_tier": "Tier-1",
            "degree": "B.Tech Computer Engineering",
            "cgpa": "9.1 / 10",
            "email": "rohan.malhotra@example.in",
            "portfolio_url": "https://github.com/rohanm-dev",
            "skills": ["Python", "React", "SQL"],
        },
        {
            "blind_id": "KF-4290",
            "name": "Priya Verma",
            "college": "Self-Taught / B.Sc CS, Dr. RML Avadh University, Ayodhya",
            "college_tier": "Self-Taught",
            "degree": "B.Sc Computer Science",
            "cgpa": "7.8 / 10",
            "email": "priya.verma@example.in",
            "portfolio_url": "https://github.com/priya-codes-sql",
            "skills": ["SQL", "Python", "PostgreSQL", "Pandas", "Data Quality", "Analytics"],
        },
    ]

    students = []
    for s in students_data:
        student = Student(**s)
        db.add(student)
        students.append(student)
    db.flush()

    jobs_data = [
        {
            "company_name": "BharatPay Labs",
            "title": "Full-Stack Engineer Intern (Python + React)",
            "description": (
                "Build reliable merchant onboarding APIs and mobile-first dashboards used by "
                "50,000+ kirana stores across Tier-2 and Tier-3 Indian cities."
            ),
            "required_skills": ["Python", "FastAPI", "React", "SQL", "Rate Limiting"],
            "task_prompt": (
                "Design a FastAPI endpoint + React state pattern for idempotent UPI payout retries. "
                "Explain how you handle duplicate webhook calls, rate limiting, validation errors, "
                "and empty/loading states on slow 3G mobile networks."
            ),
            "location": "Bengaluru / Remote (India)",
            "compensation": "₹40,000/mo stipend",
        },
        {
            "company_name": "KisanPulse Analytics",
            "title": "Data & Backend Analyst Intern",
            "description": (
                "Turn mandi price feeds and logistics timestamps into clean, trustworthy SQL pipelines "
                "and FastAPI endpoints for regional agri-cooperatives."
            ),
            "required_skills": ["SQL", "Python", "Pandas", "PostgreSQL", "Data Quality"],
            "task_prompt": (
                "Write a SQL query (or pipeline plan) to flag duplicate mandi price entries and "
                "compute a 7-day rolling median price per district. Explain how you handle null "
                "timestamps, schema drift, and automated anomaly alerts."
            ),
            "location": "Pune / Hybrid",
            "compensation": "₹32,000/mo stipend",
        },
    ]

    jobs = []
    for j in jobs_data:
        job = Job(**j)
        db.add(job)
        jobs.append(job)
    db.flush()

    # Seed realistic submissions with clear quality differentiation (NO bias toward pedigree!)
    submissions = [
        # Job 0: Aarav (Tier-3) ranks #1 with exceptional engineering submission!
        {
            "job": jobs[0],
            "student": students[0],
            "submission_url": "https://github.com/aarav-builds-nagpur/upi-idempotent-demo",
            "submission_text": (
                "Idempotent UPI Payout Retry Design (FastAPI + React):\n\n"
                "```python\n"
                "from fastapi import FastAPI, Header, HTTPException\n"
                "async def trigger_payout(payload: PayoutIn, idempotency_key: str = Header(...)):\n"
                "    # Atomic INSERT ... ON CONFLICT prevents race condition on double clicks\n"
                "    existing = await db.fetch_one('SELECT status, response FROM payouts WHERE idem_key = :k', {'k': idempotency_key})\n"
                "    if existing:\n"
                "        return existing['response']  # Safe duplicate webhook return\n"
                "    if not rate_limiter.allow(payload.merchant_id, limit=10, window_sec=60):\n"
                "        raise HTTPException(status_code=429, detail='Rate limit exceeded')\n"
                "    try:\n"
                "        return await call_upi_gateway_with_backoff(payload, timeout=4.0)\n"
                "    except TimeoutError:\n"
                "        await enqueue_reconciliation_job(idempotency_key)\n"
                "        return {'status': 'pending_reconciliation'}\n"
                "```\n\n"
                "Edge cases & trade-offs:\n"
                "- Duplicate webhook calls: unique DB index on `(idem_key, event_id)` + transaction lock gives O(1) lookup and guarantees zero double debit.\n"
                "- Validation: strict Pydantic bounds on INR paise integers (never floats) to eliminate rounding bugs.\n"
                "- React slow 3G UX: persist `idempotency_key` in React state via `useState` + `localStorage` before POST, show explicit pending/retry states, disable double-submit, and fallback to cached status polling on timeout.\n"
                "- Tests: pytest suite asserting concurrent duplicate POSTs return identical payout_id and 429 on 11th request."
            ),
        },
        # Job 0: Sneha (Tier-2) strong #2
        {
            "job": jobs[0],
            "student": students[1],
            "submission_url": "https://github.com/sneha-data-indore/payout-api",
            "submission_text": (
                "For idempotent UPI payouts in FastAPI, I require an `Idempotency-Key` header generated in React using `crypto.randomUUID()` when the user opens the confirm screen.\n\n"
                "Backend flow:\n"
                "1. Pydantic validation checks amount > 0 and valid VPA regex.\n"
                "2. Check PostgreSQL `payout_logs` table with a UNIQUE index on `idempotency_key`. If found, return the cached JSON response immediately.\n"
                "3. Use Redis sliding window rate limiting per merchant ID (returns HTTP 429 with Retry-After header).\n"
                "4. On gateway error or timeout, return 202 Accepted and retry with exponential backoff.\n\n"
                "React state pattern: use a finite state machine (`idle -> submitting -> pending -> verified | failed`) so slow 3G networks show clear progress and never lose the retry key."
            ),
        },
        # Job 0: Rohan (Tier-1) ranks #3 because submission is high-level/vague despite 9.1 CGPA & NIT!
        {
            "job": jobs[0],
            "student": students[2],
            "submission_url": None,
            "submission_text": (
                "I would create a FastAPI POST endpoint for UPI payouts and store transactions in SQL. "
                "To avoid duplicate payments we can check if the transaction already exists before sending money again. "
                "On React, I will show a loading spinner while the request runs and display an error message if it fails. "
                "I am a fast learner and very passionate about coding and full-stack development."
            ),
        },
        # Job 1: Priya (Self-Taught / Ayodhya) ranks #1 on SQL & data quality proof!
        {
            "job": jobs[1],
            "student": students[3],
            "submission_url": "https://github.com/priya-codes-sql/mandi-rolling-analytics",
            "submission_text": (
                "```sql\n"
                "WITH deduped AS (\n"
                "    SELECT district, commodity, price_inr,\n"
                "           COALESCE(recorded_at, ingested_at) AS event_ts,\n"
                "           ROW_NUMBER() OVER (\n"
                "               PARTITION BY district, commodity, DATE(COALESCE(recorded_at, ingested_at)), mandi_code\n"
                "               ORDER BY ingested_at DESC\n"
                "           ) AS rn\n"
                "    FROM mandi_prices\n"
                "    WHERE price_inr > 0 AND price_inr < 500000\n"
                ")\n"
                "SELECT district, commodity, event_ts,\n"
                "       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price_inr)\n"
                "         OVER (PARTITION BY district, commodity ORDER BY event_ts\n"
                "               RANGE BETWEEN INTERVAL '6 days' PRECEDING AND CURRENT ROW) AS median_7d\n"
                "FROM deduped\n"
                "WHERE rn = 1;\n"
                "```\n\n"
                "Data Quality & Edge Cases:\n"
                "- Null timestamps: `COALESCE(recorded_at, ingested_at)` plus a dead-letter metric tracking fallback % so silent feed lag triggers an alert.\n"
                "- Schema drift: validate incoming batches with a strict Pydantic contract in Python/Pandas before upsert; quarantine unexpected column types instead of breaking the pipeline.\n"
                "- Anomaly alerts: flag daily price spikes > 3x IQR vs the 7-day rolling median and index `(district, commodity, event_ts)` for O(log n) range scans in PostgreSQL."
            ),
        },
        # Job 1: Sneha (Tier-2) strong #2 on Data Analyst
        {
            "job": jobs[1],
            "student": students[1],
            "submission_url": "https://github.com/sneha-data-indore/mandi-pipeline",
            "submission_text": (
                "I handle duplicate mandi price rows with a SQL CTE using `ROW_NUMBER() OVER (PARTITION BY mandi_id, crop, price_date ORDER BY updated_at DESC)` and filtering `WHERE rn = 1`.\n\n"
                "In Python with Pandas, I drop rows with null timestamps into an audit table, enforce numeric dtypes for schema drift checks, and calculate a 7-day rolling median per district using `groupby('district')['price'].rolling('7D').median()`.\n"
                "Trade-off: SQL window functions push heavy aggregation into PostgreSQL with proper composite index support, reducing memory bottlenecks compared to loading full tables into Pandas."
            ),
        },
    ]

    for item in submissions:
        job: Job = item["job"]
        student: Student = item["student"]
        result = evaluate_submission(
            task_prompt=job.task_prompt,
            required_skills=job.required_skills,
            submission_text=item["submission_text"],
            candidate_skills=student.skills,
            submission_url=item["submission_url"],
            strip_terms=[student.name, student.college, student.email],
        )
        app = Application(
            job_id=job.id,
            student_id=student.id,
            submission_text=item["submission_text"],
            submission_url=item["submission_url"],
            status="applied",
            skill_score=result["skill_score"],
            problem_solving_score=result["problem_solving_score"],
            code_quality_score=result["code_quality_score"],
            relevance_score=result["relevance_score"],
            skill_match_pct=result["skill_match_pct"],
            authenticity_status=result["authenticity_status"],
            authenticity_score=result["authenticity_score"],
            authenticity_notes=result["authenticity_notes"],
            ai_summary=result["ai_summary"],
            ai_strengths=result["ai_strengths"],
            ai_gaps=result["ai_gaps"],
            evidence_highlights=result["evidence_highlights"],
            bias_stripped_fields=result["bias_stripped_fields"],
            evaluation_engine=result["evaluation_engine"],
            decision_metrics=result["decision_metrics"],
        )
        db.add(app)

    db.commit()
