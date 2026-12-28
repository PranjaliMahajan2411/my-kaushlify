import { useEffect, useState } from 'react'
import { ShieldCheck, Sparkles, CheckCircle2, RefreshCw } from 'lucide-react'
import { api } from '../api'
import ScoreBar from './ScoreBar'

export default function AdminView({ health, t }) {
  const [summary, setSummary] = useState(null)
  const [audit, setAudit] = useState(null)
  const [auditing, setAuditing] = useState(false)

  useEffect(() => {
    api.adminSummary().then(setSummary).catch(() => {})
  }, [])

  const runAudit = async () => {
    setAuditing(true)
    try {
      const res = await api.auditBlindness()
      setAudit(res)
    } finally {
      setAuditing(false)
    }
  }

  if (!summary) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Loading fairness audit…
      </div>
    )
  }

  const statCards = [
    { label: t.totalStudents, value: summary.total_students },
    { label: t.totalJobs, value: summary.total_jobs },
    { label: t.totalApps, value: summary.total_applications },
    { label: t.avgSkillScore, value: `${summary.avg_skill_score.toFixed(1)}` },
    { label: t.nonTier1Share, value: `${summary.non_tier1_shortlist_share_pct.toFixed(0)}%`, accent: true },
  ]

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t.adminTitle}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.adminSub}</p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {statCards.map((c) => (
          <div
            key={c.label}
            className={`rounded-2xl border p-4 shadow-sm ${
              c.accent
                ? 'border-emerald-200 bg-emerald-50/70'
                : 'border-slate-200 bg-white'
            }`}
          >
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              {c.label}
            </p>
            <p
              className={`mt-1 text-2xl font-extrabold tabular-nums ${
                c.accent ? 'text-emerald-700' : 'text-slate-900'
              }`}
            >
              {c.value}
            </p>
          </div>
        ))}
      </div>

      {/* Tier Breakdown */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">{t.tierBreakdown}</h2>
        <div className="space-y-4">
          {summary.tier_breakdown.map((row) => (
            <div
              key={row.tier}
              className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                  {row.tier}
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                    {row.students} students · {row.applications} evals
                  </span>
                </span>
                <span className="text-xs font-bold text-emerald-700">
                  {row.shortlisted} shortlisted ({row.shortlist_rate_pct.toFixed(0)}%)
                </span>
              </div>
              <ScoreBar
                label={t.avgSkillScore}
                value={row.avg_skill_score}
                color={row.tier === 'Tier-3' || row.tier === 'Self-Taught' ? 'bg-emerald-500' : 'bg-indigo-600'}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Grid: Blindness Audit + Gemini Engine Status */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Live Blindness Verification
            </h2>
            <button
              onClick={runAudit}
              disabled={auditing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-600 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${auditing ? 'animate-spin' : ''}`} />
              <span>{t.runAuditBtn}</span>
            </button>
          </div>
          {audit ? (
            <div
              className={`rounded-xl p-3 text-xs space-y-2 ring-1 ${
                audit.passed
                  ? 'bg-emerald-50 text-emerald-900 ring-emerald-200'
                  : 'bg-rose-50 text-rose-900 ring-rose-200'
              }`}
            >
              <p className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-4 w-4" />
                {audit.passed ? t.auditPassed : 'Audit detected leaked fields!'}
              </p>
              <p className="text-[11px] opacity-80">
                Checked <strong>{audit.checked_blind_records}</strong> unshortlisted applicant payloads.
                Enforced strip list: <code className="font-mono">{audit.forbidden_fields_enforced.join(', ')}</code>
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Click above to inspect every unshortlisted API payload in real time and verify zero PII leaks.
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-sm space-y-2.5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-indigo-950">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            {t.aiEngineHealth}
          </h2>
          <p className="text-xs text-slate-700">
            Mode: <strong className="font-mono">{health?.evaluation_mode}</strong>
          </p>
          <p className="text-xs text-slate-600">
            Gemini-evaluated applications: <strong>{summary.gemini_evaluated_count}</strong> ·
            Offline-rubric applications: <strong>{summary.offline_evaluated_count}</strong>
          </p>
          <p className="rounded-lg bg-white p-2.5 text-[11px] text-slate-600 ring-1 ring-indigo-100">
            Tip: Add <code className="font-mono text-indigo-700">GEMINI_API_KEY</code> in{' '}
            <code className="font-mono text-indigo-700">backend/.env</code> to activate live{' '}
            <strong>gemini-helium</strong> structured rubric scoring +{' '}
            <strong>gemini-decision-2</strong> calibrated originality &amp; depth checks.
          </p>
        </section>
      </div>
    </div>
  )
}
