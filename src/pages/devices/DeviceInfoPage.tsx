import { useEffect, useRef, useState } from 'react'
import { Alert, Avatar, Button, Card, Descriptions, Image, Input, Modal, Result, Space, Spin, Tag } from 'antd'
import { QrcodeOutlined, SkinOutlined } from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import axios from 'axios'
import { deviceInfo, devices } from '../../api/devices'
import { useToast } from '../../hooks/useToast'
import { useAuth } from '../../auth/AuthContext'
import { canSee } from '../../config/navigation'
import { PageBanner } from '../../components/PageBanner'
import { statusColor } from './status'

/** Mã quét được có thể là đường dẫn trong QR (…/devices/info?c=MÃ) hoặc chính mã vạch. */
function codeFrom(raw: string): string {
  const t = raw.trim()
  try { const u = new URL(t); const c = u.searchParams.get('c'); if (c) return c.trim() } catch { /* không phải URL: dùng nguyên chuỗi */ }
  return t
}

type BarcodeDetectorLike = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> }

/** Giải mã QR từ ảnh chụp (không cần HTTPS): thử BarcodeDetector rồi jsQR, thu nhỏ ảnh lớn để giải mã nhanh. */
async function decodeImageFile(file: File): Promise<string | null> {
  const bmp = await createImageBitmap(file)
  const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (i: ImageBitmap) => Promise<{ rawValue: string }[]> } }).BarcodeDetector
  if (BD) { try { const r = await new BD({ formats: ['qr_code', 'code_128'] }).detect(bmp); if (r[0]?.rawValue) return r[0].rawValue } catch { /* thử jsQR */ } }
  const jsQR = (await import('jsqr')).default
  for (const maxSide of [1280, 800, 1800]) {
    const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k))
    const ctx = cv.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(bmp, 0, 0, cv.width, cv.height)
    const im = ctx.getImageData(0, 0, cv.width, cv.height)
    const r = jsQR(im.data, im.width, im.height, { inversionAttempts: 'attemptBoth' })
    if (r?.data) return r.data
  }
  return null
}

/** Đọc QR từ khung hình video: dùng BarcodeDetector của trình duyệt nếu có (Chrome Android / macOS), không thì dùng thư viện jsQR (chạy mọi trình duyệt, Windows, Firefox, Safari). */
async function makeReader(): Promise<(v: HTMLVideoElement) => Promise<string | null>> {
  const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector
  if (BD) { const det = new BD({ formats: ['qr_code', 'code_128'] }); return async (v) => (await det.detect(v))[0]?.rawValue ?? null }
  const jsQR = (await import('jsqr')).default
  const cv = document.createElement('canvas'); const ctx = cv.getContext('2d', { willReadFrequently: true })!
  return async (v) => {
    if (!v.videoWidth) return null
    const k = Math.min(1, 640 / v.videoWidth); cv.width = Math.round(v.videoWidth * k); cv.height = Math.round(v.videoHeight * k)
    ctx.drawImage(v, 0, 0, cv.width, cv.height)
    const im = ctx.getImageData(0, 0, cv.width, cv.height)
    return jsQR(im.data, im.width, im.height, { inversionAttempts: 'dontInvert' })?.data ?? null
  }
}

