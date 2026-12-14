import { api } from './client'

export interface IdCardLookupRow { id: number; fullName: string; fingerCode: string | null; employeeId: string | null; department: string | null; position: string | null; title: string | null; phone: string | null; newAddress: string | null; shiftType: number | null; site: string; startDate: string | null; oldAddress: string | null; photoUrl: string | null }
/** erp: kết quả cập nhật lại ERP sau khi lưu ca kíp (updated / same / failed / skipped = người chưa có bên ERP hoặc ERP tắt). */
export interface IdCardShiftResult { erp: string; error?: string | null }
export interface IdCardLookupPage { rows: IdCardLookupRow[]; total: number; page: number; pageSize: number }

const base = '/admin/id-card-lookup'

export const idCardLookup = {
  /** Trả toàn bộ dòng khớp (pageSize 0): bảng lọc cột và phân trang phía trình duyệt. */
  list: (q: string, from?: string, to?: string) =>
    api.get<IdCardLookupPage>(base, { params: { q: q || undefined, from, to, page: 1, pageSize: 0 } }).then((r) => r.data),
  /** Nhập / đổi ca kíp (null = xoá). Lưu chung với màn CCCD rồi cập nhật bên ERP nếu người đó đã có ở ERP. */
  setShift: (id: number, shiftType: number | null) =>
    api.put<IdCardShiftResult>(`${base}/${id}/shift`, { shiftType }, { timeout: 120000 }).then((r) => r.data),
  exportExcel: async (q: string, from?: string, to?: string) => {
    const res = await api.get<Blob>(`${base}/export`, { params: { q: q || undefined, from, to }, responseType: 'blob', timeout: 300000 })
    const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(String(res.headers['content-disposition'] ?? ''))
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = m ? decodeURIComponent(m[1]) : 'NhanVienMoi.xlsx'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  },
}
