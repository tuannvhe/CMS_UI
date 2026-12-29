import { api } from './client'

/* 2026-12-29 [Truong] - Hung Yen crew schedule */
export type HyCrewKind = 'day' | 'night' | 'rest'
export interface HyCrewPerson { id: number; employeeId: string; fullName: string | null; department: string | null; crew: string; startDate: string; endDate: string | null; note: string | null; updatedAt: string | null; updatedBy: string | null }
export interface HyCrewRowError { row: number; employeeId: string; code: 'not_found' | 'crew' | 'start_date' }
export interface HyCrewImportResult { applied: boolean; added: number; updated: number; unchanged: number; errors: HyCrewRowError[] }
export interface HyCrewScheduleDay { date: string; a: HyCrewKind; b: HyCrewKind; c: HyCrewKind }

const base = '/admin/hy-crew'

export const hyCrew = {
  list: () => api.get<HyCrewPerson[]>(base).then((r) => r.data),
  schedule: (from: string, days: number) => api.get<HyCrewScheduleDay[]>(`${base}/schedule`, { params: { from, days } }).then((r) => r.data),
  add: (employeeId: string, crew: string, startDate: string) => api.post<HyCrewImportResult>(base, { employeeId, crew, startDate }).then((r) => r.data),
  /** Nhập file HR: preview = true chỉ xem trước, false là ghi. Chỉ thêm / cập nhật, không xoá người không có trong file. */
  importFile: (file: File, preview: boolean) => {
    const f = new FormData(); f.append('file', file)
    return api.post<HyCrewImportResult>(`${base}/import`, f, { params: { preview }, timeout: 120000 }).then((r) => r.data)
  },
  update: (id: number, body: { crew: string; startDate: string; endDate: string | null; note: string | null }) => api.put(`${base}/${id}`, body),
  remove: (id: number) => api.delete(`${base}/${id}`),
}
