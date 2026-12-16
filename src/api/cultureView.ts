import { api } from './client'

export interface CultureColumn { name: string; type: string }
export interface CultureTable {
  columns: CultureColumn[]; rows: (string | number | null)[][]
  empColumn: number; depColumn: number; departments: string[]; year: number; years: number[]
}
/** year: bỏ trống = năm hiện tại, 0 = mọi năm. */
export interface CultureViewFilter { search?: string; department?: string; year?: number }

const params = (f: CultureViewFilter) => ({ search: f.search || undefined, department: f.department || undefined, year: f.year })

export const getCultureView = (f: CultureViewFilter) =>
  api.get<CultureTable>('/admin/culture-view', { params: params(f), timeout: 120000 }).then((r) => r.data)

export async function downloadCultureExcel(f: CultureViewFilter) {
  const res = await api.get<Blob>('/admin/culture-view/export', { params: params(f), responseType: 'blob', timeout: 300000 })
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(res.headers['content-disposition'] ?? '')
  const url = URL.createObjectURL(res.data)
  const a = document.createElement('a')
  a.href = url
  a.download = m ? decodeURIComponent(m[1]) : 'DiemVanHoa.xlsx'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

/** Mã lỗi (title của ProblemDetails); với blob thì đọc nội dung JSON. */
export async function cultureViewErrorCode(e: unknown): Promise<string> {
  const err = e as { response?: { status?: number; data?: unknown } }
  const data = err.response?.data
  try {
    if (data instanceof Blob) return (JSON.parse(await data.text()) as { title?: string }).title ?? ''
    return (data as { title?: string } | undefined)?.title ?? (err.response?.status === 403 ? 'forbidden' : '')
  } catch { return '' }
}
