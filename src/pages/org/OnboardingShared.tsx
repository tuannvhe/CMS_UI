import { useEffect, useState } from 'react'
import { Alert, Space, Tag } from 'antd'
import { useTranslation } from 'react-i18next'
import type { OnbRow } from '../../api/onboarding'
import { AppModal } from '../../components/AppModal'
import { STATUS_COLOR } from './onboardingUtil'

/** Thẻ trạng thái + các việc đang chờ của một dòng danh sách. */
export function OnbStatusTags({ row, size = 'default' }: { row: OnbRow; size?: 'default' | 'large' }) {
  const { t } = useTranslation()
  const style = size === 'large' ? { fontSize: 15, padding: '3px 10px', margin: 0 } : { margin: 0 }
  return (
    <Space size={4} wrap>
      <Tag color={STATUS_COLOR[row.status] ?? 'default'} style={style}>{t(`onb.status.${row.status}`)}</Tag>
      {row.left && <Tag color="default" style={style}>{t('onb.left')}</Tag>}
      {row.busy && <Tag color="processing" style={style}>{t('onb.busy')}</Tag>}
      {row.pendingReconfirm && <Tag color="blue" style={style}>{t('onb.pending.reconfirm')}</Tag>}
      {row.pendingReconsent && <Tag color="blue" style={style}>{t('onb.pending.reconsent')}</Tag>}
      {row.pendingReceive && <Tag color="blue" style={style}>{t('onb.pending.receive')}</Tag>}
    </Space>
  )
}

/**
 * Hộp xem trước HTML do máy chủ dựng. Nội dung chạy trong iframe sandbox (không script, không gửi form) nên không ảnh hưởng trang.
 * `note` là dòng nhắc phía trên (vd mức thu nhập ước tính của form thuế).
 */
export function OnbHtmlPreview({ open, title, load, onClose, note }: { open: boolean; title: string; load: () => Promise<string>; onClose: () => void; note?: string }) {
  const { t } = useTranslation()
  const [html, setHtml] = useState<string | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    if (!open) return
    let off = false
    setHtml(null); setErr(false)
    load().then((h) => { if (!off) setHtml(h) }).catch(() => { if (!off) setErr(true) })
    return () => { off = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  return (
    <AppModal open={open} onClose={onClose} title={title} size="xl" footer={null}>
      {note && <Alert type="info" showIcon message={note} style={{ marginBottom: 10 }} />}
      {err && <Alert type="error" showIcon message={t('onb.previewFail')} />}
      {!err && html === null && <div className="cell-muted" style={{ padding: 40, textAlign: 'center' }}>{t('onb.loading')}</div>}
      {html !== null && <iframe title={title} sandbox="" srcDoc={html} style={{ width: '100%', height: '70vh', border: '1px solid var(--ant-color-border, #d9d9d9)', borderRadius: 8, background: '#fff' }} />}
    </AppModal>
  )
}
