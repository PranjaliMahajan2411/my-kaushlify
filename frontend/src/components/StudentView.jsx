import { useEffect, useState } from 'react'
import {
  ShieldCheck,
  Plus,
  Send,
  Sparkles,
  CheckCircle2,
  MapPin,
  Wallet,
  EyeOff,
  Lock,
  X,
  FileCode2,
} from 'lucide-react'
import { api } from '../api'
import ScoreBar from './ScoreBar'

export default function StudentView({ students, jobs, onStudentCreated, onApplied, t }) {
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || null)
  const [applications, setApplications] = useState([])
  const [showRegister, setShowRegister] = useState(false)
  const [activeJob, setActiveJob] = useState(null)

  // Registration form
  const [form, setForm] = useState({
    name: '',
    college: '',
    college_tier: 'Tier-3',
    degree: 'B.Tech Computer Science',
    cgpa: '',
    email: '',
    portfolio_url: '',
    skills: 'Python, FastAPI, React, SQL',
  })
  const [regError, setRegError] = useState('')
  const [regLoading, setRegLoading] = useState(false)

  // Task submission modal
  const [submissionText, setSubmissionText] = useState('')
  const [submissionUrl, setSubmissionUrl] = useState('')
  const [previewResult, setPreviewResult] = useState(null)
  const [evalLoading, setEvalLoading] = useState(false)
  const [applyLoading, setApplyLoading] = useState(false)
  const [applyError, setApplyError] = useState('')

  useEffect(() => {
    if (!selectedStudentId && students.length > 0) {
      setSelectedStudentId(students[0].id)
    }
  }, [students, selectedStudentId])

  useEffect(() => {
    if (!selectedStudentId) return
    api.getStudentApplications(selectedStudentId).then(setApplications).catch(() => setApplications([]))
  }, [selectedStudentId])

  const activeStudent = students.find((s) => s.id === Number(selectedStudentId)) || students[0]
  const appliedJobIds = new Set(applications.map((a) => a.job_id))

  const handleRegister = async (e) => {
    e.preventDefault()
    setRegError('')
    setRegLoading(true)
    try {
      const created = await api.createStudent({
        ...form,
        skills: form.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      })
      onStudentCreated(created)
      setSelectedStudentId(created.id)
      setShowRegister(false)
      setForm({
        name: '',
        college: '',
        college_tier: 'Tier-3',
        degree: 'B.Tech Computer Science',
        cgpa: '',
        email: '',
        portfolio_url: '',
        skills: 'Python, FastAPI, React, SQL',
      })
    } catch (err) {
      setRegError(err.message)
    } finally {
      setRegLoading(false)
    }
  }

  const handlePreviewEvaluate = async () => {
    if (!activeJob || submissionText.trim().length < 10) return
    setEvalLoading(true)
    setApplyError('')
    try {
      const result = await api.evaluate({
        task_prompt: activeJob.task_prompt,
        required_skills: activeJob.required_skills,
        submission_text: submissionText,
        submission_url: submissionUrl || undefined,
        candidate_skills: activeStudent?.skills || [],
        strip_terms: activeStudent ? [activeStudent.name, activeStudent.college, activeStudent.email] : [],
      })
      setPreviewResult(result)
    } catch (err) {
      setApplyError(err.message)
    } finally {
      setEvalLoading(false)
    }
  }

  const handleApply = async (e) => {
    e.preventDefault()
    if (!activeJob || !activeStudent) return
    setApplyLoading(true)
    setApplyError('')
    try {
      const createdApp = await api.applyToJob(activeJob.id, {
        student_id: activeStudent.id,
        submission_text: submissionText,
        submission_url: submissionUrl || undefined,
      })
      setApplications((prev) => [createdApp, ...prev])
      setActiveJob(null)
      setSubmissionText('')
      setSubmissionUrl('')
      setPreviewResult(null)
      onApplied?.()
    } catch (err) {
      setApplyError(err.message)
    } finally {
      setApplyLoading(false)
    }
  }

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      {/* Mobile-first Hero */}
      <section className="overflow-hidden rounded-2xl bg-slate-900 p-5 text-white shadow-sm sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
              <ShieldCheck className="h-3.5 w-3.5" /> {t.blindShieldTitle}
            </span>
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              {t.studentHeroTitle}
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">{t.studentHeroSub}</p>
          </div>

          {/* Live Blind Preview Card */}
          {activeStudent && (
            <div className="w-full max-w-sm rounded-xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
              <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                <span className="flex items-center gap-1">
                  <EyeOff className="h-3.5 w-3.5" /> {t.yourBlindCard}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-mono text-lg font-bold text-white">
                    #{activeStudent.blind_id}
                  </p>
                  <p className="text-[11px] text-slate-300 flex items-center gap-1">
                    <Lock className="h-3 w-3 text-amber-300" /> {t.hiddenFromRecruiter}
                  </p>
                </div>
                <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-200">
                  {activeStudent.college_tier} Hidden
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(activeStudent.skills || []).slice(0, 5).map((sk) => (
                  <span
                    key={sk}
                    className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium text-slate-100"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Profile Selector / Register Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <label className="text-xs font-bold text-slate-500">{t.selectProfile}:</label>
          <select
            value={selectedStudentId || ''}
            onChange={(e) => setSelectedStudentId(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.blind_id} · {s.college_tier})
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={() => setShowRegister((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>{t.createNewProfile}</span>
        </button>
      </div>

      {/* Registration Drawer */}
      {showRegister && (
        <form
          onSubmit={handleRegister}
          className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm space-y-4 animate-reveal-pop"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">{t.createNewProfile}</h2>
            <button
              type="button"
              onClick={() => setShowRegister(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              placeholder={t.fullName}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <input
              required
              type="email"
              placeholder={t.email}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <input
              required
              placeholder={t.collegeName}
              value={form.college}
              onChange={(e) => setForm({ ...form, college: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <select
              value={form.college_tier}
              onChange={(e) => setForm({ ...form, college_tier: e.target.value })}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="Tier-3">Tier-3 College</option>
              <option value="Tier-2">Tier-2 College</option>
              <option value="Tier-1">Tier-1 College</option>
              <option value="Self-Taught">Self-Taught / Bootcamp</option>
            </select>
            <input
              required
              placeholder={t.degree}
              value={form.degree}
              onChange={(e) => setForm({ ...form, degree: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <input
              placeholder={t.cgpa}
              value={form.cgpa}
              onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <input
              placeholder={t.portfolio}
              value={form.portfolio_url}
              onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <input
              placeholder={t.skillsLabel}
              value={form.skills}
              onChange={(e) => setForm({ ...form, skills: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          {regError && <p className="text-xs font-medium text-rose-600">{regError}</p>}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={regLoading}
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {regLoading ? 'Creating…' : t.registerBtn}
            </button>
          </div>
        </form>
      )}

      {/* Open Practical Jobs */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900">{t.openJobs}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {jobs.map((job) => {
            const applied = appliedJobIds.has(job.id)
            return (
              <div
                key={job.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">
                        {job.company_name}
                      </p>
                      <h3 className="text-base font-bold text-slate-900">{job.title}</h3>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/70">
                      {job.applicant_count} {t.applicantsCount}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600">{job.description}</p>

                  <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {job.location}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                      <Wallet className="h-3.5 w-3.5 text-emerald-600" /> {job.compensation}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {job.required_skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>

                  <div className="rounded-xl bg-amber-50/70 p-3 text-xs text-amber-950 ring-1 ring-amber-200/60">
                    <p className="mb-1 flex items-center gap-1 font-bold text-amber-800">
                      <FileCode2 className="h-3.5 w-3.5" /> Mini-Task
                    </p>
                    <p className="leading-relaxed">{job.task_prompt}</p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  {applied ? (
                    <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-50 py-2.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                      <CheckCircle2 className="h-4 w-4" /> {t.alreadyApplied}
                    </span>
                  ) : (
                    <button
                      onClick={() => {
                        setActiveJob(job)
                        setPreviewResult(null)
                        setApplyError('')
                      }}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-600"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{t.applyAndProve}</span>
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* My Evaluated Submissions */}
      {applications.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900">{t.mySubmissions}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {applications.map((app) => (
              <div
                key={app.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">{app.company_name}</p>
                    <h3 className="text-sm font-bold text-slate-900">{app.job_title}</h3>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-extrabold tabular-nums text-indigo-700">
                      {app.skill_score.toFixed(1)}
                    </p>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">
                      / 100
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      app.status === 'shortlisted'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {app.status === 'shortlisted' ? t.shortlistedCongrats : t.underBlindReview}
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-mono font-semibold text-indigo-700">
                    {app.evaluation_engine}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{app.ai_summary}</p>
                <div className="grid grid-cols-3 gap-2">
                  <ScoreBar label={t.problemSolving} value={app.problem_solving_score} color="bg-indigo-600" />
                  <ScoreBar label={t.codeQuality} value={app.code_quality_score} color="bg-emerald-500" />
                  <ScoreBar label={t.relevance} value={app.relevance_score} color="bg-amber-500" />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Practical Mini-Task Modal */}
      {activeJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl animate-reveal-pop">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase text-indigo-600">
                  {activeJob.company_name} · Blind Submission ({activeStudent?.blind_id})
                </p>
                <h3 className="text-base font-bold text-slate-900">{activeJob.title}</h3>
              </div>
              <button
                onClick={() => setActiveJob(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleApply} className="space-y-4 p-5">
              <div className="rounded-xl bg-amber-50 p-3.5 text-xs text-amber-950 ring-1 ring-amber-200/70">
                <strong className="block mb-1 text-amber-800">Task Prompt</strong>
                {activeJob.task_prompt}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Your Solution (Code, SQL, Architecture, or Reasoning — PII is auto-scrubbed!)
                </label>
                <textarea
                  required
                  rows={7}
                  value={submissionText}
                  onChange={(e) => setSubmissionText(e.target.value)}
                  placeholder="Paste your practical solution, code snippet, edge-case handling, and trade-offs…"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Optional Proof Link (GitHub / Repo / Demo — masked until shortlisted)
                </label>
                <input
                  type="url"
                  value={submissionUrl}
                  onChange={(e) => setSubmissionUrl(e.target.value)}
                  placeholder="https://github.com/..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              {/* Live AI Evaluation Preview Card */}
              {previewResult && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-800">
                      <Sparkles className="h-4 w-4" /> AI Blind Preview ({previewResult.evaluation_engine})
                    </span>
                    <span className="text-lg font-extrabold tabular-nums text-indigo-700">
                      {previewResult.skill_score.toFixed(1)}/100
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">{previewResult.ai_summary}</p>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <ScoreBar label={t.problemSolving} value={previewResult.problem_solving_score} color="bg-indigo-600" />
                    <ScoreBar label={t.codeQuality} value={previewResult.code_quality_score} color="bg-emerald-500" />
                    <ScoreBar label={t.relevance} value={previewResult.relevance_score} color="bg-amber-500" />
                  </div>
                  <p className="text-[11px] font-medium text-emerald-700">
                    Authenticity: <strong>{previewResult.authenticity_status}</strong> ({previewResult.authenticity_score.toFixed(0)}%) · Stripped fields: {previewResult.bias_stripped_fields.join(', ')}
                  </p>
                </div>
              )}

              {applyError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
                  {applyError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={handlePreviewEvaluate}
                  disabled={evalLoading || submissionText.trim().length < 10}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{evalLoading ? t.evaluating : t.previewWithGemini}</span>
                </button>

                <button
                  type="submit"
                  disabled={applyLoading || submissionText.trim().length < 10}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-600 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{applyLoading ? t.evaluating : t.submitProof}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
