import { api } from './client'

export type MarchSurveyState = 'off' | 'waiting' | 'open' | 'closed'
export interface MarchQuestion { id: string; section: string | null; type: 'rating' | 'choice' | 'text'; text: string; required: boolean; options?: string[] | null; allowOther: boolean }
export interface MarchEvent {
  id: number; roundNo: number | null; title: string; startDate: string; endDate: string; location: string | null; note: string | null; status: 'active' | 'cancelled'
  surveyOn: boolean; surveyCloseDate: string | null; surveyIntro: string | null; surveyNotifiedAt: string | null; createdBy: string | null
  members: number; absent: number; failed: number; responses: number; surveyState: MarchSurveyState; survey: MarchQuestion[]
}
export interface MarchEventInput { roundNo: number | null; title: string; startDate: string; endDate: string; location?: string; note?: string; surveyOn: boolean; surveyCloseDate: string | null }
export interface MarchPersonPick { personKey: string; name: string; department: string | null; hasAccount: boolean; times: number; lastRound: string | null; mustRedo: boolean; warn: boolean }
export interface MarchMember { personKey: string; fullName: string | null; department: string | null; absent: boolean; failed: boolean; answeredAt: string | null; hasAccount: boolean; answers: Record<string, string>; times: number; lastRound: string | null; mustRedo: boolean; warn: boolean }
export interface MarchPersonStat { personKey: string; fullName: string | null; department: string | null; times: number; lastDate: string; rounds: string[]; mustRedo: boolean }
export interface MarchQuestionResult { question: MarchQuestion; answers: number; average: number | null; counts: Record<string, number>; texts: { personKey: string; name: string | null; department: string | null; at: string; text: string }[] }
export interface MarchResults { expected: number; responses: number; questions: MarchQuestionResult[] }
export interface MarchPending { pending: boolean; eventId: number | null; title: string | null; endDate: string | null; closeDate: string | null }
export interface MarchMine { eventId: number; roundNo: number | null; title: string; startDate: string; endDate: string; location: string | null; survey: MarchSurveyState | 'answered'; answeredAt: string | null }
export interface MarchForm {
  id: number; roundNo: number | null; title: string; startDate: string; endDate: string; location: string | null; closeDate: string | null; intro: string | null
  state: MarchSurveyState | 'answered'; questions: MarchQuestion[]; answers: Record<string, string>; answeredAt: string | null; employeeId: string; fullName: string | null; department: string | null
}

/** Đáp án "Mục khác" của câu chọn được lưu dạng "#other:nội dung"; trong bảng đếm nó nằm dưới khoá "#other". */
export const MARCH_OTHER = '#other'
export const MARCH_OTHER_PREFIX = '#other:'

async function download(url: string, fallback: string, method: 'get' | 'post' = 'get') {
  const res = await api.request<Blob>({ url, method, responseType: 'blob', timeout: 120000 })
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(String(res.headers['content-disposition'] ?? ''))
  const href = URL.createObjectURL(res.data)
  const a = document.createElement('a')
  a.href = href
  a.download = m ? decodeURIComponent(m[1]) : fallback
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 60000)
}

export const march = {
  pending: () => api.get<MarchPending>('/march/pending').then((r) => r.data),
  mine: () => api.get<MarchMine[]>('/march/mine').then((r) => r.data),
  form: (id: number) => api.get<MarchForm>(`/march/${id}/form`).then((r) => r.data),
  submit: (id: number, answers: Record<string, string>) => api.post(`/march/${id}/answers`, { answers }).then(() => undefined),
  // quản lý
  events: () => api.get<MarchEvent[]>('/admin/march/events').then((r) => r.data),
  create: (b: MarchEventInput) => api.post<{ id: number }>('/admin/march/events', b).then((r) => r.data),
  update: (id: number, b: MarchEventInput) => api.put(`/admin/march/events/${id}`, b).then(() => undefined),
  cancel: (id: number, undo: boolean) => api.post(`/admin/march/events/${id}/cancel`, null, { params: { undo } }).then(() => undefined),
  people: (id: number) => api.get<MarchPersonPick[]>(`/admin/march/events/${id}/people`).then((r) => r.data),
  members: (id: number) => api.get<MarchMember[]>(`/admin/march/events/${id}/members`).then((r) => r.data),
  addMembers: (id: number, codes: string[]) => api.post<{ added: number; already: number; notFound: string[] }>(`/admin/march/events/${id}/members`, { codes }).then((r) => r.data),
  removeMembers: (id: number, keys: string[]) => api.post<{ count: number }>(`/admin/march/events/${id}/members/remove`, { keys }).then((r) => r.data),
  setAbsent: (id: number, keys: string[], absent: boolean) => api.post<{ count: number }>(`/admin/march/events/${id}/members/absent`, { keys, absent }).then((r) => r.data),
  setFailed: (id: number, keys: string[], failed: boolean) => api.post<{ count: number }>(`/admin/march/events/${id}/members/failed`, { keys, failed }).then((r) => r.data),
  saveSurvey: (id: number, intro: string, questions: MarchQuestion[]) => api.put(`/admin/march/events/${id}/survey`, { intro, questions }).then(() => undefined),
  editAnswers: (id: number, personKey: string, answers: Record<string, string>) => api.put(`/admin/march/events/${id}/answers`, { personKey, answers }).then(() => undefined),
  results: (id: number) => api.get<MarchResults>(`/admin/march/events/${id}/results`).then((r) => r.data),
  remind: (id: number) => api.post<{ count: number }>(`/admin/march/events/${id}/remind`).then((r) => r.data),
  stats: () => api.get<MarchPersonStat[]>('/admin/march/stats').then((r) => r.data),
  exportEvent: (id: number) => download(`/admin/march/events/${id}/export`, `HanhQuan_${id}.xlsx`),
  exportRoster: (id: number) => download(`/admin/march/events/${id}/roster`, `HanhQuan_${id}_DanhSach.xlsx`, 'post'),
  exportStats: () => download('/admin/march/stats/export', 'HanhQuan_NguoiDaDi.xlsx'),
}
