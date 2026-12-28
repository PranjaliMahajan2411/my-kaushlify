from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from database import Base


def utc_now():
    return datetime.now(timezone.utc)


class Student(Base):
    """Stores private student identity fields alongside an anonymized blind_id."""

    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    blind_id = Column(String(24), unique=True, index=True, nullable=False)

    # --- PRIVATE IDENTITY FIELDS (Never returned to recruiters until shortlisted) ---
    name = Column(String(120), nullable=False)
    college = Column(String(180), nullable=False)
    college_tier = Column(String(24), nullable=False, default="Tier-2")
    degree = Column(String(120), nullable=False)
    cgpa = Column(String(16), nullable=True)
    email = Column(String(180), unique=True, index=True, nullable=False)
    portfolio_url = Column(String(300), nullable=True)
    # -------------------------------------------------------------------------------

    skills = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    applications = relationship("Application", back_populates="student", cascade="all, delete-orphan")


class Job(Base):
    """Job posting with a practical mini-task prompt for skill-first evaluation."""

    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    company_name = Column(String(120), nullable=False)
    title = Column(String(160), nullable=False)
    description = Column(Text, nullable=False)
    required_skills = Column(JSON, nullable=False, default=list)
    task_prompt = Column(Text, nullable=False)
    location = Column(String(120), nullable=False, default="Remote / India")
    compensation = Column(String(80), nullable=False, default="₹35,000/mo stipend")
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    applications = relationship("Application", back_populates="job", cascade="all, delete-orphan")


class Application(Base):
    """Links a student to a job with blind evaluation results and reveal state."""

    __tablename__ = "applications"
    __table_args__ = (UniqueConstraint("job_id", "student_id", name="uq_job_student"),)

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)

    submission_text = Column(Text, nullable=False)
    submission_url = Column(String(300), nullable=True)

    # Status controls API-level identity reveal:
    # "applied" | "shortlisted" | "rejected"
    status = Column(String(24), nullable=False, default="applied", index=True)

    # Explainable Blind Evaluation Rubric Scores (0-100)
    skill_score = Column(Float, nullable=False, default=0.0, index=True)
    problem_solving_score = Column(Float, nullable=False, default=0.0)
    code_quality_score = Column(Float, nullable=False, default=0.0)
    relevance_score = Column(Float, nullable=False, default=0.0)
    skill_match_pct = Column(Float, nullable=False, default=0.0)

    # Authenticity / Plagiarism Check
    authenticity_status = Column(String(32), nullable=False, default="Verified")
    authenticity_score = Column(Float, nullable=False, default=92.0)
    authenticity_notes = Column(Text, nullable=True)

    # Explainable Evidence & Gemini Metadata
    ai_summary = Column(Text, nullable=False, default="")
    ai_strengths = Column(JSON, nullable=False, default=list)
    ai_gaps = Column(JSON, nullable=False, default=list)
    evidence_highlights = Column(JSON, nullable=False, default=list)
    bias_stripped_fields = Column(JSON, nullable=False, default=list)
    evaluation_engine = Column(String(64), nullable=False, default="offline-rubric")

    # Optional calibrated Gemini Decisions API signals
    decision_metrics = Column(JSON, nullable=True)

    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    shortlisted_at = Column(DateTime(timezone=True), nullable=True)

    job = relationship("Job", back_populates="applications")
    student = relationship("Student", back_populates="applications")
