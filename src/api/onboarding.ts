import { api } from './client'

// ---- Kiểu dữ liệu (khớp OnboardingModels.cs / OnboardingSignService.cs / OnboardingFormService.cs, camelCase) ----

/** Trạng thái dòng danh sách: unsigned | signed | cancelled | missing | wronginfo | changed */
export type OnbStatus = 'unsigned' | 'signed' | 'cancelled' | 'missing' | 'wronginfo' | 'changed'
export type OnbPurpose = 'sign' | 'reconfirm' | 'consent' | 'receive'
export type OnbEmpType = 'staff' | 'worker'

export interface OnbRow {
  employeeId: string; fullName: string; department: string | null; factory: string | null; startDate: string | null; last4: string; left: boolean
  status: OnbStatus; missing: string[]; signedAt: string | null; signatureId: number | null; signatureStatus: string | null; printCount: number
  empType: OnbEmpType; pendingReconfirm: boolean; pendingReconsent: boolean; pendingReceive: boolean; busy: boolean; wrongInfoNote: string | null
  photoUrl?: string | null
  /** Tiến độ giao đồ: đã giao / tổng mục đã lưu (total = 0: chưa lưu mục nào) */
  checklistDelivered?: number; checklistTotal?: number
}
export interface OnbPage { total: number; rows: OnbRow[] }
export interface OnbListFilter { from?: string; to?: string; factory?: string; department?: string; q?: string; status?: string; page: number; pageSize: number }

export interface OnbPersonView { row: OnbRow; available: OnbPurpose[]; blockedReason: string | null }
export interface OnbOpened { sessionId: string; token: string; purpose: OnbPurpose; employeeId: string; expiresAt: string; startedAt: string; maxMinutes: number }
export interface OnbManual { mst: string | null; ngheNghiep: string | null; trinhDo: string | null; noiSinh: string | null }
export interface OnbInfoView {
  employeeId: string; fullName: string; department: string | null; position: string | null; factory: string | null; dob: string | null; startDate: string | null
  gender: string | null; idMasked: string; issueDate: string | null; issuePlace: string | null; address: string | null; birthPlace: string | null
  needBirthPlace: boolean; defaultMstMasked: string; empType: OnbEmpType; selfConfirmed: boolean
}
export interface OnbFormRef { formCode: string; name: string; templateId: number; version: number; fileKind: string; sha256: string; viewed: boolean; consented: boolean
  /** Form tự nguyện (được bỏ) và các ô nhập tay form cần: Mst | NgheNghiep | TrinhDo | NoiSinh */
  optional?: boolean; needs?: string[] | null }
/** Mẫu màn hình đã hiển thị cho nhân viên: máy chủ so với mẫu áp dụng lúc ký (lệch thì báo templates_changed). */
export interface OnbViewedForm { templateId: number; sha256: string }
export interface OnbChecklistItem { employeeId: string; sheet: string; itemKey: string; itemLabel: string; deliveredAt: string | null; deliveredBy: string | null; note: string | null; receivedAt: string | null }
export interface OnbSessionView {
  sessionId: string; employeeId: string; purpose: OnbPurpose; expiresAt: string; selfConfirmed: boolean; viewedForms: string[]; person: OnbInfoView
  forms: OnbFormRef[]; pendingItems: OnbChecklistItem[]
  /** Xác nhận lại: các ô nhập tay cần theo những form đã ký */
  reconfirmNeeds?: string[] | null
}
export interface OnbSigned { signatureId: number; duplicate: boolean; signedAt: string }

export interface OnbFormDef { code: string; name: string; kind: string }
export interface OnbTemplateMeta {
  id: number; formCode: string; version: number; name: string; fileKind: string; fileName: string; sha256: string; appliesTo: 'all' | 'staff' | 'worker'; isActive: boolean
  mapJson: string | null; note: string | null; uploadedBy: string; uploadedAt: string; activatedBy: string | null; activatedAt: string | null; bytes: number
}
export interface OnbConfig {
  forms: OnbFormDef[]; pdfAvailable: boolean; listDays: number; maxZipPeople: number; maxPdfPeople: number; workerPositions: string[]
  quickJobs: string[]; quickDegrees: string[]; statuses: string[]
}
export interface OnbConfigResponse { config: OnbConfig; templates: OnbTemplateMeta[]; isAdmin: boolean }

