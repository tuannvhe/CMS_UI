import { api } from './client'

/** Lệch dữ liệu máy chấm công: bảng lấy thẳng từ máy (Tbl_facial_data_bak_*) ↔ bảng vendor đẩy lên (Tbl_facial_data). Chỉ đọc. Lỗi là ProblemDetails (mã ở `title`). */
export type FacialStatus = 'matched' | 'onlyMachine' | 'onlyVendor' | 'timeDiff' | 'personDiff' | 'machineDiff' | 'typeDiff'
export const FACIAL_STATUSES: FacialStatus[] = ['onlyMachine', 'onlyVendor', 'timeDiff', 'machineDiff', 'typeDiff', 'matched']

export interface FacialSide { emp: string | null; machine: string | null; time: string | null; type: string | null; created: string | null }
/** id là chuỗi (số 18 chữ số vượt độ chính xác của JavaScript). timeDiffSeconds = vendor − máy. */
export interface FacialDiffRow {
  id: string; vendorId: string | null; status: FacialStatus; empName: string | null; machine: FacialSide | null; vendor: FacialSide | null
  diffTime: boolean; diffEmp: boolean; diffMachine: boolean; diffType: boolean; timeDiffSeconds: number | null
}
export interface FacialDiffInfo { tables: string[]; defaultTable: string | null; vendorTable: string; maxRangeDays: number; maxExportRows: number; defaultToleranceSeconds: number }
export interface FacialDiffPage {
  rows: FacialDiffRow[]; total: number; page: number; pageSize: number; counts: Record<FacialStatus, number>; sourceTable: string; vendorTable: string; generatedAt: string
}
/** status: một trạng thái hoặc 'diff' = mọi dòng lệch (trừ khớp). */
export interface FacialDiffQuery { from: string; to: string; table?: string; emp?: string; machine?: string; status?: FacialStatus | 'diff'; tolerance?: number }

export type DailyStatus = 'matched' | 'onlyMachine' | 'onlyVendor' | 'inDiff' | 'outDiff' | 'bothDiff'
export const DAILY_STATUSES: DailyStatus[] = ['inDiff', 'outDiff', 'bothDiff', 'onlyMachine', 'onlyVendor', 'matched']
/** Giờ vào đầu ngày (I) / giờ ra cuối ngày (O) mỗi bảng; *DiffSeconds = vendor − máy. */
export interface FacialDailyRow {
  emp: string; empName: string | null; date: string; machineIn: string | null; machineOut: string | null; vendorIn: string | null; vendorOut: string | null
  machineCount: number; vendorCount: number; status: DailyStatus; inDiffSeconds: number | null; outDiffSeconds: number | null
}
export interface FacialDailyPage { rows: FacialDailyRow[]; total: number; page: number; pageSize: number; counts: Record<DailyStatus, number>; sourceTable: string; vendorTable: string; generatedAt: string }

const base = '/admin/facial-diff'
const clean = (q: FacialDiffQuery) => ({ from: q.from, to: q.to, table: q.table || undefined, emp: q.emp || undefined, machine: q.machine || undefined, status: q.status || undefined, tolerance: q.tolerance })

export async function facialDiffError(e: unknown): Promise<{ code: string; detail: string }> {
  let d = (e as { response?: { data?: unknown } } | null | undefined)?.response?.data
  if (d instanceof Blob) { try { d = JSON.parse(await d.text()) } catch { d = null } }
  const p = d as { title?: string; detail?: string } | null | undefined
  return { code: p?.title ?? '', detail: p?.detail ?? '' }
}

export const facialDiff = {
  info: () => api.get<FacialDiffInfo>(`${base}/info`).then((r) => r.data),
  list: (q: FacialDiffQuery & { page: number; pageSize: number }) =>
    api.get<FacialDiffPage>(base, { params: { ...clean(q), page: q.page, pageSize: q.pageSize }, timeout: 120000 }).then((r) => r.data),
  daily: (q: Omit<FacialDiffQuery, 'status'> & { status?: DailyStatus | 'diff'; page: number; pageSize: number }) =>
    api.get<FacialDailyPage>(`${base}/daily`, { params: { ...clean(q as FacialDiffQuery), page: q.page, pageSize: q.pageSize }, timeout: 180000 }).then((r) => r.data),
  exportExcel: async (q: FacialDiffQuery) => {
    const res = await api.get<Blob>(`${base}/export`, { params: clean(q), responseType: 'blob', timeout: 300000 })
    const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(String(res.headers['content-disposition'] ?? ''))
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = m ? decodeURIComponent(m[1]) : `LechMayChamCong_${q.from.replace(/-/g, '')}_${q.to.replace(/-/g, '')}.xlsx`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  },
}
