import { api } from './client'

export interface HySupportPerson { id: number; employeeId: string; fullName: string | null; department: string | null; shift: string | null; registerType: string | null; startDate: string | null; endDate: string | null; position: string | null; note: string | null }
export interface HySupportDay { date: string; scans: number; manual: boolean }
export interface HySupportExtra { id: number; employeeId: string; fullName: string | null; department: string | null; date: string; reason: string; createdBy: string | null; createdAt: string; status: 'draft' | 'pending' | 'approved' | 'rejected'; decidedBy: string | null; decidedAt: string | null; rejectReason: string | null; step: number; approverIds: string[]; approverNames: string[] }
export interface HySupportExtraResult { added: number; duplicate: number; notFound: string[] }
export interface HySupportRow { employeeId: string; fullName: string | null; department: string | null; registerType: string | null; sessions: number; days: HySupportDay[] }
export interface HySupportStats { month: string; from: string; to: string; people: number; went: number; totalSessions: number; rows: HySupportRow[] }
export interface HySupportAddResult { added: number; duplicate: string[]; notFound: string[]; invalid: string[] }
export interface HySupportSyncResult { applied: boolean; added: number; updated: number; unchanged: number; removed: number; notFound: string[]; removedCodes: string[] }

const base = '/admin/hy-support'

export const hySupport = {
  people: () => api.get<HySupportPerson[]>(`${base}/people`).then((r) => r.data),
  add: (codes: string, note?: string, startDate?: string) => api.post<HySupportAddResult>(`${base}/people`, { codes, note, startDate }).then((r) => r.data),
  /** Đẩy file HR: preview = true chỉ xem trước (thêm / cập nhật / xoá bao nhiêu người), false là áp dụng. */
  sync: (file: File, preview: boolean) => {
    const f = new FormData(); f.append('file', file)
    return api.post<HySupportSyncResult>(`${base}/people/sync`, f, { params: { preview }, timeout: 120000 }).then((r) => r.data)
  },
  /** File mẫu (current = false) hoặc danh sách hiện tại theo đúng định dạng mẫu (current = true). */
  template: async (current: boolean) => {
    const res = await api.get<Blob>(`${base}/template`, { params: { current }, responseType: 'blob' })
    const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(String(res.headers['content-disposition'] ?? ''))
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = m ? decodeURIComponent(m[1]) : 'FileMau_DanhSachHoTroHY.xlsx'
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  },
  extras: (month: string) => api.get<HySupportExtra[]>(`${base}/extras`, { params: { month } }).then((r) => r.data),
  addExtras: (codes: string, from: string, to: string, reason: string) => api.post<HySupportExtraResult>(`${base}/extras`, { codes, from, to, reason }).then((r) => r.data),
  removeExtra: (id: number) => api.delete(`${base}/extras/${id}`),
  remove: (id: number) => api.delete(`${base}/people/${id}`),
  stats: (month: string) => api.get<HySupportStats>(`${base}/stats`, { params: { month } }).then((r) => r.data),
  exportExcel: async (month: string) => {
    const res = await api.get<Blob>(`${base}/export`, { params: { month }, responseType: 'blob', timeout: 300000 })
    const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(String(res.headers['content-disposition'] ?? ''))
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = m ? decodeURIComponent(m[1]) : 'BuoiHoTroHungYen.xlsx'
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  },
}
