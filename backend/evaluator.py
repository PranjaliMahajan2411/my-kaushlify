"""
Kaushlify Blind Skill Evaluation Engine.

Powered by Google Gemini API:
  1. gemini-helium (Interactions API, v1) with Structured JSON Output
     -> Explainable rubric scores (Problem Solving, Code Quality, Relevance),
        evidence highlights, strengths, and growth gaps.
  2. gemini-decision-2 (Decisions API, v1beta) with zero output tokens
     -> Calibrated yes/no probability for task requirement alignment &
        copy-paste/authenticity risk, plus a 0-4 practical depth rubric score.

Automatically falls back to a fast, deterministic offline rubric evaluator when
GEMINI_API_KEY is not configured or unreachable, so local demos always work.
"""

from __future__ import annotations

import logging
import os
import re
from typing import Any, Dict, List, Optional, Tuple

from pydantic import BaseModel, Field

logger = logging.getLogger("kaushlify.evaluator")

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-helium")
GEMINI_DECISION_MODEL = os.getenv("GEMINI_DECISION_MODEL", "gemini-decision-2")

DEFAULT_STRIPPED_FIELDS = [
    "name",
    "college",
    "college_tier",
    "degree",
    "cgpa",
    "email",
    "portfolio_url",
]


def is_gemini_configured() -> bool:
    key = os.getenv("GEMINI_API_KEY", "").strip()
    return bool(key and not key.startswith("your-"))


class GeminiRubricSchema(BaseModel):
    problem_solving_score: float = Field(..., ge=0, le=100, description="Score 0-100 for logic, edge cases, and problem decomposition.")
    code_quality_score: float = Field(..., ge=0, le=100, description="Score 0-100 for clarity, structure, readability, and maintainability.")
    relevance_score: float = Field(..., ge=0, le=100, description="Score 0-100 for directly answering the practical task prompt.")
    skill_score: float = Field(..., ge=0, le=100, description="Weighted overall practical skill score 0-100.")
    authenticity_score: float = Field(..., ge=0, le=100, description="Originality / non-template score 0-100.")
    authenticity_status: str = Field(..., description="One of: Verified, Low Risk, Review Needed.")
    authenticity_notes: str = Field(..., description="Brief explanation of originality and specificity signals.")
    ai_summary: str = Field(..., description="2-sentence evidence-based summary explaining the candidate's blind rank.")
    ai_strengths: List[str] = Field(..., description="2 to 3 specific strengths referencing the submitted work.")
    ai_gaps: List[str] = Field(..., description="1 to 2 constructive improvement points.")
    evidence_highlights: List[str] = Field(..., description="2 to 3 short quoted snippets or concrete techniques found in the submission.")


EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
URL_RE = re.compile(r"https?://\S+")
PHONE_RE = re.compile(r"(?:\+91[\s-]?)?[6-9]\d{9}\b")


def scrub_pii_from_text(text: str, strip_terms: Optional[List[str]] = None) -> Tuple[str, List[str]]:
    """
    Removes accidental PII (emails, phone numbers, GitHub/LinkedIn URLs, student name,
    college name, CGPA mentions) BEFORE the text is ever sent to Gemini or saved as preview.
    """
    scrubbed = text
    redacted_tags: List[str] = []

    if EMAIL_RE.search(scrubbed):
        scrubbed = EMAIL_RE.sub("[EMAIL_REDACTED]", scrubbed)
        redacted_tags.append("inline_email")

    if PHONE_RE.search(scrubbed):
        scrubbed = PHONE_RE.sub("[PHONE_REDACTED]", scrubbed)
        redacted_tags.append("inline_phone")

    if URL_RE.search(scrubbed):
        scrubbed = URL_RE.sub("[LINK_REDACTED]", scrubbed)
        redacted_tags.append("inline_url")

    if strip_terms:
        for raw_term in strip_terms:
            term = (raw_term or "").strip()
            if len(term) >= 3:
                pattern = re.compile(re.escape(term), re.IGNORECASE)
                if pattern.search(scrubbed):
                    scrubbed = pattern.sub("[IDENTITY_REDACTED]", scrubbed)
                    redacted_tags.append("identity_mention")

    # Strip explicit CGPA/percentage boasts so evaluation stays purely skill-first
    cgpa_re = re.compile(r"\b(?:cgpa|gpa)\s*[:=-]?\s*\d+(?:\.\d+)?(?:\s*/\s*10)?", re.IGNORECASE)
    if cgpa_re.search(scrubbed):
        scrubbed = cgpa_re.sub("[ACADEMIC_SCORE_REDACTED]", scrubbed)
        redacted_tags.append("inline_cgpa")

    stripped_fields = list(dict.fromkeys(DEFAULT_STRIPPED_FIELDS + redacted_tags))
    return scrubbed, stripped_fields


