import axios, { type AxiosInstance } from 'axios'
import { api } from './client'

export type FwStage = 'request' | 'letter' | 'flight' | 'review' | 'active' | 'out' | 'cancelled'
export type FwVisaKind = 'DN1' | 'EVISA' | 'OTHER'
export type FwAlert = 'visa_over' | 'visa_soon' | 'res_due' | 'res_late' | 'res_wait' | 'res_over' | 'res_soon' | 'review_wait' | 'letter_wait' | 'no_entry'
export type FwFileKind = 'passport' | 'letter' | 'ticket' | 'visa' | 'stamp' | 'residence' | 'extension' | 'exit_ticket' | 'exit_stamp'

export interface FwFile { id: number; entryId: number; kind: FwFileKind; fileName: string | null; createdAt: string; createdBy: string | null; pdf: boolean }
export interface FwRequestInput {
  contractorId?: number; visaKind: FwVisaKind; fullName: string; dob: string; passportNo: string; passportExpiry?: string | null; nationality?: string | null; sex?: string | null
  planDate?: string | null; planGate?: string | null; planExitDate?: string | null
}
export interface FwEntry {
  id: number; contractorId: number; contractorName: string; visaKind: FwVisaKind; stage: FwStage; isOpen: boolean
  fullName: string; dob: string; passportNo: string; passportExpiry: string | null; nationality: string | null; sex: string | null
  planDate: string | null; planGate: string | null; planExitDate: string | null
  flightDate: string | null; flightNo: string | null; flightTime: string | null; flightGate: string | null
  visaNo: string | null; visaType: string | null; visaFrom: string | null; visaTo: string | null
  entryDate: string | null; entryGate: string | null; permittedTo: string | null; ocrCheck: string | null
  resAddress: string | null; resTo: string | null; resRemainDays: number | null; stampIsVisa?: boolean; trip: number; latest: boolean; resAt: string | null; resConfirmedAt: string | null; resConfirmedBy: string | null
  returnNote: string | null; submittedAt: string | null; confirmedAt: string | null; confirmedBy: string | null; extendCount: number
  exitDate: string | null; exitGate: string | null; dueDate: string | null; remainDays: number | null; /** Chỉ có khi mở hồ sơ. */ canDelete: boolean; alerts: FwAlert[]; files: FwFile[]
}
export interface FwLog { id: number; at: string; actor: string; action: string; detail: string | null }
export interface FwList { rows: FwEntry[]; today: string; canRead: boolean; canAi: boolean; warnDays: number; residenceDays: number; extendMonths: number }
export interface FwMrz { fullName: string | null; passportNo: string | null; nationality: string | null; dob: string | null; sex: string | null; passportExpiry: string | null; checked: boolean }
/** Kết quả AI đọc giấy tờ: reading = đang đọc, none = không đọc được, off = máy chủ chưa bật AI. Ngày ở dạng yyyy-MM-dd. */
export interface FwRead { state: 'reading' | 'done' | 'none' | 'off'; source: string | null; fields: Record<string, string | undefined>; unsure?: string[] | null }
export interface FwContractor { id: number; name: string; contactName: string | null; phone: string | null; email: string | null; note: string | null; username: string; active: boolean; lastLoginAt: string | null }
export interface FwContractorInput { name: string; contactName?: string; phone?: string; email?: string; note?: string; username: string; password?: string }
export interface FwRecipient { userId: string; fullName: string | null; email: string | null }
export interface FwArrivalInput {
  visaNo?: string | null; visaType?: string | null; visaFrom?: string | null; visaTo: string; entryDate: string; entryGate?: string | null; permittedTo?: string | null; planExitDate?: string | null; fixDate: boolean
}

const form = (parts: Record<string, string | File | null | undefined>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(parts)) if (v !== null && v !== undefined) fd.append(k, v)
  return fd
}
const UPLOAD = { timeout: 120_000 }

