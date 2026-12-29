import axios from 'axios'
import dayjs from 'dayjs'
import type { TFunction } from 'i18next'
import { MARCH_OTHER_PREFIX, type MarchQuestion } from '../../api/march'

export const DAY = 'DD/MM/YYYY'

/** Câu báo lỗi theo mã máy chủ trả về. */
export function marchError(t: TFunction, e: unknown) {
  const d = axios.isAxiosError(e) ? e.response?.data : undefined
  return t(`mc.err.${d?.detail ?? d?.title}`, { defaultValue: t('mc.err.generic') })
}

export const isNotReady = (e: unknown) => axios.isAxiosError(e) && e.response?.status === 503

export const dateRange = (from: string, to: string) => {
  const a = dayjs(from), b = dayjs(to)
  return a.isSame(b, 'day') ? a.format(DAY) : `${a.format(DAY)} – ${b.format(DAY)}`
}

/** Đáp án để hiển thị ("Mục khác" bỏ tiền tố kỹ thuật). */
export const answerText = (t: TFunction, v: string | undefined) => v?.startsWith(MARCH_OTHER_PREFIX) ? `${t('mc.form.other')}: ${v.slice(MARCH_OTHER_PREFIX.length)}` : v ?? ''

/** Gom câu hỏi liền nhau cùng phần: mỗi phần là một bước của form. */
export function sectionsOf(qs: MarchQuestion[]) {
  const out: { title: string; items: MarchQuestion[] }[] = []
  for (const q of qs) {
    const title = q.section ?? ''
    const last = out[out.length - 1]
    if (last?.title === title) last.items.push(q)
    else out.push({ title, items: [q] })
  }
  return out
}