def compute_skill_match(required_skills: List[str], candidate_skills: List[str], submission_text: str) -> float:
    if not required_skills:
        return 80.0
    text_lower = submission_text.lower()
    cand_lower = {s.strip().lower() for s in candidate_skills if s.strip()}
    matched = 0.0
    for skill in required_skills:
        s = skill.strip().lower()
        if not s:
            continue
        if s in text_lower and s in cand_lower:
            matched += 1.0
        elif s in text_lower:
            matched += 0.85
        elif s in cand_lower:
            matched += 0.65
        else:
            # Partial token match (e.g., "FastAPI" vs "api")
            tokens = [t for t in re.split(r"[\s/+-]+", s) if len(t) >= 3]
            if any(t in text_lower for t in tokens):
                matched += 0.45
    return round(min(100.0, max(15.0, (matched / len(required_skills)) * 100.0)), 1)


def _clamp(value: float, low: float = 0.0, high: float = 100.0) -> float:
    return round(max(low, min(high, float(value))), 1)


def _evaluate_with_gemini(
    task_prompt: str,
    required_skills: List[str],
    scrubbed_submission: str,
    skill_match_pct: float,
    has_proof_link: bool,
) -> Tuple[Optional[Dict[str, Any]], Optional[Dict[str, Any]], str]:
    """
    Executes two complementary Gemini API calls:
      1. Interactions API (`gemini-helium`) for structured explainable rubric scoring.
      2. Decisions API (`gemini-decision-2`, v1beta) for calibrated zero-output-token
         requirement check, copy-paste risk, and practical depth score.
    """
    from google import genai  # Lazy import so offline mode works cleanly without SDK overhead

    rubric_payload: Optional[Dict[str, Any]] = None
    decision_payload: Optional[Dict[str, Any]] = None
    engines_used: List[str] = []

    evaluation_prompt = f"""You are Kaushlify's Blind Skill Evaluation Engine ("Proof Over Pedigree").
All candidate identity, college name, degree, CGPA, and contact details have been strictly stripped.
Evaluate ONLY the practical work quality, technical depth, clarity, and task relevance.

Job Practical Task Prompt:
{task_prompt}

Required Skills: {", ".join(required_skills) if required_skills else "General software engineering"}
Has External Proof Link (redacted for blindness): {"Yes" if has_proof_link else "No"}
Pre-computed Skill Keyword Overlap: {skill_match_pct}%

Blind Candidate Submission:
\"\"\"
{scrubbed_submission}
\"\"\"

Score strictly on demonstrated competence (0-100):
- problem_solving_score: reasoning, edge-case handling, algorithmic/architectural choices.
- code_quality_score: clean structure, readability, naming, modularity, tests or concrete examples.
- relevance_score: directly solving what the prompt asked.
- skill_score: realistic weighted overall score (do not inflate vague/short answers).
- authenticity_status: "Verified" if specific/original reasoning & code, "Low Risk" if adequate, "Review Needed" if overly generic/template/suspiciously short.
- ai_summary: crisp 2-sentence evidence-based explanation of why this blind candidate earned this rank.
- ai_strengths: 2-3 specific strengths citing the submission.
- ai_gaps: 1-2 constructive gaps.
- evidence_highlights: 2-3 short concrete quotes or technical patterns directly from the submission.
"""

    # 1. Gemini Helium (Interactions API on stable v1)
    client = genai.Client()
    interaction = client.interactions.create(
        model=GEMINI_MODEL,
        input=evaluation_prompt,
        response_format={
            "type": "text",
            "mime_type": "application/json",
            "schema": GeminiRubricSchema.model_json_schema(),
        },
    )
    if interaction.output_text:
        parsed = GeminiRubricSchema.model_validate_json(interaction.output_text)
        rubric_payload = parsed.model_dump()
        engines_used.append(GEMINI_MODEL)

    # 2. Gemini Decision 2 (Decisions API on v1beta, zero output tokens)
    try:
        decision_client = genai.Client(http_options={"api_version": "v1beta"})
        decision_input = (
            f"TASK PROMPT:\n{task_prompt}\n\n"
            f"REQUIRED SKILLS: {', '.join(required_skills)}\n\n"
            f"CANDIDATE SUBMISSION:\n{scrubbed_submission}"
        )
        decision_result = decision_client.decisions.create(
            model=GEMINI_DECISION_MODEL,
            input=decision_input,
            questions={
                "meets_task_requirements": {
                    "type": "noul",
                    "instructions": "Does this submission concretely solve the core requirements of the task prompt?",
                    "criteria": {
                        "true_description": "Provides a substantive, workable solution or concrete approach addressing the prompt.",
                        "false_description": "Vague, incomplete, off-topic, or merely restates the prompt.",
                    },
                },
                "likely_ai_copy_paste": {
                    "type": "noul",
                    "instructions": "Does this submission appear to be generic template text or unadapted copy-paste rather than original practical work?",
                    "criteria": {
                        "true_description": "Generic buzzwords, boilerplate filler, or lacks task-specific reasoning/implementation details.",
                        "false_description": "Contains specific implementation choices, trade-offs, edge cases, or tailored code/queries.",
                    },
                },
                "practical_depth": {
                    "type": "score",
                    "instructions": "Rate the engineering / analytical depth demonstrated in this submission.",
                    "criteria": [
                        "Placeholder or minimal effort with no real solution.",
                        "Surface-level overview missing key implementation details.",
                        "Solid working baseline covering the main happy path.",
                        "Strong practical solution handling edge cases and trade-offs.",
                        "Production-grade thinking with architecture, validation, testing, or performance reasoning.",
                    ],
                },
            },
        )
        answers = decision_result.answers or {}
        meets = answers.get("meets_task_requirements")
        copy_risk = answers.get("likely_ai_copy_paste")
        depth = answers.get("practical_depth")

        if meets and copy_risk and depth:
            decision_payload = {
                "model": GEMINI_DECISION_MODEL,
                "meets_requirements_prob": round(float(meets.noul), 3),
                "likely_ai_copy_paste_prob": round(float(copy_risk.noul), 3),
                "practical_depth_score": round(float(depth.score), 2),
                "practical_depth_max": 4,
                "practical_depth_confidence": round(float(depth.confidence), 3),
            }
            engines_used.append(GEMINI_DECISION_MODEL)
    except Exception as exc:
        logger.warning("Gemini Decisions API skipped: %s", exc)

    return rubric_payload, decision_payload, "+".join(engines_used) if engines_used else "offline-rubric"


