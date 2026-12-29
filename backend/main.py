import os
import random
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Dict, List

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session, joinedload

load_dotenv()

from database import Base, SessionLocal, engine, get_db
from evaluator import (
    GEMINI_DECISION_MODEL,
    GEMINI_MODEL,
    evaluate_submission,
    is_gemini_configured,
)
from models import Application, Job, Student
from schemas import (
    AdminSummaryResponse,
    ApplicantUnion,
    ApplicationCreate,
    BlindApplicantResponse,
    EvaluateRequest,
    EvaluationResult,
    JobCreate,
    JobResponse,
    RevealedIdentity,
    ShortlistedApplicantResponse,
    StudentApplicationItem,
    StudentCreate,
    StudentPrivateResponse,
    TierStat,
)
from seed import seed_database


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Kaushlify API — Proof Over Pedigree",
    description=(
        "Blind, skill-first recruitment platform powered by Google Gemini API "
        "(gemini-helium Interactions + gemini-decision-2 Decisions API) with "
        "strict API-level identity isolation until shortlisting."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
)
origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://my-kaushlify.vercel.app",
        "http://localhost:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

FORBIDDEN_BLIND_FIELDS = {
    "name",
    "college",
    "college_tier",
    "degree",
    "cgpa",
    "email",
    "portfolio_url",
    "revealed_identity",
    "submission_url",
}


def _generate_unique_blind_id(db: Session) -> str:
    for _ in range(50):
        candidate = f"KF-{random.randint(1000, 9999)}"
        exists = db.query(Student.id).filter(Student.blind_id == candidate).first()
        if not exists:
            return candidate
    return f"KF-{random.randint(10000, 99999)}"


def _serialize_applicant(app_row: Application, rank: int) -> ApplicantUnion:
    """
    Core API-level Blindness Guarantee:
    When status != 'shortlisted', returns BlindApplicantResponse which physically
    excludes name, college, college_tier, degree, cgpa, email, portfolio_url, and proof URL.
    """
    student = app_row.student
    base_kwargs = dict(
        id=app_row.id,
        job_id=app_row.job_id,
        rank=rank,
        blind_id=student.blind_id,
        blind_label=f"Candidate #{student.blind_id}",
        skill_score=app_row.skill_score,
        problem_solving_score=app_row.problem_solving_score,
        code_quality_score=app_row.code_quality_score,
        relevance_score=app_row.relevance_score,
        skill_match_pct=app_row.skill_match_pct,
        authenticity_status=app_row.authenticity_status,
        authenticity_score=app_row.authenticity_score,
        authenticity_notes=app_row.authenticity_notes,
        ai_summary=app_row.ai_summary,
        ai_strengths=app_row.ai_strengths or [],
        ai_gaps=app_row.ai_gaps or [],
        evidence_highlights=app_row.evidence_highlights or [],
        bias_stripped_fields=app_row.bias_stripped_fields or [],
        evaluation_engine=app_row.evaluation_engine,
        decision_metrics=app_row.decision_metrics,
        verified_skills=student.skills or [],
        submission_text=app_row.submission_text,
        has_proof_link=bool(app_row.submission_url),
        created_at=app_row.created_at,
    )

    if app_row.status == "shortlisted":
        return ShortlistedApplicantResponse(
            **base_kwargs,
            submission_url=app_row.submission_url,
            revealed_identity=RevealedIdentity(
                name=student.name,
                college=student.college,
                college_tier=student.college_tier,
                degree=student.degree,
                cgpa=student.cgpa,
                email=student.email,
                portfolio_url=student.portfolio_url,
                shortlisted_at=app_row.shortlisted_at,
            ),
        )

    return BlindApplicantResponse(
        **base_kwargs,
        status="rejected" if app_row.status == "rejected" else "applied",
    )


@app.get("/health")
def health():
    configured = is_gemini_configured()
    return {
        "status": "ok",
        "service": "kaushlify-api",
        "gemini_configured": configured,
        "gemini_models": {
            "evaluator": GEMINI_MODEL,
            "decisions": GEMINI_DECISION_MODEL,
        },
        "evaluation_mode": f"live ({GEMINI_MODEL} + {GEMINI_DECISION_MODEL})"
        if configured
        else "offline-rubric (set GEMINI_API_KEY in backend/.env to enable live Gemini API)",
        "blindness_guarantee": "strict-api-level",
    }


