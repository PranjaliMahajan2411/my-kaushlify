from datetime import datetime
from typing import Any, Dict, List, Literal, Optional, Union
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Student Schemas ---

class StudentCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    college: str = Field(..., min_length=2, max_length=180)
    college_tier: Literal["Tier-1", "Tier-2", "Tier-3", "Self-Taught"] = "Tier-2"
    degree: str = Field(..., min_length=2, max_length=120)
    cgpa: Optional[str] = Field(default=None, max_length=16)
    email: str = Field(..., min_length=5, max_length=180)
    portfolio_url: Optional[str] = Field(default=None, max_length=300)
    skills: List[str] = Field(default_factory=list)


class StudentPrivateResponse(BaseModel):
    """Returned ONLY to the student themselves or admin aggregate views — NEVER to blind recruiters."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    blind_id: str
    name: str
    college: str
    college_tier: str
    degree: str
    cgpa: Optional[str] = None
    email: str
    portfolio_url: Optional[str] = None
    skills: List[str]
    created_at: datetime


# --- Job Schemas ---

class JobCreate(BaseModel):
    company_name: str = Field(..., min_length=2, max_length=120)
    title: str = Field(..., min_length=3, max_length=160)
    description: str = Field(..., min_length=10)
    required_skills: List[str] = Field(default_factory=list)
    task_prompt: str = Field(..., min_length=10)
    location: str = Field(default="Remote / India", max_length=120)
    compensation: str = Field(default="₹35,000/mo stipend", max_length=80)


class JobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_name: str
    title: str
    description: str
    required_skills: List[str]
    task_prompt: str
    location: str
    compensation: str
    applicant_count: int = 0
    shortlisted_count: int = 0
    created_at: datetime


# --- Evaluation Schemas ---

class EvaluateRequest(BaseModel):
    task_prompt: str = Field(..., min_length=5)
    required_skills: List[str] = Field(default_factory=list)
    submission_text: str = Field(..., min_length=10)
    submission_url: Optional[str] = None
    candidate_skills: List[str] = Field(default_factory=list)
    # Optional private terms purely to verify our PII scrubber strips them before AI evaluation
    strip_terms: List[str] = Field(default_factory=list)


class RubricBreakdown(BaseModel):
    problem_solving: float
    code_quality: float
    relevance: float
    skill_match_pct: float


class DecisionSignals(BaseModel):
    meets_requirements_prob: float
    likely_ai_copy_paste_prob: float
    practical_depth_score: float
    practical_depth_max: int = 4
    practical_depth_confidence: float
    model: str = "gemini-decision-2"


class EvaluationResult(BaseModel):
    skill_score: float
    problem_solving_score: float
    code_quality_score: float
    relevance_score: float
    skill_match_pct: float
    authenticity_status: Literal["Verified", "Low Risk", "Review Needed"]
    authenticity_score: float
    authenticity_notes: str
    ai_summary: str
    ai_strengths: List[str]
    ai_gaps: List[str]
    evidence_highlights: List[str]
    bias_stripped_fields: List[str]
    evaluation_engine: str
    scrubbed_preview: str
    decision_metrics: Optional[Dict[str, Any]] = None


# --- Application & STRICT Blindness Schemas ---

class ApplicationCreate(BaseModel):
    student_id: int
    submission_text: str = Field(..., min_length=10)
    submission_url: Optional[str] = None


class RevealedIdentity(BaseModel):
    """Unlocked ONLY after POST /applications/{id}/shortlist."""
    name: str
    college: str
    college_tier: str
    degree: str
    cgpa: Optional[str] = None
    email: str
    portfolio_url: Optional[str] = None
    shortlisted_at: Optional[datetime] = None


class BlindApplicantResponse(BaseModel):
    """
    STRICT BLIND CONTRACT:
    This schema intentionally omits name, college, college_tier, degree,
    cgpa, email, and portfolio_url so unshortlisted PII cannot leak over the wire.
    """
    id: int
    job_id: int
    rank: int
    blind_id: str
    blind_label: str
    status: Literal["applied", "shortlisted", "rejected"]
    is_identity_revealed: Literal[False] = False

    skill_score: float
    problem_solving_score: float
    code_quality_score: float
    relevance_score: float
    skill_match_pct: float

    authenticity_status: str
    authenticity_score: float
    authenticity_notes: Optional[str] = None

    ai_summary: str
    ai_strengths: List[str]
    ai_gaps: List[str]
    evidence_highlights: List[str]
    bias_stripped_fields: List[str]
    evaluation_engine: str
    decision_metrics: Optional[Dict[str, Any]] = None

    verified_skills: List[str]
    submission_text: str
    # Note: raw submission_url can reveal a GitHub username, so it stays masked until reveal
    has_proof_link: bool
    created_at: datetime


class ShortlistedApplicantResponse(BaseModel):
    """Returned when status == 'shortlisted'. Includes full revealed_identity & proof link."""
    id: int
    job_id: int
    rank: int
    blind_id: str
    blind_label: str
    status: Literal["shortlisted"] = "shortlisted"
    is_identity_revealed: Literal[True] = True

    skill_score: float
    problem_solving_score: float
    code_quality_score: float
    relevance_score: float
    skill_match_pct: float

    authenticity_status: str
    authenticity_score: float
    authenticity_notes: Optional[str] = None

    ai_summary: str
    ai_strengths: List[str]
    ai_gaps: List[str]
    evidence_highlights: List[str]
    bias_stripped_fields: List[str]
    evaluation_engine: str
    decision_metrics: Optional[Dict[str, Any]] = None

    verified_skills: List[str]
    submission_text: str
    has_proof_link: bool
    submission_url: Optional[str] = None
    created_at: datetime
    revealed_identity: RevealedIdentity


ApplicantUnion = Union[BlindApplicantResponse, ShortlistedApplicantResponse]


class StudentApplicationItem(BaseModel):
    id: int
    job_id: int
    job_title: str
    company_name: str
    blind_id: str
    status: str
    skill_score: float
    problem_solving_score: float
    code_quality_score: float
    relevance_score: float
    skill_match_pct: float
    authenticity_status: str
    authenticity_score: float
    ai_summary: str
    ai_strengths: List[str]
    ai_gaps: List[str]
    evaluation_engine: str
    decision_metrics: Optional[Dict[str, Any]] = None
    created_at: datetime
    shortlisted_at: Optional[datetime] = None


class TierStat(BaseModel):
    tier: str
    students: int
    applications: int
    shortlisted: int
    avg_skill_score: float
    shortlist_rate_pct: float


class AdminSummaryResponse(BaseModel):
    total_students: int
    total_jobs: int
    total_applications: int
    total_shortlisted: int
    gemini_evaluated_count: int
    offline_evaluated_count: int
    gemini_configured: bool
    blindness_guarantee_active: bool
    tier_breakdown: List[TierStat]
    non_tier1_shortlist_share_pct: float
    avg_skill_score: float