export interface FwFlightInput { flightDate: string; flightNo?: string | null; flightTime?: string | null; flightGate?: string | null }
/** Một dòng đọc từ file Excel danh sách; ô trống hoặc không hiểu được là null. */
export interface FwListRow {
  row: number; fullName: string | null; dob: string | null; passportNo: string | null; passportExpiry: string | null; nationality: string | null; sex: string | null
  visaKind: FwVisaKind | null; planDate: string | null; planGate: string | null; planExitDate: string | null
}
export interface FwZaloPlace { id: number; dept: string; name: string; on: boolean }

const save = async (http: AxiosInstance, url: string, name: string) => {
  const res = await http.get<Blob>(url, { responseType: 'blob', timeout: 180_000 })
  const href = URL.createObjectURL(res.data)
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
  URL.revokeObjectURL(href)
}

export interface FwDeleted { id: number; fullName: string; passportNo: string; contractorName: string; stage: FwStage; deletedAt: string; deletedBy: string }

/** Các lời gọi dùng chung cho màn nhân sự và cổng nhà thầu, chỉ khác gốc đường dẫn (quyền kiểm ở máy chủ). */
function entries(http: AxiosInstance, base: string) {
  const at = (id: number) => `${base}/entries/${id}`
  return {
    base,
    list: () => http.get<FwList>(`${base}/entries`).then((r) => r.data),
    get: (id: number) => http.get<{ entry: FwEntry; logs: FwLog[] }>(at(id)).then((r) => r.data),
    readPassport: (file: File) => http.post<{ result: FwMrz | null }>(`${base}/read-passport`, form({ file }), UPLOAD).then((r) => r.data.result),
    /** AI đọc một tệp vừa chọn: gửi tệp lấy mã, rồi hỏi kết quả theo mã. */
    startRead: (kind: FwFileKind, file: File) => http.post<{ key: string }>(`${base}/read-doc/${kind}`, form({ file }), UPLOAD).then((r) => r.data.key),
    readResult: (key: string) => http.get<FwRead>(`${base}/read-doc/${key}`).then((r) => r.data),
    readFile: (fileId: number) => http.get<FwRead>(`${base}/files/${fileId}/read`).then((r) => r.data),
    create: (b: FwRequestInput, file: File) => http.post<{ id: number }>(`${base}/entries`, form({ data: JSON.stringify(b), file }), UPLOAD).then((r) => r.data),
    update: (id: number, b: FwRequestInput) => http.put(at(id), b),
    /** Vào lại khi visa nhiều lần còn hạn: lượt mới mang theo giấy tờ của lượt cũ. Trả mã lượt mới. */
    reenter: (id: number, b: { planDate: string; planGate: string; planExitDate: string | null; multiple: boolean }) => http.post<{ id: number }>(`${at(id)}/reenter`, b).then((r) => r.data.id),
    cancel: (id: number, note?: string) => http.post(`${at(id)}/cancel`, { note }),
    /** Xoá: ẩn khỏi mọi màn hình, chỉ quản trị khôi phục được. */
    remove: (id: number) => http.delete(at(id)),
    upload: (id: number, kind: FwFileKind, file: File) => http.post(`${at(id)}/files/${kind}`, form({ file }), UPLOAD),
    flight: (id: number, b: FwFlightInput) => http.post(`${at(id)}/flight`, b),
    /** Một chuyến cho cả đoàn, kèm một ảnh vé dùng chung. */
    flights: (ids: number[], b: FwFlightInput, file?: File | null) => http.post<{ updated: number }>(`${base}/flights`, form({ ids: JSON.stringify(ids), data: JSON.stringify(b), file }), UPLOAD).then((r) => r.data),
    readList: (file: File) => http.post<{ rows: FwListRow[] }>(`${base}/read-list`, form({ file }), UPLOAD).then((r) => r.data.rows),
    listTemplate: () => save(http, `${base}/list-template`, 'people-list.xlsx'),
    arrival: (id: number, b: FwArrivalInput) => http.post(`${at(id)}/arrival`, b),
    residence: (id: number, address: string, resTo: string, file?: File | null) => http.post(`${at(id)}/residence`, form({ address, resTo, file }), UPLOAD),
    extendResidence: (id: number, address: string, newTo: string, file?: File | null) => http.post(`${at(id)}/residence-extend`, form({ address, newTo, file }), UPLOAD),
    extend: (id: number, newTo: string, file?: File | null) => http.post(`${at(id)}/extend`, form({ newTo, file }), UPLOAD),
    checkout: (id: number, b: { exitDate: string; exitGate?: string | null }, file?: File | null) => http.post(`${at(id)}/checkout`, form({ data: JSON.stringify(b), file }), UPLOAD),
    fileUrl: (f: FwFile, download = false) => `/api${base === '' ? '/contractor' : base}/files/${f.id}${download ? '?download=true' : ''}`,
  }
}
export type FwApi = ReturnType<typeof entries>