def _evaluate_offline(
    task_prompt: str,
    required_skills: List[str],
    scrubbed_submission: str,
    skill_match_pct: float,
    has_proof_link: bool,
) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    """
    Fast, deterministic, explainable rubric scorer for offline hackathon demos.
    Scores actual technical evidence, logic depth, edge-case awareness, and originality.
    """
    text = scrubbed_submission.strip()
    lower = text.lower()
    words = text.split()
    word_count = len(words)

    # Code / technical structure signals
    code_markers = [
        "def ", "class ", "async ", "await ", "return ", "select ", "with ",
        "join ", "group by", "index", "try:", "except ", "const ", "function",
        "useeffect", "usestate", "=>", "{", "}", "httpexception", "pydantic",
        "pytest", "assert ", "fetch(", "axios", "docker", "transaction",
    ]
    code_hits = sum(1 for m in code_markers if m in lower)

    # Problem-solving & edge-case markers
    reasoning_markers = [
        "edge case", "complexity", "o(n", "o(log", "o(1", "cache", "redis",
        "rate limit", "idempoten", "pagination", "error handling", "validation",
        "retry", "timeout", "trade-off", "tradeoff", "scale", "bottleneck",
        "benchmark", "null", "empty", "duplicate", "race condition", "security",
        "sanitiz", "latency", "window function", "cohort", "index on", "explain",
        "fallback", "test", "normalize", "metric", "anomaly", "drift",
    ]
    reasoning_hits = sum(1 for m in reasoning_markers if m in lower)

    # Prompt keyword overlap for relevance
    stop = {"the", "and", "for", "with", "that", "this", "from", "your", "build", "write", "design", "create", "into", "using", "how", "what", "are", "have"}
    prompt_terms = {w.strip(".,:;()[]?!") for w in task_prompt.lower().split() if len(w) > 3 and w not in stop}
    overlap_terms = [t for t in prompt_terms if t in lower]
    prompt_overlap_ratio = len(overlap_terms) / max(1, min(len(prompt_terms), 12))

    # Originality / template detection
    generic_phrases = [
        "i am a hardworking", "please hire me", "fast learner", "passionate about coding",
        "team player", "lorem ipsum", "will do my best", "check my resume", "see attached",
        "dear sir", "to whom it may concern",
    ]
    generic_hits = sum(1 for p in generic_phrases if p in lower)

    length_score = min(100.0, (word_count / 110.0) * 100.0)
    proof_bonus = 6.0 if has_proof_link else 0.0

    problem_solving = _clamp(36 + reasoning_hits * 7.5 + min(18, code_hits * 2.5) + length_score * 0.18 + proof_bonus * 0.4)
    code_quality = _clamp(34 + code_hits * 6.5 + length_score * 0.22 + (8 if "\n" in text else 0) + (6 if "```" in text or "def " in lower or "select " in lower else 0) + proof_bonus * 0.5)
    relevance = _clamp(32 + prompt_overlap_ratio * 38 + skill_match_pct * 0.30 + (6 if word_count >= 50 else 0))

    # Penalize overly short or generic filler submissions
    if word_count < 25:
        problem_solving = _clamp(problem_solving - 22)
        code_quality = _clamp(code_quality - 20)
        relevance = _clamp(relevance - 18)
    if generic_hits > 0:
        problem_solving = _clamp(problem_solving - generic_hits * 12)
        relevance = _clamp(relevance - generic_hits * 10)

    overall = _clamp(
        problem_solving * 0.38
        + code_quality * 0.28
        + relevance * 0.22
        + skill_match_pct * 0.12
    )

    authenticity_score = _clamp(88 + min(10, reasoning_hits * 1.8) + (3 if code_hits >= 2 else 0) - generic_hits * 22 - (28 if word_count < 22 else 0))
    if authenticity_score >= 82 and generic_hits == 0 and word_count >= 35:
        auth_status = "Verified"
        auth_notes = "Specific, task-aligned reasoning and original technical phrasing detected; no boilerplate resume filler found."
    elif authenticity_score >= 62:
        auth_status = "Low Risk"
        auth_notes = "Appears genuine, though adding deeper edge-case reasoning or code comments would strengthen verification."
    else:
        auth_status = "Review Needed"
        auth_notes = "Submission is brief or relies on generic phrasing; recommend a quick follow-up live verification task."

    strengths: List[str] = []
    if reasoning_hits >= 3:
        strengths.append("Demonstrates strong systems thinking by explicitly addressing edge cases, performance, or failure modes.")
    if code_hits >= 2:
        strengths.append("Includes concrete, structured implementation patterns rather than high-level buzzwords.")
    if skill_match_pct >= 75:
        strengths.append(f"High alignment ({skill_match_pct:.0f}%) with the role's required practical stack.")
    if has_proof_link:
        strengths.append("Backed by an external proof-of-work link (kept masked until shortlist).")
    if not strengths:
        strengths.append("Addresses the core topic of the prompt with a readable baseline response.")

    gaps: List[str] = []
    if "test" not in lower and "assert" not in lower and "pytest" not in lower:
        gaps.append("Include brief unit tests or validation cases to verify edge-case behavior.")
    if reasoning_hits < 2:
        gaps.append("Discuss time/space complexity, failure recovery, or key design trade-offs.")
    if word_count < 45:
        gaps.append("Expand the implementation walkthrough with concrete code/SQL snippets.")
    if not gaps:
        gaps.append("Could include a quick benchmark or observability metric for production readiness.")

    # Extract concise evidence highlights from submission lines
    lines = [ln.strip() for ln in text.splitlines() if len(ln.strip()) >= 18]
    evidence = [ln[:110] + ("…" if len(ln) > 110 else "") for ln in lines[:3]]
    if not evidence:
        evidence = [text[:110] + ("…" if len(text) > 110 else "")]

    summary = (
        f"Earned {overall:.1f}/100 purely on submitted work (pedigree hidden). "
        f"Shows {'strong' if problem_solving >= 80 else 'solid' if problem_solving >= 65 else 'developing'} problem-solving ({problem_solving:.0f}), "
        f"{'clean' if code_quality >= 78 else 'adequate'} execution quality ({code_quality:.0f}), "
        f"and {skill_match_pct:.0f}% required-skill alignment."
    )

    decision_metrics = {
        "model": "offline-calibrated-proxy",
        "meets_requirements_prob": round(min(0.99, max(0.08, (relevance / 100.0) * 0.96)), 3),
        "likely_ai_copy_paste_prob": round(max(0.02, min(0.94, 1.0 - authenticity_score / 100.0)), 3),
        "practical_depth_score": round(min(4.0, max(0.3, (overall / 100.0) * 4.0)), 2),
        "practical_depth_max": 4,
        "practical_depth_confidence": 0.78,
    }

    rubric = {
        "problem_solving_score": problem_solving,
        "code_quality_score": code_quality,
        "relevance_score": relevance,
        "skill_score": overall,
        "authenticity_score": authenticity_score,
        "authenticity_status": auth_status,
        "authenticity_notes": auth_notes,
        "ai_summary": summary,
        "ai_strengths": strengths[:3],
        "ai_gaps": gaps[:2],
        "evidence_highlights": evidence[:3],
    }
    return rubric, decision_metrics


