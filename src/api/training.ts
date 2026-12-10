import { api } from './client'

export interface TrainingSession {
  id: number; title: string; trainer: string | null; location: string | null; startAt: string; endAt: string; lateMinutes: number
  note: string | null; meetUrl?: string | null; status: 'active' | 'cancelled'; createdBy: string | null; attendees: number; completed: number; responses: number; surveySentAt: string | null; survey: TrainingQuestion[]
}
export interface TrainingSessionInput { title: string; trainer?: string; location?: string; startAt: string; endAt: string; lateMinutes: number; note?: string; meetUrl?: string }
export interface TrainingAttendance {
  id: number; sessionId: number; personKey: string; userId: string | null; employeeId: string | null; name: string | null; department: string | null
  checkInAt: string | null; checkOutAt: string | null; inIp: string | null; outIp: string | null; inDevice: string | null; outDevice: string | null; manualBy: string | null; rewardId: number | null; checksHit: number; checksDue: number; answersJson: string | null; answeredAt: string | null
}
export interface TrainingPersonCount { personKey: string; userId: string | null; employeeId: string | null; name: string | null; department: string | null; pending: number; total: number; lastAt: string | null; lastReward: string | null }
export interface TrainingReward { id: number; personKey: string; name: string | null; department: string | null; sessionCount: number; note: string | null; issuedAt: string; issuedBy: string | null; cancelledAt: string | null }
export interface TrainingIpRange { id: number; name: string | null; value: string; createdBy: string | null; createdAt: string }
export interface TrainingPrintQr { inToken: string; outToken: string; inExpiresAt: string; outExpiresAt: string }
export interface TrainingUserPick { userId: string; employeeId: string | null; name: string; department: string | null }
export interface TrainingQr { token: string; window: number; expiresIn: number }
export interface TrainingMine {
  session: { id: number; title: string; trainer: string | null; location: string | null; startAt: string; endAt: string; status: string; meetUrl?: string | null }
  checkInAt: string | null; checkOutAt: string | null; late: boolean; survey: TrainingQuestion[]; answers: Record<string, string>; answeredAt: string | null; now: string
}
export interface TrainingQuestion { id: string; type: 'rating' | 'choice' | 'text'; text: string; required: boolean; options?: string[] | null }
export interface TrainingQuestionResult { question: TrainingQuestion; answers: number; average: number | null; counts: Record<string, number>; texts: { name: string | null; department: string | null; at: string; text: string }[] }
export interface TrainingSurveyResults { attendees: number; responses: number; questions: TrainingQuestionResult[] }
export interface TrainingEvaluationRow { sessionId: number; title: string; trainer: string | null; startAt: string; status: string; attendees: number; responses: number; average: number | null; distribution: number[]; comments: number; surveySentAt: string | null }
export interface TrainingEvaluations { average: number | null; sessions: number; responses: number; rows: TrainingEvaluationRow[] }
export interface TrainingCheckResult { kind: 'in' | 'out'; at: string; late: boolean; already: boolean; title: string }

/** Mã thiết bị ngẫu nhiên của trình duyệt (để phát hiện một điện thoại điểm danh hộ nhiều người). */
export function trainingDeviceId(): string {
  try {
    let d = localStorage.getItem('trainingDevice')
    if (!d) { d = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('trainingDevice', d) }
    return d
  } catch { return '' }
}

export const training = {
  mine: (id: number) => api.get<TrainingMine>(`/training/sessions/${id}`).then((r) => r.data),
  check: (b: { sessionId: number; kind: string; token: string }) => api.post<TrainingCheckResult>('/training/check', { ...b, device: trainingDeviceId() }).then((r) => r.data),
  submitSurvey: (sessionId: number, answers: Record<string, string>) => api.post('/training/survey', { sessionId, answers }).then(() => undefined),
  // quản lý
  sessions: () => api.get<TrainingSession[]>('/admin/training/sessions').then((r) => r.data),
  session: (id: number) => api.get<{ session: TrainingSession; now: string; windowSeconds: number; outOpenBeforeEnd: number }>(`/admin/training/sessions/${id}`).then((r) => r.data),
  create: (b: TrainingSessionInput) => api.post<{ id: number }>('/admin/training/sessions', b).then((r) => r.data),
  update: (id: number, b: TrainingSessionInput) => api.put(`/admin/training/sessions/${id}`, b).then(() => undefined),
  cancel: (id: number, undo = false) => api.post(`/admin/training/sessions/${id}/cancel`, null, { params: { undo } }).then(() => undefined),
  saveSurvey: (id: number, questions: TrainingQuestion[]) => api.put<TrainingQuestion[]>(`/admin/training/sessions/${id}/survey`, { questions }).then((r) => r.data),
  sendSurvey: (id: number) => api.post<{ recipients: number }>(`/admin/training/sessions/${id}/survey/send`).then((r) => r.data),
  surveyResults: (id: number) => api.get<TrainingSurveyResults>(`/admin/training/sessions/${id}/survey/results`).then((r) => r.data),
  qr: (id: number, kind: string) => api.get<TrainingQr>(`/admin/training/sessions/${id}/qr`, { params: { kind } }).then((r) => r.data),
  exportCounts: async () => {
    const res = await api.get<Blob>('/admin/training/counts/export', { responseType: 'blob', timeout: 120000 })
    const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(String(res.headers['content-disposition'] ?? ''))
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = m ? decodeURIComponent(m[1]) : 'HocVienVina_ThongKe.xlsx'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  },
  evaluations: () => api.get<TrainingEvaluations>('/admin/training/evaluations').then((r) => r.data),
  printQr: (id: number, expiresIn: string, expiresOut: string) => api.post<TrainingPrintQr>(`/admin/training/sessions/${id}/qr-print`, { expiresIn, expiresOut }).then((r) => r.data),
  users: (q: string) => api.get<TrainingUserPick[]>('/admin/training/users', { params: { q } }).then((r) => r.data),
  attendees: (id: number) => api.get<TrainingAttendance[]>(`/admin/training/sessions/${id}/attendees`).then((r) => r.data),
  manual: (id: number, b: { employeeId: string; checkInAt?: string; checkOutAt?: string }) => api.post(`/admin/training/sessions/${id}/manual`, b).then(() => undefined),
  remove: (id: number, personKey: string) => api.delete(`/admin/training/sessions/${id}/attendees/${encodeURIComponent(personKey)}`).then(() => undefined),
  counts: () => api.get<{ threshold: number; people: TrainingPersonCount[] }>('/admin/training/counts').then((r) => r.data),
  history: (personKey: string) => api.get<TrainingAttendance[]>(`/admin/training/people/${encodeURIComponent(personKey)}/history`).then((r) => r.data),
  reward: (personKey: string, note?: string) => api.post<{ sessions: number }>('/admin/training/rewards', { personKey, note }).then((r) => r.data),
  rewards: () => api.get<TrainingReward[]>('/admin/training/rewards').then((r) => r.data),
  ipRanges: () => api.get<{ myIp: string | null; ranges: TrainingIpRange[] }>('/admin/training/ip-ranges').then((r) => r.data),
  addIpRange: (b: { name?: string; value: string }) => api.post('/admin/training/ip-ranges', b).then(() => undefined),
  deleteIpRange: (id: number) => api.delete(`/admin/training/ip-ranges/${id}`).then(() => undefined),
  cancelReward: (id: number) => api.post(`/admin/training/rewards/${id}/cancel`).then(() => undefined),
}
