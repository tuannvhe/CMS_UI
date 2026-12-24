import { api } from './client'
import type { ImportIssue } from './healthLeave'

export interface CultureRow {
  excelRow: number; employeeId: string; name: string; dep: string; part: string; position: string; beginningTime: string
  noExerciseCount: string; exerciseScore: string; thanksRate: string; thanksScore: string
  unpaidHours: string; unpaidScore: string; volunteerCount: string; volunteerScore: string; annualLeaveHours: string; bonusScore: string
}
export interface CultureIssue { excelRow: number; code: string; detail: string | null }
export interface CulturePreview {
  token: string; fileName: string; totalRows: number; willReplace: number
  errors: CultureIssue[]; sample: CultureRow[]
}
export interface CultureCommitResult { imported: number; failed: number; replaced: number }

const base = '/admin/culture-import'

export const cultureImport = {
  preview: (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return api.post<CulturePreview>(`${base}/preview`, fd, { timeout: 180000 }).then((r) => r.data)
  },
  commit: (token: string) => api.post<CultureCommitResult>(`${base}/commit`, { token }, { timeout: 180000 }).then((r) => r.data),
  template: async () => {
    const res = await api.get<Blob>(`${base}/template`, { responseType: 'blob' })
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = 'MauDiemVanHoa.xlsx'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  },
}

export type { ImportIssue }