/** Trang thông tin thiết bị khi quét QR trên tem: camera điện thoại quét tem mở /devices/info?c=MÃ; trang cũng có nút quét bằng camera ngay trong CMS. */
export default function DeviceInfoPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const code = sp.get('c')?.trim() ?? ''
  const [manual, setManual] = useState('')
  const [scanning, setScanning] = useState(false)
  const [camErr, setCamErr] = useState<string | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const secure = typeof window !== 'undefined' && window.isSecureContext
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const info = useQuery({ queryKey: ['devices', 'info', code], queryFn: () => deviceInfo(code), enabled: !!code, retry: false })
  const canManage = canSee({ key: 'deviceManage', adminOnly: true }, user)
  const canEdit = !!user?.isAdmin || !!user?.grantedPages?.includes('deviceEdit')
  const toast = useToast()
  const qc = useQueryClient()
  const lk = useQuery({ queryKey: ['devices', 'lookups'], queryFn: devices.lookups, enabled: canManage && canEdit, retry: false })
  const [saving, setSaving] = useState(false)
  const changeStatus = (code: string, label: string) => {
    if (!info.data) return
    Modal.confirm({
      title: t('dev.scan.setStatus', { name: label }), okText: t('dev.scan.confirm'), cancelText: t('dev.scan.cancel'), centered: true,
      onOk: async () => {
        setSaving(true)
        try { await devices.setStatus(info.data!.id, code); toast.success(t('dev.saved')); await qc.invalidateQueries({ queryKey: ['devices'] }) }
        catch { toast.error(t('dev.err.generic')) } finally { setSaving(false) }
      },
    })
  }
  const supported = secure && !!navigator.mediaDevices?.getUserMedia   // camera trực tiếp chỉ chạy trên HTTPS hoặc localhost

  const stop = () => { stream.current?.getTracks().forEach((x) => x.stop()); stream.current = null; setScanning(false) }
  useEffect(() => stop, [])
  const go = (raw: string) => { const c = codeFrom(raw); if (c) { stop(); setManual(''); setSp({ c }) } }

  const start = async () => {
    setCamErr(null)
    try {
      const read = await makeReader()
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      stream.current = s; setScanning(true)
      await new Promise((r) => setTimeout(r, 50))
      const v = video.current; if (!v) return
      v.srcObject = s; await v.play()
      const tick = async () => {
        if (!stream.current) return
        try { const r = await read(v); if (r) { go(r); return } } catch { /* khung hình chưa sẵn sàng */ }
        setTimeout(tick, 250)
      }
      tick()
    } catch (e) {
      const n = (e as { name?: string }).name
      setCamErr(n === 'NotAllowedError' || n === 'SecurityError' ? t('dev.scan.camDenied') : n === 'NotFoundError' || n === 'OverconstrainedError' ? t('dev.scan.camNone') : t('dev.scan.camFail'))
      stop()
    }
  }
  const onPhoto = async (f: File | undefined) => {
    if (!f) return
    setPhotoBusy(true); setCamErr(null)
    try { const raw = await decodeImageFile(f); if (raw) go(raw); else setCamErr(t('dev.scan.photoFail')) }
    catch { setCamErr(t('dev.scan.photoFail')) } finally { setPhotoBusy(false); if (fileRef.current) fileRef.current.value = '' }
  }

  const d = info.data
  const notFound = info.isError && axios.isAxiosError(info.error) && info.error.response?.status === 404
  const banner = <PageBanner avatar={<Avatar size={56} icon={<QrcodeOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />} title={t('dev.scan.title')} subtitle={t('dev.scan.hint')} />
  return (
    <div className="page" style={{ maxWidth: 720 }}>
      {banner}
      <Card style={{ marginBottom: 12 }}>
        <Space direction="vertical" style={{ width: '100%' }}>
          <Space wrap style={{ width: '100%' }}>
            {scanning ? <Button size="large" block onClick={stop}>{t('dev.scan.stop')}</Button> : <Button type="primary" size="large" block icon={<QrcodeOutlined />} onClick={supported ? start : () => setCamErr(secure ? t('dev.scan.noCamera') : t('dev.scan.insecure'))}>{code ? t('dev.scan.again') : t('dev.scan.open')}</Button>}
          </Space>
          <Button size="large" block loading={photoBusy} onClick={() => fileRef.current?.click()}>{t('dev.scan.photo')}</Button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={(e) => onPhoto(e.target.files?.[0])} />
          {!secure && <Alert type="warning" showIcon message={t('dev.scan.insecure')} />}
          <div className="cell-muted">{t('dev.scan.cameraApp')}</div>
          {camErr && <Alert type="warning" showIcon message={camErr} />}
          {scanning && <video ref={video} playsInline muted style={{ width: '100%', maxHeight: '60vh', objectFit: 'cover', borderRadius: 8, background: '#000' }} />}
          <Input.Search size="large" placeholder={t('dev.scan.manual')} enterButton={t('dev.scan.go')} value={manual} onChange={(e) => setManual(e.target.value)} onSearch={go} allowClear />
        </Space>
      </Card>
      {info.isLoading && <div style={{ textAlign: 'center', padding: 24 }}><Spin /></div>}
      {notFound && <Result status="404" title={t('dev.scan.notFound')} subTitle={code} />}
      {info.isError && !notFound && <Alert type="error" showIcon message={t('dev.err.generic')} />}
      {d && (
        <Card>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: 12 }}>
            {d.photoUrl ? <Image src={d.photoUrl} width={96} height={96} style={{ objectFit: 'cover', borderRadius: 8 }} /> : <Avatar shape="square" size={96} icon={<SkinOutlined />} />}
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <div style={{ fontSize: 13, color: 'var(--ant-color-text-secondary, #888)' }}>{d.barcodeSystem}{d.deviceCode ? ` · ${d.deviceCode}` : ''}</div>
              <div style={{ fontSize: 'clamp(18px, 5vw, 24px)', fontWeight: 700, lineHeight: 1.25, wordBreak: 'break-word' }}>{d.nameVn || d.nameEn || d.barcodeSystem}</div>
              {d.nameVn && d.nameEn && <div style={{ fontSize: 15 }}>{d.nameEn}</div>}
              {d.nameKr && <div style={{ fontSize: 14 }}>{d.nameKr}</div>}
              {(d.statusName ?? d.statusCode) && <Tag variant="solid" color={statusColor(d.statusName, d.statusCode)} style={{ marginTop: 8, fontSize: 15, padding: '3px 14px', fontWeight: 600 }}>{d.statusName ?? d.statusCode}</Tag>}
              {!d.isUsed && <Tag style={{ marginTop: 8 }}>{t('dev.usedNo')}</Tag>}
            </div>
          </div>
          <Descriptions column={{ xs: 1, sm: 2 }} size="small" bordered items={[
            { key: 'm', label: t('dev.f.model'), children: d.model || '—' },
            { key: 's', label: t('dev.f.serialNo'), children: d.serialNo || '—' },
            { key: 'l', label: t('dev.f.locationName'), children: d.locationName ?? d.locationCode ?? '—' },
            { key: 'st', label: t('dev.f.storeName'), children: d.storeName ?? d.storeCode ?? '—' },
            { key: 'c', label: t('dev.scan.cls'), children: d.classifications || '—' },
            { key: 'p', label: t('dev.scan.purchase'), children: d.purchaseDate ? dayjs(d.purchaseDate).format('DD/MM/YYYY') : '—' },
            { key: 'q', label: t('dev.scan.qty'), children: d.quantity ?? '—' },
            { key: 'sp', label: t('dev.scan.spec'), span: 2, children: d.specifications || '—' },
          ]} />
          {canManage && canEdit && (lk.data?.statuses.length ?? 0) > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('dev.scan.changeStatus')}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 }}>
                {lk.data!.statuses.map((x) => {
                  const c = statusColor(x.name, x.code); const cur = x.code === d.statusCode; const label = x.name ?? x.code
                  return <Button key={x.code} size="large" loading={saving} disabled={cur} onClick={() => changeStatus(x.code, label)}
                    style={{ height: 48, fontWeight: 600, whiteSpace: 'normal', background: cur ? c : undefined, borderColor: c, color: cur ? '#fff' : c }}>{cur ? '✓ ' : ''}{label}</Button>
                })}
              </div>
            </div>
          )}
          {canManage && <Button size="large" block style={{ marginTop: 12 }} onClick={() => nav(`/other/devices?q=${encodeURIComponent(d.barcodeSystem)}`)}>{t('dev.scan.manage')}</Button>}
        </Card>
      )}
    </div>
  )
}