def evaluate_submission(
    task_prompt: str,
    required_skills: List[str],
    submission_text: str,
    candidate_skills: Optional[List[str]] = None,
    submission_url: Optional[str] = None,
    strip_terms: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    Main entry point for Blind Skill Evaluation.
    Guarantees PII stripping BEFORE evaluation in both Gemini API and offline modes.
    """
    candidate_skills = candidate_skills or []
    has_proof_link = bool(submission_url and submission_url.strip())

    scrubbed_text, stripped_fields = scrub_pii_from_text(submission_text, strip_terms=strip_terms)
    skill_match_pct = compute_skill_match(required_skills, candidate_skills, scrubbed_text)

    rubric: Optional[Dict[str, Any]] = None
    decision_metrics: Optional[Dict[str, Any]] = None
    engine_label = "offline-rubric"

    if is_gemini_configured():
        try:
            rubric, decision_metrics, engine_label = _evaluate_with_gemini(
                task_prompt=task_prompt,
                required_skills=required_skills,
                scrubbed_submission=scrubbed_text,
                skill_match_pct=skill_match_pct,
                has_proof_link=has_proof_link,
            )
            # Blend calibrated Decisions API signal if available for extra stability
            if rubric and decision_metrics:
                depth_norm = (decision_metrics["practical_depth_score"] / 4.0) * 100.0
                blended = rubric["skill_score"] * 0.8 + depth_norm * 0.2
                rubric["skill_score"] = _clamp(blended)
                if decision_metrics["likely_ai_copy_paste_prob"] >= 0.72:
                    rubric["authenticity_status"] = "Review Needed"
                    rubric["authenticity_score"] = _clamp(min(rubric["authenticity_score"], 55.0))
        except Exception as exc:
            logger.warning("Gemini evaluation failed, falling back to offline rubric: %s", exc)
            rubric = None
            engine_label = "offline-rubric (fallback)"

    if rubric is None:
        rubric, decision_metrics = _evaluate_offline(
            task_prompt=task_prompt,
            required_skills=required_skills,
            scrubbed_submission=scrubbed_text,
            skill_match_pct=skill_match_pct,
            has_proof_link=has_proof_link,
        )

    return {
        "skill_score": _clamp(rubric["skill_score"]),
        "problem_solving_score": _clamp(rubric["problem_solving_score"]),
        "code_quality_score": _clamp(rubric["code_quality_score"]),
        "relevance_score": _clamp(rubric["relevance_score"]),
        "skill_match_pct": skill_match_pct,
        "authenticity_status": rubric["authenticity_status"]
        if rubric["authenticity_status"] in ("Verified", "Low Risk", "Review Needed")
        else "Low Risk",
        "authenticity_score": _clamp(rubric["authenticity_score"]),
        "authenticity_notes": rubric["authenticity_notes"],
        "ai_summary": rubric["ai_summary"],
        "ai_strengths": rubric["ai_strengths"],
        "ai_gaps": rubric["ai_gaps"],
        "evidence_highlights": rubric["evidence_highlights"],
        "bias_stripped_fields": stripped_fields,
        "evaluation_engine": engine_label,
        "scrubbed_preview": scrubbed_text,
        "decision_metrics": decision_metrics,
    }
