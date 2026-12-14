import { api } from './client'

export type RequestKind = 'finger' | 'overtime'

export interface Option { value: string; label: string }
export interface Approver { userId: string; name: string; email?: string | null; level: number }
export interface ShiftTimes { start: string[]; end: string[] }
export interface LastLine { scope: string; approvers: string[]; email?: string | null; name?: string | null }

export interface EmployeeBrief { employeeId: string; fullName: string; position: string | null; department: string; part: string | null }

export interface ApproverPick { name?: string; userId?: string }
export interface ApproversInput { one?: ApproverPick; two?: ApproverPick; three?: ApproverPick }

export interface FingerForm {
  employeeIds: string[]; date: string; shift: string; timeIn: string; timeOut: string
  reasonCode: string; reasonText?: string; approvers: ApproversInput
}
export interface OvertimeForm {
  employeeIds: string[]; date: string; shift: string; timeStart: string; timeEnd: string
  reasonText: string; approvers: ApproversInput
}
export type RequestForm = FingerForm | OvertimeForm

export interface CreateResult { created: number; skipped: { employeeId: string; reason: string; detail?: string | null }[]; warnings?: { employeeId: string; reason: string; detail?: string | null }[] }
export interface SubmitResult { groupId: string; submitted: number; skipped?: { employeeId: string; reason: string; detail?: string | null }[] | null }
/** Hạn tự gửi đơn (mốc mùng 2): untilDay = 0 là tắt; bypass = người này không bị chặn (quản trị / HR). */
export type WindowKind = 'finger' | 'overtime' | 'leave'
export type WindowMode = 'auto' | 'open' | 'locked'
/** Trạng thái khóa / mở tự gửi của một kỳ (MM/yyyy) cho một loại đơn; closed tính lúc máy chủ trả về. */
export interface SelfServiceWindow { period: string; kind: WindowKind; mode: WindowMode; deadline: string | null; closed: boolean; reopenAt?: string | null }
/** reopenDay: tự mở lại đăng ký kỳ trước từ 00:00 ngày reopenDay + 1 tháng sau (0 = không tự mở lại). */
export interface SelfServiceRule { untilDay: number; fromPeriod: string; bypass: boolean; lateTracking: boolean; windows?: SelfServiceWindow[]; reopenDay?: number }
/** Thông tin HR nhập khi gửi đơn bổ sung sau hạn tự gửi. */
export interface LateSubmit { lateFault?: 'company' | 'personal'; lateNote?: string; complaintId?: number }

export interface DraftRow {
  id: number; employeeId: string; fullName: string; department: string | null; date: string; dayName: string
  timeFrom: string; timeTo: string; hours: string; minutes: string; reason: string; shift: string
  approverOne: string; approverTwo: string; approverThree: string
}

export type StepStatus = 'none' | 'waiting' | 'approved' | 'rejected'
export interface ApprovalStep { name: string; status: StepStatus; rejectReason: string | null }
export interface SubmittedRow {
  id: number; employeeId: string; fullName: string; department: string | null; date: string; dayName: string
  timeFrom: string; timeTo: string; hours: string; reason: string; shift: string
  senderId: string; senderName: string; submittedAt: string | null
  one: ApprovalStep; two: ApprovalStep; three: ApprovalStep; overall: 'approved' | 'rejected' | 'waiting'
}

/** sent = do tôi gửi · mine = đơn của chính tôi · all = tất cả (chỉ quản trị) */
export type SubmittedScope = 'sent' | 'mine' | 'all'

const get = <T>(url: string, params?: object) => api.get<T>(`/requests/${url}`, { params }).then((r) => r.data)
const post = <T>(url: string, body: object) => api.post<T>(`/requests/${url}`, body).then((r) => r.data)
const put = (url: string, body: object) => api.put(`/requests/${url}`, body).then(() => undefined)

/** Nội dung đầy đủ của một đơn nháp (nạp vào form sửa). approverIds theo cấp; cấp không dùng = ''. */
export interface DraftForm {
  id: number; employeeId: string; fullName: string; date: string; dateTo: string | null; shift: string; timeFrom: string; timeTo: string
  reasonCode: string | null; reasonText: string | null; totalDays: string | null; personTakeJob: string | null; approverIds: string[]
}

export const lookups = {
  departments: () => get<string[]>('lookups/departments'),
  employees: (department: string) => get<Option[]>('lookups/employees', { department }),
  /** Tìm nhân viên mọi bộ phận theo mã/tên (người nhận bàn giao). */
  employeeSearch: (search: string) => get<Option[]>('lookups/employee-search', { search }),
  approvers: (department: string) => get<Approver[]>('lookups/approvers', { department }),
  /** Line duyệt đã dùng ở đơn gần nhất của chính mình theo loại đơn. */
  lastLine: (kind: string) => get<{ line: LastLine | null }>('lookups/last-line', { kind }).then((r) => r.line),
  employeeInfo: (ids: string[]) => get<EmployeeBrief[]>('lookups/employee-info', { ids: ids.join(',') }),
  employeeScope: (employeeId: string) => get<{ scope: string | null }>('lookups/employee-scope', { employeeId }).then((r) => r.scope),
  shifts: () => get<Option[]>('lookups/shifts'),
  times: (kind: RequestKind, shift: string) =>
    get<ShiftTimes>(kind === 'finger' ? 'lookups/finger-times' : 'lookups/overtime-times', { shift }),
  fingerReasons: () => get<Option[]>('lookups/finger-reasons'),
  selfService: () => get<SelfServiceRule>('lookups/self-service'),
}