export interface OnbConsent { id: number; signatureId: number; employeeId: string; formCode: string; templateId: number; templateVersion: number; templateSha256: string; source: string; viewedAt: string | null; consentedAt: string }
export interface OnbSignatureMeta {
  id: number; employeeId: string; sessionId: string; witnessUserId: string; verifiedIdentity: boolean; selfConfirmed: boolean; signedAt: string; ip: string | null
  status: string; cancelledBy: string | null; cancelledAt: string | null; cancelReason: string | null; replacedAt: string | null; sigStrokes: number | null; signatureSha256: string
}
export interface OnbPrintLog {
  printCode: string; batchId: string; employeeId: string; signatureId: number | null; snapshotId: number | null; formCode: string; templateId: number; templateVersion: number
  withSignature: boolean; noSignReason: string | null; fileKind: string; fileSha256: string; fileBytes: number; action: string; printedBy: string; printedAt: string; ip: string | null; savedKey: string | null
}
export interface OnbChecklistView { sheet: string; itemKey: string; label: string; delivered: boolean; deliveredAt: string | null; deliveredBy: string | null; note: string | null; received: boolean; receivedAt: string | null }
export interface OnbPersonState {
  employeeId: string; empType: string | null; wrongInfoAt: string | null; wrongInfoNote: string | null; reconfirmRequestedAt: string | null; reconsentRequestedAt: string | null
  resignAllowedAt: string | null; resignReason: string | null
}
export interface OnbDetail {
  row: OnbRow; values: Record<string, string>; snapshotVersion: number | null; witnessUserId: string | null; verifiedIdentity: boolean; selfConfirmed: boolean
  consents: OnbConsent[]; signatures: OnbSignatureMeta[]; printLog: OnbPrintLog[]; checklist: OnbChecklistView[]; empType: OnbEmpType; state: OnbPersonState | null
}
export interface OnbChecklistSet { sheet: string; itemKey: string; itemLabel: string; delivered: boolean; note: string | null }
export interface OnbGenItem { employeeId: string; forms?: string[]; templates?: Record<string, number>; overrides?: Record<string, string> }
export interface OnbGenRequest { items: OnbGenItem[]; format?: 'docx' | 'pdf'; action?: 'download' | 'print' | 'preview'; useLatest?: boolean }
export interface OnbPlanRow { employeeId: string; fullName: string; formCode: string; templateId: number | null; version: number | null; withSignature: boolean; noSignReason: string | null }
export interface OnbVerifyResult { log: OnbPrintLog; match: boolean | null }
export interface OnbWitnessRow { day: string; witnessUserId: string; signatures: number; reconfirms: number }
export interface OnbPlaceholders { tags: string[]; signatureTag: string; forms: { code: string; name: string; kind: string }[] }
export interface OnbTemplateUploaded { id: number; version: number; report: { ok: boolean; errors: string[]; warnings: string[]; tags: string[] } }
export interface OnbGenerated { codes: string[]; warning: string | null; fileName: string; /** Chỉ có với PDF: để mở lại trong tab mới và in */ fileUrl: string | null; /** PDF để xem trước và in ngay trên web */ pdfBlob?: Blob | null }

// ---- Lỗi ----

/** Lỗi ProblemDetails: title = mã lỗi, detail = chi tiết (vd danh sách trường thiếu). Đọc được cả khi phản hồi là blob. */
export async function onbError(e: unknown): Promise<{ code: string; detail: string; status: number }> {
  const r = (e as { response?: { data?: unknown; status?: number } }).response
  let d = r?.data
  if (typeof Blob !== 'undefined' && d instanceof Blob) {
    try { d = JSON.parse(await d.text()) } catch { d = undefined }
  }
  const p = d as { title?: string; detail?: string } | undefined
  return { code: p?.title ?? '', detail: p?.detail ?? '', status: r?.status ?? 0 }
}

function saveBlob(res: { data: Blob; headers: Record<string, unknown> }, fallback: string): string {
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(String(res.headers['content-disposition'] ?? ''))
  const url = URL.createObjectURL(res.data)
  const a = document.createElement('a')
  const name = m ? decodeURIComponent(m[1]) : fallback
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 600000)
  return name
}

