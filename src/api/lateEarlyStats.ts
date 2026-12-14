import { api } from './client'

export type LeKind = '' | 'late' | 'early'

export interface LeRow {
  kind: 'late' | 'early'; id: number; employeeId: string; fullName: string; department: string | null
  date: string; timeFrom: string; timeTo: string; reason: string
}
export interface LeSummary { employeeId: string; fullName: string; department: string | null; lateCount: number; earlyCount: number; total: number; lastDate: string | null }
export interface LeTotals { late: number; early: number; employees: number }
export interface LePage { totals: LeTotals; page: number; pageSize: number; total: number; rows: LeRow[]; summary: LeSummary[] }
export interface LeFilter { from: string; to: string; kind: LeKind; department?: string; employee?: string }

const params = (f: LeFilter) => ({ from: f.from, to: f.to, kind: f.kind || undefined, department: f.department || undefined, employee: f.employee || undefined })

export const getLateEarlyStats = (f: LeFilter, page: number, pageSize: number) =>
  api.get<LePage>('/admin/late-early-stats', { params: { ...params(f), page, pageSize }, timeout: 180000 }).then((r) => r.data)

/** Tải Excel hai sheet (Chi tiết + Tổng hợp) có header Authorization rồi cho trình duyệt lưu. */
export async function downloadLateEarlyExcel(f: LeFilter) {
  const res = await api.get<Blob>('/admin/late-early-stats/export', { params: params(f), responseType: 'blob', timeout: 300000 })
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(res.headers['content-disposition'] ?? '')
  const name = m ? decodeURIComponent(m[1]) : `ThongKe_DiMuonVeSom_${f.from}_${f.to}.xlsx`
  const url = URL.createObjectURL(res.data)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

/** Mã lỗi (title của ProblemDetails); với blob thì đọc nội dung JSON. */
export async function leErrorCode(e: unknown): Promise<string> {
  const err = e as { response?: { status?: number; data?: unknown } }
  const data = err.response?.data
  try {
    if (data instanceof Blob) return (JSON.parse(await data.text()) as { title?: string }).title ?? ''
    return (data as { title?: string } | undefined)?.title ?? (err.response?.status === 403 ? 'forbidden' : '')
  } catch { return '' }
}
