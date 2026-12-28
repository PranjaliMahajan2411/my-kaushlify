import { useEffect, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { api } from './api'
import { translations } from './i18n'
import Navbar from './components/Navbar'
import StudentView from './components/StudentView'
import RecruiterView from './components/RecruiterView'
import AdminView from './components/AdminView'

export default function App() {
  const [role, setRole] = useState('recruiter')
  const [lang, setLang] = useState('en')
  const [health, setHealth] = useState(null)
  const [students, setStudents] = useState([])
  const [jobs, setJobs] = useState([])
  const [bootError, setBootError] = useState('')
  const [loading, setLoading] = useState(true)

  const t = translations[lang] || translations.en

  const refreshData = async () => {
    try {
      const [h, s, j] = await Promise.all([api.health(), api.getStudents(), api.getJobs()])
      setHealth(h)
      setStudents(s)
      setJobs(j)
      setBootError('')
    } catch (err) {
      setBootError(
        `Cannot reach Kaushlify FastAPI backend (${err.message}). Make sure uvicorn is running on port 8000.`
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refreshData()
  }, [])

  return (
    <div className="min-h-screen bg-[#F6F7FA]">
      <Navbar
        role={role}
        setRole={setRole}
        lang={lang}
        setLang={setLang}
        health={health}
        t={t}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {bootError && (
          <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-bold">Backend Connection Error</p>
              <p className="mt-0.5">{bootError}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm font-medium text-slate-500">
            Loading Kaushlify…
          </div>
        ) : role === 'student' ? (
          <StudentView
            students={students}
            jobs={jobs}
            onStudentCreated={(created) => setStudents((prev) => [created, ...prev])}
            onApplied={refreshData}
            t={t}
          />
        ) : role === 'recruiter' ? (
          <RecruiterView
            jobs={jobs}
            onJobCreated={(created) => setJobs((prev) => [created, ...prev])}
            onShortlistChanged={refreshData}
            t={t}
          />
        ) : (
          <AdminView health={health} t={t} />
        )}
      </main>
    </div>
  )
}