export const requests = {
  drafts: (kind: RequestKind) => get<DraftRow[]>(`${kind}/drafts`),
  create: (kind: RequestKind, form: RequestForm) => post<CreateResult>(`${kind}/drafts`, form),
  draft: (kind: RequestKind, id: number) => get<DraftForm>(`${kind}/drafts/${id}`),
  updateDraft: (kind: RequestKind, id: number, form: RequestForm) => put(`${kind}/drafts/${id}`, form),
  remove: (kind: RequestKind, ids: number[]) => post<{ deleted: number }>(`${kind}/drafts/delete`, { ids }),
  submit: (kind: RequestKind, ids: number[], late?: LateSubmit) => post<SubmitResult>(`${kind}/submit`, { ids, ...late }),
  submitted: (kind: RequestKind, from: string, to: string, scope: SubmittedScope, sender?: string) =>
    get<SubmittedRow[]>(`${kind}/submitted`, { from, to, scope, sender: sender || undefined }),
  /** Người gửi hủy đơn đã gửi khi chưa ai duyệt hoặc đã bị từ chối (máy chủ kiểm tra lại). */
  cancel: (kind: RequestKind, ids: number[]) => post<{ cancelled: number; skipped: number }>(`cancel/${kind}`, { ids }),
}

/** Mã lỗi (title của ProblemDetails) từ lỗi axios. */
export function apiErrorCode(e: unknown): { code: string; detail: string } {
  const r = (e as { response?: { data?: { title?: string; detail?: string } } }).response?.data
  return { code: r?.title ?? '', detail: r?.detail ?? '' }
}

// ---------------- Nghỉ phép ----------------
export interface LeaveApproversInput { one?: ApproverPick; two?: ApproverPick; three?: ApproverPick; four?: ApproverPick }

export interface LeaveForm {
  employeeIds: string[]; from: string; to: string; totalDays: number; shift: string; timeIn: string; timeOut: string
  reasonCode: string; otherReason?: string; personTakeJob: string; approvers: LeaveApproversInput
}

export interface LeaveDraftRow {
  id: number; employeeId: string; fullName: string; department: string | null; from: string; to: string; totalDays: string
  timeIn: string; timeOut: string; shift: string; reason: string; personTakeJob: string
  approverOne: string; approverTwo: string; approverThree: string; approverFour: string
}

export interface LeaveSubmittedRow {
  id: number; employeeId: string; fullName: string; department: string | null; from: string; to: string; totalDays: string
  timeIn: string; timeOut: string; shift: string; reason: string; reasonType: string; personTakeJob: string
  senderId: string; senderName: string; submittedAt: string | null
  one: ApprovalStep; two: ApprovalStep; three: ApprovalStep; four: ApprovalStep; overall: 'approved' | 'rejected' | 'waiting'
}

export interface LeaveBalance {
  employeeId: string; fullName: string; department: string | null; year: number
  entitledHours: number; usedHours: number; remainingHours: number; monthlyUsed: number[]
}

export const leave = {
  balance: (employeeIds?: string[]) =>
    get<LeaveBalance[]>('leave/balance', { employeeIds: employeeIds && employeeIds.length ? employeeIds.join(',') : undefined }),
  reasons: () => get<Option[]>('lookups/leave-reasons'),
  days: (from: string, to: string) => get<{ days: number; offDays: string[] }>('leave/days', { from, to }),
  drafts: () => get<LeaveDraftRow[]>('leave/drafts'),
  create: (form: LeaveForm) => post<CreateResult>('leave/drafts', form),
  draft: (id: number) => get<DraftForm>(`leave/drafts/${id}`),
  updateDraft: (id: number, form: LeaveForm) => put(`leave/drafts/${id}`, form),
  remove: (ids: number[]) => post<{ deleted: number }>('leave/drafts/delete', { ids }),
  submit: (ids: number[], late?: LateSubmit) => post<SubmitResult>('leave/submit', { ids, ...late }),
  submitted: (from: string, to: string, scope: SubmittedScope, sender?: string) =>
    get<LeaveSubmittedRow[]>('leave/submitted', { from, to, scope, sender: sender || undefined }),
  cancel: (ids: number[]) => post<{ cancelled: number; skipped: number }>('cancel/leave', { ids }),
}

/** Gợi ý đơn soạn sẵn cho Staff trở lên (chỉ đọc; người dùng tự mở đơn, chỉnh và gửi). */
export type SuggestReason = 'missing_in' | 'missing_out' | 'missing_both' | 'absent' | 'ot_weekday' | 'ot_rest_day'
export interface RequestSuggestion { kind: WindowKind; date: string; from: string | null; to: string | null; reason: SuggestReason; shift: string | null }
export interface RequestSuggestResult { eligible: boolean; items: RequestSuggestion[]; locked: number }
export const requestSuggestions = () => api.get<RequestSuggestResult>('/requests/suggestions').then((r) => r.data)
