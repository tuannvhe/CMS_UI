import { useTranslation } from 'react-i18next'
import axios from 'axios'

/** Đổi mã lỗi backend của trung tâm việc bộ phận (detail hoặc title) thành câu hiển thị. */
export function useErrText() {
  const { t } = useTranslation()
  return (e: unknown) => {
    const d = axios.isAxiosError(e) ? e.response?.data : undefined
    return t(`dt.err.${d?.detail ?? d?.title}`, { defaultValue: t('dt.err.generic') })
  }
}
