import { api } from './client'

/**
 * Đồng bộ đơn tăng ca / nghỉ / quên vân tay CMS → ERP (api/admin/erp-request-sync). Chỉ quản trị.
 * Lỗi là ProblemDetails, mã ở `title` (đọc bằng adminError trong api/userAdmin.ts).
 */
export type SyncKind = 'overtime' | 'leave' | 'finger'

export interface ErpSyncStatus {
  configured: boolean; enabled: boolean; kinds: string[]; allowCommit: boolean; confirmEnabled: boolean; expectedDatabase: string | null
  switchBy: string | null; switchAt: string | null; fromDate: string; intervalMinutes: number; running: boolean; lastAt: string | null; lastError: string | null; last: ErpSyncRun | null
}
export interface ErpSyncRun { ran: boolean; committed: boolean; database: string | null; checked: number; done: number; unchanged: number; failed: number; skipped: number; notes: string[] }

export interface ErpSyncItem {
  kind: SyncKind; cmsId: number; employeeId: string | null; formDate: string | null; toDate: string | null; timeFrom: string | null; timeTo: string | null
  hours: number | null; reasonCode: string | null; shift: string | null; reason: string | null; approverId: string | null
  /** waiting | approved | rejected | deleted */ cmsState: string
  /** none | registered | confirmed */ erpState: string
  /** pending | ok | failed | need_manual | skipped */ status: string
  erpAppSeq: number | null; erpEmpSeq: number | null; attempts: number; lastError: string | null; lastSyncAt: string | null
}
export interface ErpSyncLog { id: number; kind: SyncKind; cmsId: number; action: string; committed: boolean; ok: boolean; database: string | null; erpAppSeq: number | null; detail: string | null; by: string | null; at: string
  /** Thông tin đơn hiện tại trên CMS (null nếu đơn đã xoá) */
  employeeId: string | null; formDate: string | null; toDate: string | null; timeFrom: string | null; timeTo: string | null; hours: number | null
  reasonCode: string | null; shift: string | null; approverId: string | null; cmsState: string }

const base = '/admin/erp-request-sync'

export const erpRequestSync = {
  status: () => api.get<ErpSyncStatus>(`${base}/status`).then((r) => r.data),
  items: (kind: SyncKind, from: string, to: string, status?: string) =>
    api.get<ErpSyncItem[]>(`${base}/items`, { params: { kind, from, to, status: status || undefined }, timeout: 120000 }).then((r) => r.data),
  logs: (kind?: SyncKind, id?: number, take = 100) => api.get<ErpSyncLog[]>(`${base}/logs`, { params: { kind, id, take } }).then((r) => r.data),
  /** Bật / tắt job chạy định kỳ (thắng ErpRequestSync:Enabled). Job chỉ ghi thật khi AllowCommit = true. */
  setJob: (enabled: boolean) => api.post<{ enabled: boolean }>(`${base}/switch`, { enabled }).then((r) => r.data),
  /** Hoàn tác: bỏ xác nhận (nếu có) và xoá khỏi ERP các đơn CMS đã ghi. commit = false: chạy thử rồi rollback. Chạy nền. */
  undo: (kind: SyncKind, commit: boolean, ids: number[]) => api.post<{ started: boolean }>(`${base}/undo`, { kind, commit, ids }, { timeout: 30000 }).then((r) => r.data),
  /** Bắt đầu chạy nền (trả về ngay). commit = false: gọi proc ERP thật rồi ROLLBACK. ids chỉ dùng khi chọn đúng một loại. Kết quả xem ở status. */
  run: (kind: SyncKind, commit: boolean, ids?: number[]) =>
    api.post<{ started: boolean }>(`${base}/run`, { commit, kinds: [kind], ids: ids && ids.length > 0 ? ids : undefined }, { timeout: 30000 }).then((r) => r.data),
}
