import { api } from './client'
import type { HySupportExtra, HySupportExtraResult } from './hySupport'

export interface HySupportRequestMe { isAdmin: boolean; waitingForMe: number }

const base = '/hy-support/requests'

export const hySupportRequests = {
  me: () => api.get<HySupportRequestMe>(`${base}/me`).then((r) => r.data),
  list: (month: string) => api.get<HySupportExtra[]>(base, { params: { month } }).then((r) => r.data),
  register: (codes: string, from: string, to: string, reason: string, approvers: (string | undefined)[], dates?: string[], offDayReason?: string) =>
    api.post<HySupportExtraResult>(base, { codes, from, to, reason, approvers: approvers.map((a) => a ?? ''), dates, offDayReason }).then((r) => r.data),
  drafts: () => api.get<HySupportExtra[]>(`${base}/drafts`).then((r) => r.data),
  submit: (ids: number[]) => api.post<{ sent: number }>(`${base}/submit`, { ids }).then((r) => r.data),
  deleteDrafts: (ids: number[]) => api.post<{ deleted: number }>(`${base}/drafts/delete`, { ids }).then((r) => r.data),
  approve: (ids: number[]) => api.post<{ changed: number }>(`${base}/approve`, { ids }).then((r) => r.data),
  reject: (ids: number[], reason: string) => api.post<{ changed: number }>(`${base}/reject`, { ids, reason }).then((r) => r.data),
  editDraft: (id: number, date: string, reason: string, approvers: (string | undefined)[]) => api.put(`${base}/${id}`, { date, reason, approvers: approvers.map((a) => a ?? '') }),
  recall: (id: number) => api.post(`${base}/${id}/recall`),
  cancel: (id: number) => api.delete(`${base}/${id}`),
}
