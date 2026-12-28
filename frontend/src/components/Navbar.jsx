import { ShieldCheck, Sparkles, User, Briefcase, BarChart3, Globe } from 'lucide-react'

export default function Navbar({ role, setRole, lang, setLang, health, t }) {
  const roles = [
    { id: 'student', label: t.roleStudent, icon: User },
    { id: 'recruiter', label: t.roleRecruiter, icon: Briefcase },
    { id: 'admin', label: t.roleAdmin, icon: BarChart3 },
  ]

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-slate-900">
                  Kaushlify
                </span>
                <span className="hidden rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200/70 sm:inline-flex">
                  {t.builtForIndia}
                </span>
              </div>
              <p className="truncate text-[11px] font-medium text-slate-500">{t.brandTag}</p>
            </div>
          </div>

          {/* Desktop Role Switcher */}
          <nav className="hidden items-center rounded-xl bg-slate-100 p-1 md:flex" aria-label="Role switcher">
            {roles.map(({ id, label, icon: Icon }) => {
              const active = role === id
              return (
                <button
                  key={id}
                  onClick={() => setRole(id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/70'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              )
            })}
          </nav>

          {/* Right Controls: Gemini Status + Language Toggle */}
          <div className="flex items-center gap-2">
            <div
              title={health?.evaluation_mode || 'Checking API status'}
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 sm:inline-flex ${
                health?.gemini_configured
                  ? 'bg-indigo-50 text-indigo-700 ring-indigo-200'
                  : 'bg-slate-50 text-slate-600 ring-slate-200'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              <span>{health?.gemini_configured ? t.geminiLive : t.offlineDemo}</span>
            </div>

            <button
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              aria-label="Toggle language"
            >
              <Globe className="h-3.5 w-3.5 text-indigo-600" />
              <span className={lang === 'en' ? 'text-slate-900' : 'text-slate-400'}>EN</span>
              <span className="text-slate-300">|</span>
              <span className={lang === 'hi' ? 'text-slate-900' : 'text-slate-400'}>हिंदी</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile-first Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-md md:hidden">
        {roles.map(({ id, label, icon: Icon }) => {
          const active = role === id
          return (
            <button
              key={id}
              onClick={() => setRole(id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          )
        })}
      </nav>
    </>
  )
}
