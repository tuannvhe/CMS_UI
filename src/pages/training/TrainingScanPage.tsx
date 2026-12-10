import { useEffect, useRef, useState } from 'react'
import { Alert, Avatar, Button, Card, Input, Radio, Result, Spin } from 'antd'
import { QrcodeOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import dayjs from 'dayjs'
import { training, type TrainingCheckResult } from '../../api/training'
import { PageBanner } from '../../components/PageBanner'
import { useToast } from '../../hooks/useToast'

/**
 * Trang điểm danh buổi đào tạo. Người tham gia quét QR trên màn chiếu (VÀO đầu buổi, RA cuối buổi) bằng camera điện thoại:
 * link /training/scan?s=<buổi>&k=in|out&t=<mã xoay vòng> mở trang này (chưa đăng nhập thì đăng nhập rồi quay lại), và trang tự gửi điểm danh.
 * Mã QR chỉ sống vài phút nên chụp màn hình gửi cho người vắng mặt không dùng được. Khi HR gửi phiếu đánh giá, phiếu hiện ở cuối trang (cũng mở từ thông báo).
 */
export default function TrainingScanPage() {
  const { t } = useTranslation()
  const [sp] = useSearchParams()
  const sessionId = Number(sp.get('s')) || 0
  const kindRaw = sp.get('k') ?? ''
  const kind = kindRaw === 'in' || kindRaw === 'out' || /^c\d{1,9}$/.test(kindRaw) ? kindRaw : null
  const token = sp.get('t') ?? ''
  const mine = useQuery({ queryKey: ['training', 'mine', sessionId], queryFn: () => training.mine(sessionId), enabled: sessionId > 0, retry: false })
  const [res, setRes] = useState<TrainingCheckResult | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const sent = useRef(false)
  const toast = useToast()
  const [draft, setDraft] = useState<Record<string, string> | null>(null)   // null = chưa sửa, hiện câu trả lời đã gửi trước đó
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!sessionId || !kind || !token || sent.current) return
    sent.current = true
    setBusy(true)
    training.check({ sessionId, kind, token })
      .then((r) => { setRes(r); mine.refetch() })
      .catch((e) => {
        const d = axios.isAxiosError(e) ? e.response?.data : undefined
        setErr(String(d?.detail ?? d?.title ?? 'generic'))
      })
      .finally(() => setBusy(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, kind, token])

  const m = mine.data
  const fmt = (v: string | null | undefined) => (v ? dayjs(v).format('HH:mm DD/MM/YYYY') : '—')
  const answers = draft ?? m?.answers ?? {}
  const survey = m?.survey ?? []
  const missing = survey.some((q) => q.required && !(answers[q.id] ?? '').trim())
  const set = (id: string, v: string) => setDraft({ ...answers, [id]: v })
  const send = async () => {
    setSaving(true)
    try { await training.submitSurvey(sessionId, answers); setDraft(null); await mine.refetch(); toast.success(t('tr.survey.thanks')) }
    catch (e) { const d = axios.isAxiosError(e) ? e.response?.data : undefined; toast.error(t(`tr.err.${d?.detail ?? d?.title}`, { defaultValue: t('tr.err.generic') })) }
    finally { setSaving(false) }
  }
  const resTitle = !res ? '' : res.kind === 'in' ? (res.already ? t('tr.scan.inAlready') : t('tr.scan.inOk')) : (res.already ? t('tr.scan.outAlready') : t('tr.scan.outOk'))

  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <PageBanner avatar={<Avatar size={56} icon={<QrcodeOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />} title={t('nav.trainingScan')} subtitle={m?.session.title ?? t('nav.trainingScanDesc')} />
      {busy && <div style={{ textAlign: 'center', padding: 32 }}><Spin size="large" /></div>}
      {res && (
        <Result style={{ padding: '24px 0' }} status="success" title={resTitle}
          subTitle={<>{res.title}<br />{dayjs(res.at).format('HH:mm DD/MM/YYYY')}{res.kind !== 'out' && !res.already ? <><br />{t('tr.scan.mustOut')}</> : null}</>} />
      )}
      {err && <Alert type="error" showIcon style={{ margin: '16px 0' }} message={t(`tr.err.${err}`, { defaultValue: t('tr.err.generic') })} />}
      {!kind && !busy && !res && !m && <Alert type="info" showIcon style={{ margin: '16px 0' }} message={t('tr.scan.howTo')} />}
      {m && (
        <Card size="small" title={m.session.title} style={{ marginTop: 16 }}>
          <div>{t('tr.time')}: {fmt(m.session.startAt)} – {dayjs(m.session.endAt).format('HH:mm')}</div>
          {m.session.location && <div>{t('tr.location')}: {m.session.location}</div>}
          {m.session.meetUrl && <div style={{ marginTop: 8 }}><Button type="primary" ghost href={m.session.meetUrl} target="_blank" rel="noopener noreferrer">{t('tr.scan.meet')}</Button></div>}
          <div style={{ marginTop: 8 }}>{t('tr.in')}: <b>{fmt(m.checkInAt)}</b></div>
          <div>{t('tr.out')}: <b>{fmt(m.checkOutAt)}</b></div>
          {m.checkInAt && !m.checkOutAt && <Alert style={{ marginTop: 8 }} type="warning" showIcon message={t('tr.scan.mustOut')} />}
          {m.checkInAt && m.checkOutAt && <Alert style={{ marginTop: 8 }} type="success" showIcon message={t('tr.scan.counted')} />}
        </Card>
      )}
      {survey.length > 0 && (
        <Card size="small" title={t('tr.survey.title')} style={{ marginTop: 16 }}>
          {m?.answeredAt && <Alert type="success" showIcon style={{ marginBottom: 12 }} message={t('tr.survey.done')} />}
          {survey.map((q, i) => (
            <div key={q.id} style={{ marginBottom: 14 }}>
              <div style={{ marginBottom: 6 }}>{i + 1}. {q.text}{q.required && <span style={{ color: '#dc2626' }}> *</span>}</div>
              {q.type === 'rating' && (
                <Radio.Group value={answers[q.id] ? Number(answers[q.id]) : undefined} onChange={(e) => set(q.id, String(e.target.value))}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{[5, 4, 3, 2, 1].map((v) => <Radio key={v} value={v}><b>{v}</b> {'★'.repeat(v)} · {t(`tr.rate.lv.${v}`)}</Radio>)}</div>
                </Radio.Group>
              )}
              {q.type === 'choice' && (
                <Radio.Group value={answers[q.id]} onChange={(e) => set(q.id, e.target.value)}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{(q.options ?? []).map((o) => <Radio key={o} value={o}>{o}</Radio>)}</div>
                </Radio.Group>
              )}
              {q.type === 'text' && <Input.TextArea rows={3} maxLength={1000} value={answers[q.id] ?? ''} onChange={(e) => set(q.id, e.target.value)} />}
            </div>
          ))}
          <Button type="primary" size="large" block disabled={missing} loading={saving} onClick={send}>{m?.answeredAt ? t('tr.survey.update') : t('tr.survey.send')}</Button>
          {missing && <div className="cell-muted" style={{ marginTop: 6 }}>{t('tr.survey.needAll')}</div>}
        </Card>
      )}
    </div>
  )
}
