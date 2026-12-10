import { api } from './client'
import type { HySupportExtra, HySupportExtraResult } from './hySupport'

export interface HySupportRequestMe { isAdmin: boolean; waitingForMe: number }

const base = '/hy-support/requests'

export const hySupportRequests = {
  me: () => api.get<HySupportRequestMe>(`${base}/me`).then((r) => r.data),
  list: (month: string) => api.get<HySupportExtra[]>(base, { params: { month } }).then((r) => r.data),
  register: (codes: string, from: string, to: string, reason: string, approvers: (string | undefined)[]) =>
    api.post<HySupportExtraResult>(base, { codes, from, to, reason, approvers: approvers.map((a) => a ?? '') }).then((r) => r.data),
  approve: (ids: number[]) => api.post<{ changed: number }>(`${base}/approve`, { ids }).then((r) => r.data),
  reject: (ids: number[], reason: string) => api.post<{ changed: number }>(`${base}/reject`, { ids, reason }).then((r) => r.data),
  cancel: (id: number) => api.delete(`${base}/${id}`),
}
