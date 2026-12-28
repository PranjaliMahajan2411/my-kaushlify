import { useEffect, useState } from 'react'
import {
  ShieldCheck,
  Plus,
  Code2,
  Unlock,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  X,
  GraduationCap,
  Award,
  Mail,
} from 'lucide-react'
import { api } from '../api'
import ScoreBar from './ScoreBar'
import IdentityRevealModal from './IdentityRevealModal'

export default function RecruiterView({ jobs, onJobCreated, onShortlistChanged, t }) {
  const [selectedJobId, setSelectedJobId] = useState(jobs[0]?.id || null)
  const [applicants, setApplicants] = useState([])
  const [loading, setLoading] = useState(false)
  const [expandedId, setExpandedId] = useState(null)
  const [showRawJson, setShowRawJson] = useState(false)
  const [modalApplicant, setModalApplicant] = useState(null)
  const [showNewJob, setShowNewJob] = useState(false)

  // Create job form
  const [jobForm, setJobForm] = useState({
    company_name: '',
    title: '',
    location: 'Remote / India',
    compensation: '₹35,000/mo stipend',
    description: '',
    required_skills: 'Python, FastAPI, SQL, React',
    task_prompt: '',
  })
  const [jobError, setJobError] = useState('')
  const [jobSaving, setJobSaving] = useState(false)

  useEffect(() => {
    if (!selectedJobId && jobs.length > 0) {
      setSelectedJobId(jobs[0].id)
    }
  }, [jobs, selectedJobId])

  const loadApplicants = async (jobId) => {
    if (!jobId) return
    setLoading(true)
    try {
      const data = await api.getJobApplicants(jobId)
      setApplicants(data)
      if (data.length > 0) setExpandedId(data[0].id)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadApplicants(selectedJobId)
  }, [selectedJobId])

  const activeJob = jobs.find((j) => j.id === Number(selectedJobId)) || jobs[0]

  const handleConfirmShortlist = async (appId) => {
    const revealed = await api.shortlist(appId)
    setApplicants((prev) => prev.map((a) => (a.id === appId ? revealed : a)))
    onShortlistChanged?.()
    return revealed
  }

  const handleReBlind = async (appId) => {
    const blinded = await api.unshortlist(appId)
    setApplicants((prev) => prev.map((a) => (a.id === appId ? blinded : a)))
    onShortlistChanged?.()
  }

  const handleCreateJob = async (e) => {
    e.preventDefault()
    setJobError('')
    setJobSaving(true)
    try {
      const created = await api.createJob({
        ...jobForm,
        required_skills: jobForm.required_skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      })
      onJobCreated(created)
      setSelectedJobId(created.id)
      setShowNewJob(false)
      setJobForm({
        company_name: '',
        title: '',
        location: 'Remote / India',
        compensation: '₹35,000/mo stipend',
        description: '',
        required_skills: 'Python, FastAPI, SQL, React',
        task_prompt: '',
      })
    } catch (err) {
      setJobError(err.message)
    } finally {
      setJobSaving(false)
    }
  }

  const authBadgeClass = (status) => {
    if (status === 'Verified') return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    if (status === 'Low Risk') return 'bg-amber-50 text-amber-700 ring-amber-200'
    return 'bg-rose-50 text-rose-700 ring-rose-200'
  }

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {t.recruiterTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.recruiterSub}</p>
        </div>
        <button
          onClick={() => setShowNewJob(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>{t.postJobBtn}</span>
        </button>
      </div>

      {/* Blindness Shield Banner + Raw API JSON Inspector */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-emerald-950">{t.blindShieldTitle}</p>
              <p className="text-xs text-emerald-800/90">{t.blindShieldBody}</p>
            </div>
          </div>

          <button
            onClick={() => setShowRawJson((v) => !v)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100/60"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>{showRawJson ? t.hideJson : t.inspectJson}</span>
          </button>
        </div>

        {showRawJson && (
          <div className="mt-3 overflow-hidden rounded-xl bg-slate-950 p-3 text-[11px] text-emerald-300 ring-1 ring-slate-800">
            <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              GET /jobs/{selectedJobId}/applicants — Live Wire Payload (notice zero name/college/email when blind!)
            </p>
            <pre className="max-h-72 overflow-auto font-mono leading-relaxed">
              {JSON.stringify(applicants, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* Job Switcher Tabs */}
      <div className="flex flex-wrap gap-2">
        {jobs.map((job) => {
          const active = job.id === Number(selectedJobId)
          return (
            <button
              key={job.id}
              onClick={() => setSelectedJobId(job.id)}
              className={`rounded-xl px-4 py-2.5 text-left transition ${
                active
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <p className={`text-[10px] font-bold uppercase ${active ? 'text-emerald-300' : 'text-indigo-600'}`}>
                {job.company_name}
              </p>
              <p className="text-xs font-bold">{job.title}</p>
              <p className={`mt-0.5 text-[10px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                {job.applicant_count} {t.applicantsCount} · {job.shortlisted_count} {t.shortlistedCount}
              </p>
            </button>
          )
        })}
      </div>

      {/* Ranked Blind Applicant Cards */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm font-medium text-slate-500">
          Loading ranked blind profiles…
        </div>
      ) : applicants.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-bold text-slate-800">No proof-of-work submissions yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Switch to the Student tab to submit a practical solution for {activeJob?.title}.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {applicants.map((cand) => {
            const expanded = expandedId === cand.id
            const revealed = cand.is_identity_revealed && cand.revealed_identity
            const dm = cand.decision_metrics

            return (
              <article
                key={cand.id}
                className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition ${
                  revealed ? 'border-emerald-300 ring-1 ring-emerald-200' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="p-5">
                  {/* Top Row */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3.5">
                      {/* Rank Badge */}
                      <div
                        className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl font-mono font-extrabold ${
                          cand.rank === 1
                            ? 'bg-slate-900 text-emerald-300 shadow-sm'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <span className="text-[9px] uppercase tracking-wider opacity-70">Rank</span>
                        <span className="text-base leading-none">#{cand.rank}</span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-mono text-base font-extrabold text-slate-900">
                            {cand.blind_label}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${authBadgeClass(
                              cand.authenticity_status
                            )}`}
                          >
                            {cand.authenticity_status === 'Verified' ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <AlertTriangle className="h-3 w-3" />
                            )}
                            {t.authenticity}: {cand.authenticity_status}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
                            <Sparkles className="h-3 w-3" /> {cand.evaluation_engine}
                          </span>
                        </div>

                        {/* Either Locked Notice OR Revealed Identity Strip */}
                        {revealed ? (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-950 ring-1 ring-emerald-200/80">
                            <span className="font-extrabold text-emerald-900">
                              {cand.revealed_identity.name}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              <Award className="h-3 w-3" /> {cand.revealed_identity.college_tier}
                            </span>
                            <span className="inline-flex items-center gap-1 text-slate-700">
                              <GraduationCap className="h-3.5 w-3.5 text-emerald-700" />
                              {cand.revealed_identity.college}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-600">
                              <Mail className="h-3 w-3" /> {cand.revealed_identity.email}
                            </span>
                          </div>
                        ) : (
                          <p className="text-xs font-medium text-slate-500">
                            🔒 Name, college, tier, degree, CGPA & email stripped by API
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Big Skill Score */}
                    <div className="flex items-center gap-4 sm:flex-col sm:items-end sm:gap-1">
                      <div className="text-left sm:text-right">
                        <p className="text-3xl font-extrabold leading-none tabular-nums text-slate-900">
                          {cand.skill_score.toFixed(1)}
                        </p>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Skill Score / 100
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Summary */}
                  <p className="mt-3 text-sm leading-relaxed text-slate-700">{cand.ai_summary}</p>

                  {/* Explainable Rubric Bars */}
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <ScoreBar label={t.problemSolving} value={cand.problem_solving_score} color="bg-indigo-600" />
                    <ScoreBar label={t.codeQuality} value={cand.code_quality_score} color="bg-emerald-500" />
                    <ScoreBar label={t.relevance} value={cand.relevance_score} color="bg-amber-500" />
                    <ScoreBar label={t.skillMatch} value={cand.skill_match_pct} color="bg-sky-600" suffix="%" />
                  </div>

                  {/* Verified Skill Pills */}
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {cand.verified_skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>

                  {/* Action Footer */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                    <button
                      onClick={() => setExpandedId(expanded ? null : cand.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      <span>{expanded ? t.hideEvidence : t.viewEvidence}</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {revealed ? (
                        <>
                          <button
                            onClick={() => setModalApplicant(cand)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 px-3.5 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-200"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{t.identityRevealed}</span>
                          </button>
                          <button
                            onClick={() => handleReBlind(cand.id)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                            title="Re-blind for demo replay"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">{t.reBlindDemo}</span>
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => setModalApplicant(cand)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                          <span>{t.shortlistRevealBtn}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Expandable Evidence & Gemini Decisions Panel */}
                {expanded && (
                  <div className="border-t border-slate-100 bg-slate-50/80 p-5 space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-xl bg-white p-3.5 ring-1 ring-slate-200/70">
                        <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-emerald-700">
                          {t.strengths}
                        </h4>
                        <ul className="space-y-1.5 text-xs text-slate-700">
                          {cand.ai_strengths.map((s, i) => (
                            <li key={i} className="flex gap-2">
                              <span className="text-emerald-600">•</span>
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl bg-white p-3.5 ring-1 ring-slate-200/70">
                        <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-amber-700">
                          {t.gaps}
                        </h4>
                        <ul className="space-y-1.5 text-xs text-slate-700">
                          {cand.ai_gaps.map((g, i) => (
                            <li key={i} className="flex gap-2">
                              <span className="text-amber-600">•</span>
                              <span>{g}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Gemini Decisions API Calibrated Metrics */}
                    {dm && (
                      <div className="rounded-xl bg-indigo-50/60 p-3.5 ring-1 ring-indigo-200/70">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                            {t.geminiDecisions}
                          </span>
                          <span className="font-mono text-[10px] text-indigo-600">{dm.model}</span>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div className="rounded-lg bg-white p-2.5 text-xs ring-1 ring-indigo-100">
                            <p className="text-slate-500">{t.meetsReq}</p>
                            <p className="mt-0.5 text-base font-extrabold tabular-nums text-emerald-700">
                              {(dm.meets_requirements_prob * 100).toFixed(0)}%
                            </p>
                          </div>
                          <div className="rounded-lg bg-white p-2.5 text-xs ring-1 ring-indigo-100">
                            <p className="text-slate-500">{t.copyRisk}</p>
                            <p className="mt-0.5 text-base font-extrabold tabular-nums text-slate-900">
                              {(dm.likely_ai_copy_paste_prob * 100).toFixed(0)}%
                            </p>
                          </div>
                          <div className="rounded-lg bg-white p-2.5 text-xs ring-1 ring-indigo-100">
                            <p className="text-slate-500">{t.practicalDepth}</p>
                            <p className="mt-0.5 text-base font-extrabold tabular-nums text-indigo-700">
                              {dm.practical_depth_score.toFixed(1)} / {dm.practical_depth_max || 4}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Submitted Work Snippet */}
                    <div className="rounded-xl bg-slate-900 p-3.5 text-xs text-slate-100">
                      <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        Submitted Proof of Work (Identity Scrubbed)
                      </p>
                      <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-slate-200 max-h-60 overflow-auto">
                        {cand.submission_text}
                      </pre>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {/* Identity Reveal Confirmation Modal */}
      <IdentityRevealModal
        applicant={modalApplicant}
        onClose={() => setModalApplicant(null)}
        onConfirmShortlist={handleConfirmShortlist}
        t={t}
      />

      {/* Post New Job Modal */}
      {showNewJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateJob}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl space-y-3.5 animate-reveal-pop"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">{t.newJobTitle}</h3>
              <button
                type="button"
                onClick={() => setShowNewJob(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                placeholder={t.companyName}
                value={jobForm.company_name}
                onChange={(e) => setJobForm({ ...jobForm, company_name: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <input
                required
                placeholder={t.jobTitle}
                value={jobForm.title}
                onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <input
                placeholder={t.location}
                value={jobForm.location}
                onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <input
                placeholder={t.compensation}
                value={jobForm.compensation}
                onChange={(e) => setJobForm({ ...jobForm, compensation: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            <input
              placeholder={t.skillsLabel}
              value={jobForm.required_skills}
              onChange={(e) => setJobForm({ ...jobForm, required_skills: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <textarea
              required
              rows={2}
              placeholder={t.jobDesc}
              value={jobForm.description}
              onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <textarea
              required
              rows={3}
              placeholder={t.taskPrompt}
              value={jobForm.task_prompt}
              onChange={(e) => setJobForm({ ...jobForm, task_prompt: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            {jobError && <p className="text-xs font-medium text-rose-600">{jobError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewJob(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={jobSaving}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-600 disabled:opacity-60"
              >
                {jobSaving ? 'Publishing…' : t.publishJob}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