# --- Students ---

@app.post("/students", response_model=StudentPrivateResponse, status_code=status.HTTP_201_CREATED)
def create_student(payload: StudentCreate, db: Session = Depends(get_db)):
    existing = db.query(Student).filter(Student.email == payload.email.strip().lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A student profile with this email already exists.",
        )

    student = Student(
        blind_id=_generate_unique_blind_id(db),
        name=payload.name.strip(),
        college=payload.college.strip(),
        college_tier=payload.college_tier,
        degree=payload.degree.strip(),
        cgpa=(payload.cgpa or "").strip() or None,
        email=payload.email.strip().lower(),
        portfolio_url=(payload.portfolio_url or "").strip() or None,
        skills=[s.strip() for s in payload.skills if s.strip()],
    )
    db.add(student)
    db.commit()
    db.refresh(student)
    return student


@app.get("/students", response_model=List[StudentPrivateResponse])
def list_students(db: Session = Depends(get_db)):
    return db.query(Student).order_by(Student.created_at.desc()).all()


@app.get("/students/{student_id}/applications", response_model=List[StudentApplicationItem])
def get_student_applications(student_id: int, db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    rows = (
        db.query(Application)
        .options(joinedload(Application.job))
        .filter(Application.student_id == student_id)
        .order_by(Application.created_at.desc())
        .all()
    )
    return [
        StudentApplicationItem(
            id=r.id,
            job_id=r.job_id,
            job_title=r.job.title,
            company_name=r.job.company_name,
            blind_id=student.blind_id,
            status=r.status,
            skill_score=r.skill_score,
            problem_solving_score=r.problem_solving_score,
            code_quality_score=r.code_quality_score,
            relevance_score=r.relevance_score,
            skill_match_pct=r.skill_match_pct,
            authenticity_status=r.authenticity_status,
            authenticity_score=r.authenticity_score,
            ai_summary=r.ai_summary,
            ai_strengths=r.ai_strengths or [],
            ai_gaps=r.ai_gaps or [],
            evaluation_engine=r.evaluation_engine,
            decision_metrics=r.decision_metrics,
            created_at=r.created_at,
            shortlisted_at=r.shortlisted_at,
        )
        for r in rows
    ]


# --- Jobs ---

@app.get("/jobs", response_model=List[JobResponse])
def list_jobs(db: Session = Depends(get_db)):
    jobs = db.query(Job).options(joinedload(Job.applications)).order_by(Job.created_at.desc()).all()
    return [
        JobResponse(
            id=j.id,
            company_name=j.company_name,
            title=j.title,
            description=j.description,
            required_skills=j.required_skills or [],
            task_prompt=j.task_prompt,
            location=j.location,
            compensation=j.compensation,
            applicant_count=len(j.applications),
            shortlisted_count=sum(1 for a in j.applications if a.status == "shortlisted"),
            created_at=j.created_at,
        )
        for j in jobs
    ]


@app.post("/jobs", response_model=JobResponse, status_code=status.HTTP_201_CREATED)
def create_job(payload: JobCreate, db: Session = Depends(get_db)):
    job = Job(
        company_name=payload.company_name.strip(),
        title=payload.title.strip(),
        description=payload.description.strip(),
        required_skills=[s.strip() for s in payload.required_skills if s.strip()],
        task_prompt=payload.task_prompt.strip(),
        location=payload.location.strip(),
        compensation=payload.compensation.strip(),
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return JobResponse(
        id=job.id,
        company_name=job.company_name,
        title=job.title,
        description=job.description,
        required_skills=job.required_skills or [],
        task_prompt=job.task_prompt,
        location=job.location,
        compensation=job.compensation,
        applicant_count=0,
        shortlisted_count=0,
        created_at=job.created_at,
    )


# --- Live Blind Evaluation Endpoint (Gemini API + Offline Fallback) ---

@app.post("/evaluate", response_model=EvaluationResult)
def evaluate_endpoint(payload: EvaluateRequest):
    result = evaluate_submission(
        task_prompt=payload.task_prompt,
        required_skills=payload.required_skills,
        submission_text=payload.submission_text,
        candidate_skills=payload.candidate_skills,
        submission_url=payload.submission_url,
        strip_terms=payload.strip_terms,
    )
    return EvaluationResult(**result)


# --- Applications & Identity Reveal ---

@app.post("/jobs/{job_id}/apply", response_model=StudentApplicationItem, status_code=status.HTTP_201_CREATED)
def apply_to_job(job_id: int, payload: ApplicationCreate, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")

    student = db.query(Student).filter(Student.id == payload.student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    existing = (
        db.query(Application)
        .filter(Application.job_id == job_id, Application.student_id == payload.student_id)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already submitted proof of work for this job.",
        )

    result = evaluate_submission(
        task_prompt=job.task_prompt,
        required_skills=job.required_skills or [],
        submission_text=payload.submission_text,
        candidate_skills=student.skills or [],
        submission_url=payload.submission_url,
        strip_terms=[student.name, student.college, student.email],
    )

    app_row = Application(
        job_id=job.id,
        student_id=student.id,
        submission_text=payload.submission_text.strip(),
        submission_url=(payload.submission_url or "").strip() or None,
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
    db.add(app_row)
    db.commit()
    db.refresh(app_row)

    return StudentApplicationItem(
        id=app_row.id,
        job_id=job.id,
        job_title=job.title,
        company_name=job.company_name,
        blind_id=student.blind_id,
        status=app_row.status,
        skill_score=app_row.skill_score,
        problem_solving_score=app_row.problem_solving_score,
        code_quality_score=app_row.code_quality_score,
        relevance_score=app_row.relevance_score,
        skill_match_pct=app_row.skill_match_pct,
        authenticity_status=app_row.authenticity_status,
        authenticity_score=app_row.authenticity_score,
        ai_summary=app_row.ai_summary,
        ai_strengths=app_row.ai_strengths or [],
        ai_gaps=app_row.ai_gaps or [],
        evaluation_engine=app_row.evaluation_engine,
        decision_metrics=app_row.decision_metrics,
        created_at=app_row.created_at,
        shortlisted_at=app_row.shortlisted_at,
    )


@app.get("/jobs/{job_id}/applicants")
def get_job_applicants(job_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")

    rows = (
        db.query(Application)
        .options(joinedload(Application.student))
        .filter(Application.job_id == job_id)
        .order_by(Application.skill_score.desc(), Application.created_at.asc())
        .all()
    )

    payload = []
    for idx, row in enumerate(rows, start=1):
        serialized = _serialize_applicant(row, rank=idx).model_dump(mode="json")
        # Defense-in-depth guarantee: assert zero PII keys leave the API when blind
        if row.status != "shortlisted":
            for forbidden in FORBIDDEN_BLIND_FIELDS:
                serialized.pop(forbidden, None)
        payload.append(serialized)
    return payload


@app.post("/applications/{application_id}/shortlist", response_model=ShortlistedApplicantResponse)
def shortlist_application(application_id: int, db: Session = Depends(get_db)):
    app_row = (
        db.query(Application)
        .options(joinedload(Application.student))
        .filter(Application.id == application_id)
        .first()
    )
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")

    if app_row.status != "shortlisted":
        app_row.status = "shortlisted"
        app_row.shortlisted_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(app_row)

    # Determine rank among all job applicants
    ranked_ids = [
        r.id
        for r in db.query(Application.id)
        .filter(Application.job_id == app_row.job_id)
        .order_by(Application.skill_score.desc(), Application.created_at.asc())
        .all()
    ]
    rank = ranked_ids.index(app_row.id) + 1 if app_row.id in ranked_ids else 1
    return _serialize_applicant(app_row, rank=rank)


@app.post("/applications/{application_id}/unshortlist", response_model=BlindApplicantResponse)
def unshortlist_application(application_id: int, db: Session = Depends(get_db)):
    """Demo helper allowing judges to re-blind a candidate and replay the live reveal modal."""
    app_row = (
        db.query(Application)
        .options(joinedload(Application.student))
        .filter(Application.id == application_id)
        .first()
    )
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")

    app_row.status = "applied"
    app_row.shortlisted_at = None
    db.commit()
    db.refresh(app_row)

    ranked_ids = [
        r.id
        for r in db.query(Application.id)
        .filter(Application.job_id == app_row.job_id)
        .order_by(Application.skill_score.desc(), Application.created_at.asc())
        .all()
    ]
    rank = ranked_ids.index(app_row.id) + 1 if app_row.id in ranked_ids else 1
    return _serialize_applicant(app_row, rank=rank)


# --- Admin Summary & Live Blindness Audit ---

@app.get("/admin/summary", response_model=AdminSummaryResponse)
def admin_summary(db: Session = Depends(get_db)):
    students = db.query(Student).all()
    jobs = db.query(Job).all()
    apps = db.query(Application).options(joinedload(Application.student)).all()

    tier_buckets: Dict[str, Dict[str, float]] = {}
    for s in students:
        t = s.college_tier or "Tier-2"
        tier_buckets.setdefault(t, {"students": 0, "apps": 0, "shortlisted": 0, "score_sum": 0.0})
        tier_buckets[t]["students"] += 1

    for a in apps:
        t = a.student.college_tier or "Tier-2"
        tier_buckets.setdefault(t, {"students": 0, "apps": 0, "shortlisted": 0, "score_sum": 0.0})
        tier_buckets[t]["apps"] += 1
        tier_buckets[t]["score_sum"] += a.skill_score
        if a.status == "shortlisted":
            tier_buckets[t]["shortlisted"] += 1

    order = ["Tier-1", "Tier-2", "Tier-3", "Self-Taught"]
    tier_stats: List[TierStat] = []
    for tier in sorted(tier_buckets.keys(), key=lambda x: order.index(x) if x in order else 99):
        b = tier_buckets[tier]
        apps_n = int(b["apps"])
        short_n = int(b["shortlisted"])
        tier_stats.append(
            TierStat(
                tier=tier,
                students=int(b["students"]),
                applications=apps_n,
                shortlisted=short_n,
                avg_skill_score=round(b["score_sum"] / apps_n, 1) if apps_n else 0.0,
                shortlist_rate_pct=round((short_n / apps_n) * 100.0, 1) if apps_n else 0.0,
            )
        )

    total_shortlisted = sum(1 for a in apps if a.status == "shortlisted")
    non_t1_short = sum(
        1 for a in apps if a.status == "shortlisted" and a.student.college_tier != "Tier-1"
    )
    gemini_count = sum(1 for a in apps if "gemini" in (a.evaluation_engine or "").lower())

    return AdminSummaryResponse(
        total_students=len(students),
        total_jobs=len(jobs),
        total_applications=len(apps),
        total_shortlisted=total_shortlisted,
        gemini_evaluated_count=gemini_count,
        offline_evaluated_count=len(apps) - gemini_count,
        gemini_configured=is_gemini_configured(),
        blindness_guarantee_active=True,
        tier_breakdown=tier_stats,
        non_tier1_shortlist_share_pct=round((non_t1_short / total_shortlisted) * 100.0, 1)
        if total_shortlisted
        else 0.0,
        avg_skill_score=round(sum(a.skill_score for a in apps) / len(apps), 1) if apps else 0.0,
    )


@app.get("/audit/blindness")
def audit_blindness(db: Session = Depends(get_db)):
    """Automated live audit verifying zero unshortlisted applicant records expose PII."""
    jobs = db.query(Job).all()
    checked_blind_records = 0
    leaked_fields_found: List[dict] = []

    for job in jobs:
        rows = (
            db.query(Application)
            .options(joinedload(Application.student))
            .filter(Application.job_id == job.id)
            .order_by(Application.skill_score.desc(), Application.created_at.asc())
            .all()
        )
        for idx, row in enumerate(rows, start=1):
            if row.status != "shortlisted":
                checked_blind_records += 1
                data = _serialize_applicant(row, rank=idx).model_dump(mode="json")
                found = sorted(set(data.keys()) & FORBIDDEN_BLIND_FIELDS)
                if found:
                    leaked_fields_found.append({"application_id": row.id, "leaked": found})

    return {
        "passed": len(leaked_fields_found) == 0,
        "checked_blind_records": checked_blind_records,
        "forbidden_fields_enforced": sorted(FORBIDDEN_BLIND_FIELDS),
        "leaked_fields_found": leaked_fields_found,
        "guarantee": "API serialization strictly strips identity fields before shortlisting.",
    }
