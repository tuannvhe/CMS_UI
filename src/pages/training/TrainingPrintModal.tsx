import { useState } from 'react'
import { Alert, DatePicker } from 'antd'
import { PrinterOutlined } from '@ant-design/icons'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import QRCode from 'qrcode'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../components/AppModal'
import { training, type TrainingSession } from '../../api/training'
import { useToast } from '../../hooks/useToast'

const ISO = 'YYYY-MM-DDTHH:mm:ss'
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c)

/**
 * In QR điểm danh ra giấy: mã cố định (dán ở cửa phòng đào tạo), HR tự đặt thời điểm hết hạn.
 * Hết hạn là quét không được nữa; giờ vào / ra vẫn theo cửa sổ của buổi. In 2 tờ: VÀO và RA.
 */
export function TrainingPrintModal({ session, onClose }: { session: TrainingSession; onClose: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [expIn, setExpIn] = useState<Dayjs>(() => dayjs(session.startAt).add(60, 'minute'))
  const [expOut, setExpOut] = useState<Dayjs>(() => dayjs(session.endAt).add(30, 'minute'))
  const max = dayjs(session.endAt).add(120, 'minute')
  const run = useMutation({
    mutationFn: async () => {
      const r = await training.printQr(session.id, expIn.format(ISO), expOut.format(ISO))
      const make = (kind: 'in' | 'out', token: string) => QRCode.toDataURL(`${window.location.origin}/training/scan?s=${session.id}&k=${kind}&t=${encodeURIComponent(token)}`, { width: 900, margin: 2, errorCorrectionLevel: 'M' })
      const [qin, qout] = await Promise.all([make('in', r.inToken), make('out', r.outToken)])
      const w = window.open('', '_blank')
      if (!w) throw new Error('popup')
      const sheet = (title: string, color: string, img: string, until: string) => `<section><h1>${esc(session.title)}</h1><div class="m">${esc(dayjs(session.startAt).format('HH:mm DD/MM/YYYY'))} – ${esc(dayjs(session.endAt).format('HH:mm'))}${session.location ? ` · ${esc(session.location)}` : ''}</div><h2 style="color:${color}">${esc(title)}</h2><img src="${img}"><div class="m">${esc(t('tr.print.valid', { t: until }))}</div><div class="s">${esc(t('tr.print.how'))}</div></section>`
      w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(session.title)}</title><style>
        @page{size:A4;margin:12mm} body{margin:0;font-family:Arial,sans-serif;text-align:center}
        section{page-break-after:always;padding-top:8mm} section:last-child{page-break-after:auto}
        h1{font-size:28px;margin:0 0 6px} h2{font-size:40px;margin:14px 0 8px} img{width:150mm;height:150mm} .m{font-size:18px;color:#444} .s{font-size:15px;color:#666;margin-top:8px}
      </style></head><body>${sheet(t('tr.display.inTitle'), '#16a34a', qin, dayjs(r.inExpiresAt).format('HH:mm DD/MM/YYYY'))}${sheet(t('tr.display.outTitle'), '#dc2626', qout, dayjs(r.outExpiresAt).format('HH:mm DD/MM/YYYY'))}<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`)
      w.document.close()
    },
    onSuccess: onClose,
    onError: (e) => toast.error(e instanceof Error && e.message === 'popup' ? t('tr.print.popup') : axios.isAxiosError(e) ? t('tr.print.badExp') : t('tr.err.generic')),
  })
  return (
    <AppModal open onClose={onClose} size="sm" icon={<PrinterOutlined />} title={t('tr.print.title')} subtitle={session.title} okText={t('tr.print.ok')} cancelText={t('tr.m.close')} okLoading={run.isPending} onOk={() => run.mutate()}>
      <Alert type="info" showIcon style={{ marginBottom: 12 }} message={t('tr.print.hint')} />
      <div style={{ marginBottom: 6, color: '#16a34a', fontWeight: 600 }}>{t('tr.print.expiresIn')}</div>
      <DatePicker showTime={{ format: 'HH:mm' }} format="DD/MM/YYYY HH:mm" value={expIn} allowClear={false} onChange={(v) => v && setExpIn(v)}
        disabledDate={(d) => d.isBefore(dayjs().startOf('day')) || d.isAfter(max, 'day')} style={{ width: '100%', marginBottom: 12 }} />
      <div style={{ marginBottom: 6, color: '#dc2626', fontWeight: 600 }}>{t('tr.print.expiresOut')}</div>
      <DatePicker showTime={{ format: 'HH:mm' }} format="DD/MM/YYYY HH:mm" value={expOut} allowClear={false} onChange={(v) => v && setExpOut(v)}
        disabledDate={(d) => d.isBefore(dayjs().startOf('day')) || d.isAfter(max, 'day')} style={{ width: '100%', marginBottom: 12 }} />
      <div className="cell-muted" style={{ marginTop: 6 }}>{t('tr.print.max', { t: max.format('HH:mm DD/MM/YYYY') })}</div>
    </AppModal>
  )
}
