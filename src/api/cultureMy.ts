import { api } from './client'

export interface CultureMyColumn { name: string; type: string }
export interface CultureMine { columns: CultureMyColumn[]; rows: (string | number | null)[][]; year: number; years: number[] }

/** Điểm văn hóa của chính người đăng nhập (mã NV lấy từ token ở máy chủ). year bỏ trống = năm hiện tại, không có thì năm mới nhất. */
export const getMyCulture = (year?: number) =>
  api.get<CultureMine>('/culture/me', { params: { year } }).then((r) => r.data)

export const cultureMyErrorCode = (e: unknown): string => {
  const err = e as { response?: { status?: number; data?: { title?: string } } }
  return err.response?.data?.title ?? (err.response?.status === 403 ? 'forbidden' : '')
}
