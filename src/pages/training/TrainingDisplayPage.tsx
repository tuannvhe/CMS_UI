import { useEffect, useState } from 'react'
import { Button, InputNumber, Segmented, Space } from 'antd'
import { ArrowLeftOutlined, FullscreenOutlined } from '@ant-design/icons'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import QRCode from 'qrcode'
import dayjs from 'dayjs'
import { training } from '../../api/training'
import { useToast } from '../../hooks/useToast'

type Mode = 'in' | 'chk' | 'out'

/**
 * Màn chiếu QR điểm danh: mở trên máy tính nối máy chiếu / tivi tại phòng đào tạo. Ba chế độ:
 * VÀO (đầu buổi), KIỂM TRA (HR mở vòng giữa buổi để biết ai đã bỏ về, mỗi vòng mở vài phút), RA (cuối buổi, chỉ nhận từ trước giờ kết thúc ít phút).
 * Mã đổi mỗi 30 giây nên không chụp màn hình gửi đi được; màn tự lấy mã mới.
 */
export default function TrainingDisplayPage() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const toast = useToast()
  const id = Number(useParams().id) || 0
  const [mode, setMode] = useState<Mode>('in')
  const [minutes, setMinutes] = useState(5)
  const [img, setImg] = useState('')
  const [left, setLeft] = useState(0)
  const [tick, setTick] = useState(0)
  const info = useQuery({ queryKey: ['training', 'session', id], queryFn: () => training.session(id), retry: false })
  const checks = useQuery({ queryKey: ['training', 'checks', id], queryFn: () => training.checks(id), refetchInterval: 4000, retry: true })
  const openCheck = checks.data?.checks.find((c) => dayjs(c.closeAt).isAfter(dayjs(checks.data.now).add(tick, 'second')))
  const kind = mode === 'chk' ? (openCheck ? `c${openCheck.id}` : null) : mode
  const qr = useQuery({ queryKey: ['training', 'qr', id, kind], queryFn: () => training.qr(id, kind!), enabled: !!kind, refetchInterval: 8000, retry: true })
  const open = useMutation({ mutationFn: () => training.openCheck(id, minutes), onSuccess: () => checks.refetch(), onError: () => toast.error(t('tr.err.not_open')) })
  const close = useMutation({ mutationFn: (cid: number) => training.closeCheck(cid), onSuccess: () => checks.refetch() })

  useEffect(() => {
    if (!qr.data || !kind) { setImg(''); return }
    const url = `${window.location.origin}/training/scan?s=${id}&k=${kind}&t=${encodeURIComponent(qr.data.token)}`
    QRCode.toDataURL(url, { width: 560, margin: 2, errorCorrectionLevel: 'M' }).then(setImg).catch(() => setImg(''))
    setLeft(qr.data.expiresIn)
  }, [qr.data, id, kind])
  useEffect(() => { const h = setInterval(() => { setLeft((v) => Math.max(0, v - 1)); setTick((v) => v + 1) }, 1000); return () => clearInterval(h) }, [])
  useEffect(() => { setTick(0) }, [checks.data])
  useEffect(() => { if (left === 0 && qr.data) qr.refetch() }, [left]) // eslint-disable-line react-hooks/exhaustive-deps

  const s = info.data?.session
  const outFrom = s ? dayjs(s.endAt).subtract(info.data?.outOpenBeforeEnd ?? 20, 'minute') : null
  const remain = openCheck && checks.data ? Math.max(0, dayjs(openCheck.closeAt).diff(dayjs(checks.data.now).add(tick, 'second'), 'second')) : 0
  const title = mode === 'in' ? t('tr.display.inTitle') : mode === 'out' ? t('tr.display.outTitle') : t('tr.display.chkTitle')
  const color = mode === 'in' ? '#16a34a' : mode === 'out' ? '#dc2626' : '#2563eb'
  return (
    <div style={{ minHeight: '100vh', margin: '-24px', padding: 24, background: 'var(--ant-color-bg-container, #fff)', textAlign: 'center' }}>
      <Space style={{ marginBottom: 12 }} wrap>
        <Button icon={<ArrowLeftOutlined />} onClick={() => nav('/training/manage')}>{t('tr.back')}</Button>
        <Segmented size="large" value={mode} onChange={(v) => setMode(v as Mode)} options={[{ value: 'in', label: t('tr.display.in') }, { value: 'chk', label: t('tr.display.chk') }, { value: 'out', label: t('tr.display.out') }]} />
        <Button icon={<FullscreenOutlined />} onClick={() => document.documentElement.requestFullscreen?.().catch(() => undefined)}>{t('tr.display.full')}</Button>
      </Space>
      <h1 style={{ fontSize: 32, margin: '8px 0 0' }}>{s?.title ?? ''}</h1>
      <div className="cell-muted" style={{ fontSize: 18 }}>{s ? `${dayjs(s.startAt).format('HH:mm DD/MM/YYYY')} – ${dayjs(s.endAt).format('HH:mm')}${s.location ? ` · ${s.location}` : ''}` : ''}</div>
      <div style={{ fontSize: 28, fontWeight: 700, margin: '16px 0 8px', color }}>{title}</div>
      {mode === 'chk' && !openCheck && (
        <div style={{ padding: '40px 0' }}>
          <div className="cell-muted" style={{ fontSize: 16, marginBottom: 12 }}>{t('tr.display.chkHint')}</div>
          <Space>
            <InputNumber min={1} max={30} value={minutes} onChange={(v) => setMinutes(v ?? 5)} addonAfter={t('tr.display.minutes')} />
            <Button type="primary" size="large" loading={open.isPending} onClick={() => open.mutate()}>{t('tr.display.chkOpen')}</Button>
          </Space>
        </div>
      )}
      {mode === 'chk' && openCheck && (
        <div style={{ fontSize: 18, marginBottom: 8 }}>{t('tr.display.chkLeft', { m: Math.floor(remain / 60), s: String(remain % 60).padStart(2, '0') })} · {t('tr.display.chkHits', { n: openCheck.hits })} <Button size="small" danger loading={close.isPending} onClick={() => close.mutate(openCheck.id)}>{t('tr.display.chkClose')}</Button></div>
      )}
      {kind && (img ? <img src={img} alt="QR" style={{ width: 'min(70vh, 90vw)', height: 'min(70vh, 90vw)', imageRendering: 'pixelated' }} /> : <div style={{ height: 300 }} />)}
      {kind && <div className="cell-muted" style={{ fontSize: 16 }}>{t('tr.display.refresh', { s: left })}</div>}
      {mode === 'out' && outFrom && dayjs().isBefore(outFrom) && <div style={{ marginTop: 8, color: '#d97706', fontSize: 16 }}>{t('tr.display.outLater', { t: outFrom.format('HH:mm') })}</div>}
      <div className="cell-muted" style={{ marginTop: 8 }}>{t('tr.display.hint')}</div>
    </div>
  )
}
