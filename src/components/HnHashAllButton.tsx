import { useState } from 'react'
import { Alert, Button, Progress } from 'antd'
import { AppModal } from './AppModal'
import { SafetyCertificateOutlined } from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { hnErrorKey, hnPasswordHashApi } from '../api/hn'

/**
 * Nút "Hash toàn bộ" mật khẩu cơ sở HN. Máy chủ chỉ trả trạng thái cho tài khoản admin của HN (người khác nhận 403),
 * nên người không phải admin không thấy nút. Băm từng lô 100 tài khoản, gọi lặp tới khi hết; chạy lại được.
 */
export function HnHashAllButton() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const status = useQuery({ queryKey: ['hn', 'admin', 'password-hash-status'], queryFn: () => hnPasswordHashApi.status(), retry: false, staleTime: 30_000 })
  const [open, setOpen] = useState(false)
  const [running, setRunning] = useState(false)
  const [total, setTotal] = useState(0)
  const [left, setLeft] = useState(0)
  const [error, setError] = useState('')
  if (!status.data) return null   // không phải admin (403) hoặc chưa tải xong: không hiện nút
  const s = status.data

  const run = async () => {
    setRunning(true); setError(''); setTotal(s.plain); setLeft(s.plain)
    try {
      for (;;) {
        const r = await hnPasswordHashApi.batch()
        setLeft(r.remaining)
        if (r.remaining <= 0) break
        if (r.done + r.skipped === 0) { setError(t('hn.emp.hashStuck')); break }   // không tiến triển: dừng, tránh lặp vô hạn
      }
    } catch (e) { setError(t(hnErrorKey(e))) }
    setRunning(false)
    void qc.invalidateQueries({ queryKey: ['hn', 'admin', 'password-hash-status'] })
  }

  return (
    <>
      <Button icon={<SafetyCertificateOutlined />} onClick={() => setOpen(true)}>{t('hn.emp.hashAll')}</Button>
      <AppModal open={open} onClose={() => !running && setOpen(false)} size="md" icon={<SafetyCertificateOutlined />} danger title={t('hn.emp.hashAll')}
        okText={t('hn.emp.hashGo', { n: s.plain })} cancelText={t('hn.common.cancel')} okLoading={running} okDisabled={s.plain === 0 || s.writeMode === 'off'} onOk={() => void run()}>
        <p>{t('hn.emp.hashStat', { hashed: s.hashed, plain: s.plain })}</p>
        <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={t('hn.emp.hashWarn')} />
        {s.writeMode === 'off' && <Alert type="info" showIcon style={{ marginBottom: 12 }} title={t('hn.emp.modeOff')} />}
        {s.writeMode === 'test' && <Alert type="info" showIcon style={{ marginBottom: 12 }} title={t('hn.emp.hashTest')} />}
        {(running || (total > 0 && left < total)) && <Progress percent={total ? Math.round(((total - left) / total) * 100) : 100} status={error ? 'exception' : left === 0 ? 'success' : 'active'} />}
        {error && <Alert type="error" showIcon title={error} />}
      </AppModal>
    </>
  )
}