const SESSION_HEADER = 'X-Onb-Session'
/** Token phiên chỉ nằm trong bộ nhớ (state của màn ký); truyền vào từng lời gọi, không lưu ở đâu khác. */
const hs = (session: string) => ({ headers: { [SESSION_HEADER]: session, 'Cache-Control': 'no-store' } })

const sign = '/admin/onboarding-sign'
const forms = '/admin/onboarding-forms'
const adm = '/admin/onboarding-admin'

function listParams(f: OnbListFilter) {
  return { from: f.from, to: f.to, factory: f.factory || undefined, department: f.department || undefined, q: f.q || undefined, status: f.status || undefined, page: f.page, pageSize: f.pageSize }
}

/** Màn ký trên tablet (khoá trang onboardingSign). */
export const onbSign = {
  pending: (f: OnbListFilter) => api.get<OnbPage>(`${sign}/pending`, { params: listParams(f) }).then((r) => r.data),
  person: (id: string) => api.get<OnbPersonView>(`${sign}/people/${encodeURIComponent(id)}`).then((r) => r.data),
  open: (employeeId: string, purpose: OnbPurpose, deviceId: string) =>
    api.post<OnbOpened>(`${sign}/sessions`, { employeeId, purpose, verifiedIdentity: true, deviceId }).then((r) => r.data),
  closeByEmployee: (id: string) => api.delete<{ closed: boolean }>(`${sign}/sessions/by-employee/${encodeURIComponent(id)}`).then((r) => r.data),
  session: (sessionId: string, session: string) => api.get<OnbSessionView>(`${sign}/sessions/${sessionId}`, hs(session)).then((r) => r.data),
  confirmInfo: (session: string) => api.post<OnbInfoView>(`${sign}/confirm-info`, {}, hs(session)).then((r) => r.data),
  wrongInfo: (session: string, note: string | null) => api.post<{ ok: boolean }>(`${sign}/wrong-info`, { note }, hs(session)).then((r) => r.data),
  preview: (session: string, code: string, manual: OnbManual | null) =>
    api.post<{ html: string }>(`${sign}/forms/${encodeURIComponent(code)}/preview`, { manual }, hs(session)).then((r) => r.data.html),
  sign: (session: string, body: { signaturePng: string; strokes: number; agreedAll: boolean; manual: OnbManual | null; viewed: OnbViewedForm[]; formCodes?: string[] }) =>
    api.post<OnbSigned>(`${sign}/sign`, body, { ...hs(session), timeout: 60000 }).then((r) => r.data),
  reconfirm: (session: string, manual: OnbManual | null) => api.post<{ version: number }>(`${sign}/reconfirm`, { manual }, hs(session)).then((r) => r.data),
  consent: (session: string, agreedAll: boolean) => api.post<{ added: number }>(`${sign}/consent`, { agreedAll }, hs(session)).then((r) => r.data),
  receive: (session: string, items: string[]) => api.post<{ received: number }>(`${sign}/receive`, { items }, hs(session)).then((r) => r.data),
  exit: (session: string, password: string) => api.post<{ ok: boolean }>(`${sign}/exit`, { password }, hs(session)).then((r) => r.data),
}

