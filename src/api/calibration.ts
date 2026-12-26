import { api } from './client'
import type { ImportIssue } from './healthLeave'

export type CalibLevel = 'expired' | 'urgent' | 'warn' | 'ok' | 'none' | 'off'

export interface CalibInput {
  assetNo: string; serialNo?: string | null; nameEn?: string | null; nameVn?: string | null; model?: string | null; maker?: string | null; spec?: string | null
  status?: string | null; location?: string | null; dept?: string | null; factory?: string | null; pic?: string | null
  calibDate?: string | null; expireDate?: string | null; calibType?: string | null; certNo?: string | null; certBody?: string | null; nextPlan?: string | null; remark?: string | null
}
export interface CalibDevice extends Required<Omit<CalibInput, 'assetNo' | 'status'>> {
  id: number; assetNo: string; status: string; remainDays: number | null; level: CalibLevel
  createdAt: string; createdBy: string | null; updatedAt: string | null; updatedBy: string | null
}
export interface CalibList { rows: CalibDevice[]; warnDays: number; urgentDays: number; cycleDays: number; today: string }
export interface CalibRecipient { id: number; email: string; fullName: string | null; factory: string | null; active: boolean; createdAt: string; createdBy: string | null }
export interface CalibImportRow { excelRow: number; input: CalibInput }
export interface CalibPreview {
  token: string; fileName: string; totalRows: number; willCreate: number; willUpdate: number
  errors: ImportIssue[]; warnings: ImportIssue[]; sample: CalibImportRow[]
}
export interface CalibCommitResult { created: number; updated: number }
export interface CalibSendResult { devices: number; recipients: number; sent: number; failed: number }

const base = '/admin/calibration'

export const calibration = {
  list: () => api.get<CalibList>(base).then((r) => r.data),
  create: (b: CalibInput) => api.post<{ id: number }>(base, b).then((r) => r.data),
  update: (id: number, b: CalibInput) => api.put(`${base}/${id}`, b).then((r) => r.data),
  remove: (ids: number[]) => api.post<{ deleted: number }>(`${base}/delete`, { ids }).then((r) => r.data),
  calibrate: (b: { ids: number[]; calibDate: string; certNo?: string; certBody?: string; calibType?: string }) =>
    api.post<{ updated: number }>(`${base}/calibrate`, b).then((r) => r.data),
  preview: (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return api.post<CalibPreview>(`${base}/import/preview`, fd, { timeout: 180000 }).then((r) => r.data)
  },
  commit: (token: string) => api.post<CalibCommitResult>(`${base}/import/commit`, { token }, { timeout: 180000 }).then((r) => r.data),
  template: async () => {
    const res = await api.get<Blob>(`${base}/import/template`, { responseType: 'blob' })
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = 'MauThietBiHieuChuan.xlsx'
    a.click()
    URL.revokeObjectURL(url)
  },
  recipients: () => api.get<CalibRecipient[]>(`${base}/recipients`).then((r) => r.data),
  addRecipients: (b: { emails: string; fullName?: string; factory?: string }) =>
    api.post<{ added: number; duplicate: number; invalid: string[] }>(`${base}/recipients`, b).then((r) => r.data),
  setRecipientActive: (id: number, active: boolean) => api.put(`${base}/recipients/${id}/active`, { active }).then((r) => r.data),
  removeRecipients: (ids: number[]) => api.post<{ deleted: number }>(`${base}/recipients/delete`, { ids }).then((r) => r.data),
  send: (to?: string) => api.post<CalibSendResult>(`${base}/send`, null, { params: to ? { to } : undefined }).then((r) => r.data),
}