const HR = '/admin/foreign-workers'

export const fwHr = {
  ...entries(api, HR),
  letters: (ids: number[], file: File) => api.post<{ updated: number }>(`${HR}/letters`, form({ ids: JSON.stringify(ids), file }), UPLOAD).then((r) => r.data),
  confirm: (id: number) => api.post(`${HR}/entries/${id}/confirm`),
  sendBack: (id: number, note: string) => api.post(`${HR}/entries/${id}/return`, { note }),
  confirmResidence: (id: number, ok: boolean) => api.post(`${HR}/entries/${id}/residence-confirm`, { ok }),
  deleted: () => api.get<FwDeleted[]>(`${HR}/deleted`).then((r) => r.data),
  restore: (id: number) => api.post(`${HR}/deleted/${id}/restore`),
  exportExcel: (ids: number[]) => save(api, `${HR}/export?ids=${ids.join(',')}`, 'foreign-workers.xlsx'),
  photos: (ids: number[]) => save(api, `${HR}/photos?ids=${ids.join(',')}`, 'foreign-workers-photos.zip'),
  contractors: () => api.get<FwContractor[]>(`${HR}/contractors`).then((r) => r.data),
  addContractor: (b: FwContractorInput) => api.post(`${HR}/contractors`, b),
  updateContractor: (id: number, b: FwContractorInput) => api.put(`${HR}/contractors/${id}`, b),
  setActive: (id: number, active: boolean) => api.put(`${HR}/contractors/${id}/active`, { active }),
  recipients: () => api.get<FwRecipient[]>(`${HR}/recipients`).then((r) => r.data),
  addRecipient: (userId: string) => api.post<FwRecipient>(`${HR}/recipients`, { userId }).then((r) => r.data),
  removeRecipient: (userId: string) => api.post(`${HR}/recipients/remove`, { userId }),
  zalo: () => api.get<{ configured: boolean; places: FwZaloPlace[] }>(`${HR}/zalo`).then((r) => r.data),
  setZalo: (id: number, active: boolean) => api.put(`${HR}/zalo/${id}`, { active }),
}

/** Cổng nhà thầu dùng cookie riêng, nên có kết nối riêng: hết phiên thì về ô đăng nhập của cổng, không chuyển sang trang đăng nhập nhân viên. */
const portal = axios.create({ baseURL: '/api/contractor', timeout: 30_000, withCredentials: true, headers: { 'X-Requested-With': 'cmsvn' } })
export interface FwMe { name: string; username: string; contactName: string | null }
export const fwPortal = {
  ...entries(portal, ''),
  me: () => portal.get<FwMe>('/me').then((r) => r.data),
  login: (username: string, password: string) => portal.post<FwMe>('/login', { username, password }).then((r) => r.data),
  logout: () => portal.post('/logout'),
  password: (current: string, next: string) => portal.post('/password', { current, next }),
}
