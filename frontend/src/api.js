const API_BASE = import.meta.env.VITE_API_URL || ''

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  })
  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const body = await res.json()
      detail = body.detail || detail
    } catch {
      // ignore non-json errors
    }
    throw new Error(detail)
  }
  return res.json()
}

export const api = {
  health: () => request('/health'),
  getStudents: () => request('/students'),
  createStudent: (data) =>
    request('/students', { method: 'POST', body: JSON.stringify(data) }),
  getStudentApplications: (studentId) =>
    request(`/students/${studentId}/applications`),
  getJobs: () => request('/jobs'),
  createJob: (data) =>
    request('/jobs', { method: 'POST', body: JSON.stringify(data) }),
  evaluate: (data) =>
    request('/evaluate', { method: 'POST', body: JSON.stringify(data) }),
  applyToJob: (jobId, data) =>
    request(`/jobs/${jobId}/apply`, { method: 'POST', body: JSON.stringify(data) }),
  getJobApplicants: (jobId) => request(`/jobs/${jobId}/applicants`),
  shortlist: (applicationId) =>
    request(`/applications/${applicationId}/shortlist`, { method: 'POST' }),
  unshortlist: (applicationId) =>
    request(`/applications/${applicationId}/unshortlist`, { method: 'POST' }),
  adminSummary: () => request('/admin/summary'),
  auditBlindness: () => request('/audit/blindness'),
}
createStudent: (data) =>