/** Màn HR (khoá trang onboardingForms). */
export const onbForms = {
  config: () => api.get<OnbConfigResponse>(`${forms}/config`).then((r) => r.data),
  people: (f: OnbListFilter) => api.get<OnbPage>(`${forms}/people`, { params: listParams(f) }).then((r) => r.data),
  person: (id: string) => api.get<{ detail: OnbDetail }>(`${forms}/people/${encodeURIComponent(id)}`).then((r) => r.data.detail),
  /** Ảnh thu nhỏ có hình mờ "CHỈ XEM" (blob URL; người gọi tự revoke) */
  signaturePreview: (id: string) => api.get<Blob>(`${forms}/people/${encodeURIComponent(id)}/signature-preview`, { responseType: 'blob' }).then((r) => URL.createObjectURL(r.data)),
  setEmpType: (id: string, type: OnbEmpType) => api.put<{ ok: boolean }>(`${forms}/people/${encodeURIComponent(id)}/emp-type`, { type }).then((r) => r.data),
  setChecklist: (id: string, items: OnbChecklistSet[]) => api.put<{ ok: boolean }>(`${forms}/people/${encodeURIComponent(id)}/checklist`, { items }).then((r) => r.data),
  request: (id: string, kind: 'request-reconfirm' | 'request-reconsent' | 'reopen') => api.post<{ ok: boolean }>(`${forms}/people/${encodeURIComponent(id)}/${kind}`, {}).then((r) => r.data),
  /** Giá trị điền form của từng người để HR sửa tay trước khi in */
  values: (ids: string[]) => api.post<{ rows: { employeeId: string; fullName: string; values: Record<string, string> }[] }>(`${forms}/generate/values`, { ids }).then((r) => r.data.rows),
  plan: (body: OnbGenRequest) => api.post<{ plan: OnbPlanRow[] }>(`${forms}/generate/plan`, body).then((r) => r.data.plan),
  /** Sinh và tải file (docx / xlsx / zip / pdf); trả mã bản in + cảnh báo từ header */
  generate: async (body: OnbGenRequest): Promise<OnbGenerated> => {
    const res = await api.post<Blob>(`${forms}/generate`, body, { responseType: 'blob', timeout: 300000 })
    // PDF: không tải về, chỉ giữ blob URL để xem và in ngay trên web; các định dạng khác vẫn tải file
    const isPdf = body.format === 'pdf'
    const fileName = isPdf ? 'onboarding.pdf' : saveBlob(res, 'onboarding.zip')
    const fileUrl = isPdf ? URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' })) : null
    const codes = String(res.headers['x-onb-print-codes'] ?? '').split(',').map((s) => s.trim()).filter(Boolean)
    const warning = res.headers['x-onb-warning'] ? String(res.headers['x-onb-warning']) : null
    return { codes, warning, fileName, fileUrl, pdfBlob: isPdf ? new Blob([res.data], { type: 'application/pdf' }) : null }
  },
  verify: (code: string, file: File | null) => {
    const fd = new FormData()
    fd.append('code', code)
    if (file) fd.append('file', file)
    return api.post<OnbVerifyResult>(`${forms}/print-log/verify`, fd, { timeout: 120000 }).then((r) => r.data)
  },
  exportXlsx: async (f: Omit<OnbListFilter, 'page' | 'pageSize'>) => {
    const params = { from: f.from, to: f.to, factory: f.factory || undefined, department: f.department || undefined, q: f.q || undefined, status: f.status || undefined }
    saveBlob(await api.get<Blob>(`${forms}/export`, { params, responseType: 'blob', timeout: 180000 }), 'onboarding.xlsx')
  },
  witness: (from?: string, to?: string) => api.get<{ rows: OnbWitnessRow[] }>(`${forms}/report/witness`, { params: { from, to } }).then((r) => r.data.rows),
}

/** Việc chỉ vai trò Admin: mẫu form, huỷ chữ ký, cho ký lại. */
export const onbAdmin = {
  templates: () => api.get<{ rows: OnbTemplateMeta[] }>(`${adm}/templates`).then((r) => r.data.rows),
  placeholders: () => api.get<OnbPlaceholders>(`${adm}/templates/placeholders`).then((r) => r.data),
  upload: (v: { formCode: string; name: string; appliesTo: string; note: string; file: File }) => {
    const fd = new FormData()
    fd.append('formCode', v.formCode); fd.append('name', v.name); fd.append('appliesTo', v.appliesTo); fd.append('note', v.note); fd.append('file', v.file)
    return api.post<OnbTemplateUploaded>(`${adm}/templates`, fd, { timeout: 120000 }).then((r) => r.data)
  },
  setActive: (id: number, active: boolean) => api.post<{ ok: boolean }>(`${adm}/templates/${id}/active`, { active }).then((r) => r.data),
  download: async (id: number) => saveBlob(await api.get<Blob>(`${adm}/templates/${id}/download`, { responseType: 'blob' }), 'template'),
  preview: (id: string | number) => api.get<{ html: string }>(`${adm}/templates/${id}/preview`).then((r) => r.data.html),
  cancelSignature: (employeeId: string, reason: string) => api.post<{ ok: boolean }>(`${adm}/signature/cancel`, { employeeId, reason }).then((r) => r.data),
  allowResign: (employeeId: string, reason: string) => api.post<{ ok: boolean }>(`${adm}/signature/allow-resign`, { employeeId, reason }).then((r) => r.data),
}
