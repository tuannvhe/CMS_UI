import { api } from './client'

export interface CultureQueryItem {
  id: number; employeeId: string; name: string | null; department: string | null; year: number; question: string
  createdAt: string; answered: boolean; answer: string | null; answeredBy: string | null; answeredAt: string | null
}
export interface CultureQueryPage { total: number; pending: number; rows: CultureQueryItem[] }
export type CultureQueryStatus = '' | 'open' | 'answered'

export const getMyCultureQueries = () => api.get<CultureQueryItem[]>('/culture/queries').then((r) => r.data)
export const submitCultureQuery = (question: string) => api.post<{ id: number }>('/culture/queries', { question }).then((r) => r.data)

export const getCultureQueries = (status: CultureQueryStatus, search: string, page: number, pageSize: number) =>
  api.get<CultureQueryPage>('/admin/culture-answer', { params: { status: status || undefined, search: search || undefined, page, pageSize } }).then((r) => r.data)
export const answerCultureQuery = (id: number, answer: string) => api.post(`/admin/culture-answer/${id}`, { answer }).then((r) => r.data)

/** Mã lỗi (title của ProblemDetails). */
export const cultureQueryErrorCode = (e: unknown): string => {
  const err = e as { response?: { status?: number; data?: { title?: string } } }
  return err.response?.data?.title ?? (err.response?.status === 403 ? 'forbidden' : '')
}
