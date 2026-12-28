import { useState } from 'react'
import {
  Lock,
  Unlock,
  ShieldCheck,
  GraduationCap,
  Mail,
  ExternalLink,
  Sparkles,
  X,
  Award,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react'

export default function IdentityRevealModal({ applicant, onClose, onConfirmShortlist, t }) {
  const [phase, setPhase] = useState(applicant?.is_identity_revealed ? 'revealed' : 'confirm')
  const [revealedData, setRevealedData] = useState(
    applicant?.is_identity_revealed ? applicant : null
  )
  const [error, setError] = useState('')

  if (!applicant) return null

  const handleConfirm = async () => {
    setError('')
    setPhase('unlocking')
    try {
      const data = await onConfirmShortlist(applicant.id)
      // Brief intentional beat so judges visually experience the blind -> revealed moment
      await new Promise((r) => setTimeout(r, 550))
      setRevealedData(data)
      setPhase('revealed')
    } catch (err) {
      setError(err.message || 'Failed to shortlist candidate')
      setPhase('confirm')
    }
  }

  const identity = revealedData?.revealed_identity

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 animate-reveal-pop">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                phase === 'revealed'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-indigo-100 text-indigo-700'
              }`}
            >
              {phase === 'revealed' ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.revealTitle}</h3>
              <p className="text-xs text-slate-500 font-mono">
                {applicant.blind_label} · Score {applicant.skill_score.toFixed(1)}/100
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Before vs After Split */}
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {/* BEFORE: Blind Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-wider text-slate-500">
                {t.revealBefore}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                <ShieldCheck className="h-3 w-3" /> Blind
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 font-mono text-xs font-bold text-emerald-300">
                #{applicant.rank}
              </div>
              <div>
                <p className="font-mono text-sm font-bold text-slate-900">
                  {applicant.blind_id}
                </p>
                <p className="text-xs text-slate-500">
                  Skill Score: <strong className="text-slate-900">{applicant.skill_score.toFixed(1)}</strong>
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 text-xs">
              {['Name', 'College & Tier', 'Degree / CGPA', 'Email & Link'].map((field) => (
                <div
                  key={field}
                  className="flex items-center justify-between rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200/70"
                >
                  <span className="text-slate-500">{field}</span>
                  <span className="select-none rounded bg-slate-200 px-2 py-0.5 font-mono text-[10px] text-slate-400 blur-[1px]">
                    REDACTED
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* AFTER: Unlocked Identity */}
          <div
            className={`relative overflow-hidden rounded-xl border p-4 transition-all duration-500 ${
              phase === 'revealed'
                ? 'border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-teal-50/70 shadow-sm'
                : 'border-dashed border-indigo-200 bg-indigo-50/30'
            }`}
          >
            {phase === 'revealed' && (
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/70 to-transparent animate-unlock-shine" />
            )}

            <div className="mb-3 flex items-center justify-between">
              <span
                className={`text-[10px] font-bold tracking-wider ${
                  phase === 'revealed' ? 'text-emerald-700' : 'text-indigo-500'
                }`}
              >
                {t.revealAfter}
              </span>
              {phase === 'revealed' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                  <CheckCircle2 className="h-3 w-3" /> {t.revealSuccessBadge}
                </span>
              )}
            </div>

            {phase === 'revealed' && identity ? (
              <div className="space-y-3 animate-reveal-pop">
                <div>
                  <p className="text-lg font-extrabold text-slate-900">{identity.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      <Award className="h-3 w-3" /> {identity.college_tier}
                    </span>
                    {identity.cgpa && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        CGPA {identity.cgpa}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-2 rounded-xl bg-white/90 p-3 text-xs ring-1 ring-emerald-200/70">
                  <div className="flex items-start gap-2">
                    <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <p className="font-semibold text-slate-900">{identity.college}</p>
                      <p className="text-slate-500">{identity.degree}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="font-mono text-slate-800">{identity.email}</span>
                  </div>
                  {(revealedData?.submission_url || identity.portfolio_url) && (
                    <a
                      href={revealedData?.submission_url || identity.portfolio_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 font-semibold text-indigo-600 hover:text-indigo-800"
                    >
                      <ExternalLink className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        {revealedData?.submission_url || identity.portfolio_url}
                      </span>
                    </a>
                  )}
                </div>

                <p className="rounded-lg bg-emerald-100/70 px-3 py-2 text-[11px] font-medium text-emerald-900">
                  Ranked <strong>#{applicant.rank}</strong> purely on practical skill before college pedigree was revealed.
                </p>
              </div>
            ) : (
              <div className="flex h-[200px] flex-col items-center justify-center text-center px-3">
                <div
                  className={`mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-indigo-100 ${
                    phase === 'unlocking' ? 'animate-pulse' : ''
                  }`}
                >
                  {phase === 'unlocking' ? (
                    <Sparkles className="h-6 w-6 text-indigo-600" />
                  ) : (
                    <Lock className="h-6 w-6 text-indigo-500" />
                  )}
                </div>
                <p className="text-sm font-bold text-slate-800">
                  {phase === 'unlocking' ? 'Unlocking Server Vault…' : 'Identity Encrypted Until Shortlist'}
                </p>
                <p className="mt-1 text-xs text-slate-500">{t.revealLockedDesc}</p>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="mx-5 mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
            {error}
          </div>
        )}

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          {phase === 'revealed' ? (
            <button
              onClick={onClose}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
            >
              <span>{t.revealDoneBtn}</span>
            </button>
          ) : (
            <>
              <button
                onClick={onClose}
                disabled={phase === 'unlocking'}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {t.cancel}
              </button>
              <button
                onClick={handleConfirm}
                disabled={phase === 'unlocking'}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-70"
              >
                <span>{t.revealConfirmBtn}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
