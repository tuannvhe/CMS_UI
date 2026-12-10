import { useEffect, useState } from 'react'
import { Button, Segmented, Space } from 'antd'
import { ArrowLeftOutlined, FullscreenOutlined, PrinterOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import QRCode from 'qrcode'
import dayjs from 'dayjs'
import { training } from '../../api/training'
import { TrainingPrintModal } from './TrainingPrintModal'

type Mode = 'in' | 'out'

/**
 * Màn chiếu QR điểm danh: mở trên máy tính nối máy chiếu / tivi tại phòng đào tạo. Hai chế độ:
 * VÀO (đầu buổi) và RA (cuối buổi, chỉ nhận từ trước giờ kết thúc ít phút).
 * Mã đổi mỗi 30 giây nên không chụp màn hình gửi đi được; màn tự lấy mã mới.
 */
export default function TrainingDisplayPage() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const id = Number(useParams().id) || 0
  const [mode, setMode] = useState<Mode>('in')
  const [printing, setPrinting] = useState(false)
  const [img, setImg] = useState('')
  const [left, setLeft] = useState(0)
  const info = useQuery({ queryKey: ['training', 'session', id], queryFn: () => training.session(id), retry: false })
  const kind: Mode = mode
  const qr = useQuery({ queryKey: ['training', 'qr', id, kind], queryFn: () => training.qr(id, kind), refetchInterval: 8000, retry: true })

  useEffect(() => {
    if (!qr.data || !kind) { setImg(''); return }
    const url = `${window.location.origin}/training/scan?s=${id}&k=${kind}&t=${encodeURIComponent(qr.data.token)}`
    QRCode.toDataURL(url, { width: 560, margin: 2, errorCorrectionLevel: 'M' }).then(setImg).catch(() => setImg(''))
    setLeft(qr.data.expiresIn)
  }, [qr.data, id, kind])
  useEffect(() => { const h = setInterval(() => { setLeft((v) => Math.max(0, v - 1)) }, 1000); return () => clearInterval(h) }, [])
  useEffect(() => { if (left === 0 && qr.data) qr.refetch() }, [left]) // eslint-disable-line react-hooks/exhaustive-deps

  const s = info.data?.session
  const outFrom = s ? dayjs(s.endAt).subtract(info.data?.outOpenBeforeEnd ?? 20, 'minute') : null
  const title = mode === 'in' ? t('tr.display.inTitle') : t('tr.display.outTitle')
  const color = mode === 'in' ? '#16a34a' : '#dc2626'
  return (
    <div style={{ minHeight: '100vh', margin: '-24px', padding: 24, background: 'var(--ant-color-bg-container, #fff)', textAlign: 'center' }}>
      <Space style={{ marginBottom: 12 }} wrap>
        <Button icon={<ArrowLeftOutlined />} onClick={() => nav('/training/manage')}>{t('tr.back')}</Button>
        <Segmented size="large" value={mode} onChange={(v) => setMode(v as Mode)} options={[{ value: 'in', label: t('tr.display.in') }, { value: 'out', label: t('tr.display.out') }]} />
        <Button icon={<PrinterOutlined />} disabled={!s} onClick={() => setPrinting(true)}>{t('tr.print.btn')}</Button>
        <Button icon={<FullscreenOutlined />} onClick={() => document.documentElement.requestFullscreen?.().catch(() => undefined)}>{t('tr.display.full')}</Button>
      </Space>
      <h1 style={{ fontSize: 32, margin: '8px 0 0' }}>{s?.title ?? ''}</h1>
      <div className="cell-muted" style={{ fontSize: 18 }}>{s ? `${dayjs(s.startAt).format('HH:mm DD/MM/YYYY')} – ${dayjs(s.endAt).format('HH:mm')}${s.location ? ` · ${s.location}` : ''}` : ''}</div>
      <div style={{ fontSize: 28, fontWeight: 700, margin: '16px 0 8px', color }}>{title}</div>
      {kind && (img ? <img src={img} alt="QR" style={{ width: 'min(70vh, 90vw)', height: 'min(70vh, 90vw)', imageRendering: 'pixelated' }} /> : <div style={{ height: 300 }} />)}
      {kind && <div className="cell-muted" style={{ fontSize: 16 }}>{t('tr.display.refresh', { s: left })}</div>}
      {mode === 'out' && outFrom && dayjs().isBefore(outFrom) && <div style={{ marginTop: 8, color: '#d97706', fontSize: 16 }}>{t('tr.display.outLater', { t: outFrom.format('HH:mm') })}</div>}
      <div className="cell-muted" style={{ marginTop: 8 }}>{t('tr.display.hint')}</div>
      {printing && s && <TrainingPrintModal session={s} onClose={() => setPrinting(false)} />}
    </div>
  )
}
