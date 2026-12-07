import type { TFunction } from 'i18next'
import i18n from '../../i18n'
import { onbError } from '../../api/onboarding'

/** Mã lỗi ProblemDetails (title) → chữ theo ngôn ngữ; mã lạ thì hiện câu chung. missing_data / invalid_input kèm tên trường. */
export function onbMessage(t: TFunction, code: string, detail?: string): string {
  const key = `onb.err.${code}`
  const base = code && i18n.exists(key) ? t(key) : t('onb.err.unknown')
  if ((code === 'missing_data' || code === 'invalid_input') && detail) {
    const names = detail.split(',').map((s) => s.trim()).filter(Boolean).map((f) => t(`onb.field.${f}`, { defaultValue: f })).join(', ')
    return `${base}: ${names}`
  }
  if (code === 'template_invalid' && detail) return `${base}\n${detail}`
  return base
}

/** Từ lỗi axios (kể cả phản hồi blob) ra câu hiển thị. */
export async function onbErrorText(t: TFunction, e: unknown): Promise<{ code: string; text: string }> {
  const { code, detail, status } = await onbError(e)
  if (!code && status === 0) return { code: 'network', text: t('onb.err.network') }
  return { code, text: onbMessage(t, code, detail) }
}

/** Mã lỗi coi như phiên đã mất, phải quay về danh sách. */
export const SESSION_LOST = new Set(['session_expired', 'session_closed', 'session_invalid'])

export const STATUS_COLOR: Record<string, string> = {
  unsigned: 'default', signed: 'green', cancelled: 'red', missing: 'orange', wronginfo: 'volcano', changed: 'gold',
}
export const STATUS_LIST = ['unsigned', 'signed', 'cancelled', 'missing', 'wronginfo', 'changed'] as const

export const MST_RE = /^(\d{12}|\d{10}|\d{10}-\d{3})$/

/** Chuẩn hoá khoảng trắng như máy chủ (cắt hai đầu, gộp khoảng trắng liên tiếp, bỏ ký tự điều khiển). */
// eslint-disable-next-line no-control-regex
export const cleanText = (s: string) => s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()

export const SIGN_FORM_QUESTION_TAX = 'tax_08ck'

let deviceId = ''
/** Mã thiết bị chỉ sống trong bộ nhớ của tab (không lưu trình duyệt). */
export function deviceKey(): string {
  if (!deviceId) deviceId = (globalThis.crypto?.randomUUID?.() ?? `d${Date.now()}${Math.random().toString(36).slice(2)}`).slice(0, 64)
  return deviceId
}
