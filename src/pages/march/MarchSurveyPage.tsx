import { useMemo, useRef, useState } from 'react'
import { Alert, Avatar, Button, Skeleton } from 'antd'
import { ArrowLeftOutlined, ArrowRightOutlined, CheckCircleFilled, CheckOutlined, ClockCircleOutlined, StopOutlined, TrophyOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { march, MARCH_OTHER_PREFIX, type MarchQuestion } from '../../api/march'
import { PageBanner } from '../../components/PageBanner'
import { useToast } from '../../hooks/useToast'
import { answerText, dateRange, DAY, marchError, sectionsOf } from './marchShared'
import '../meals/foodVote.css'
import './march.css'

const answered = (v: string | undefined) => !!v?.trim() && v.trim() !== MARCH_OTHER_PREFIX

/** Form đánh giá sau hành quân: mỗi phần của form là một bước. Gửi một lần; đã gửi thì mở lại chỉ để xem. */
export default function MarchSurveyPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const eventId = Number(id)
  const toast = useToast()
  const qc = useQueryClient()
  const nav = useNavigate()
  const root = useRef<HTMLDivElement>(null)
  const [ans, setAns] = useState<Record<string, string>>({})
  const [step, setStep] = useState(0)
  const [tried, setTried] = useState(false)
  const q = useQuery({ queryKey: ['march', 'form', eventId], queryFn: () => march.form(eventId), retry: false, enabled: Number.isInteger(eventId) })
  const f = q.data
  const secs = useMemo(() => sectionsOf(f?.questions ?? []), [f?.questions])
  const submit = useMutation({
    mutationFn: () => march.submit(eventId, Object.fromEntries(Object.entries(ans).filter(([, v]) => answered(v)))),
    onSuccess: async () => { toast.success(t('mc.form.sent')); await qc.invalidateQueries({ queryKey: ['march'] }); root.current?.scrollIntoView({ block: 'start' }) },
    onError: (e) => { toast.error(marchError(t, e)); qc.invalidateQueries({ queryKey: ['march'] }) },
  })

  const shell = (children: React.ReactNode) => (
    <div className="page wide fv mc" ref={root} style={{ '--mc-n': secs.length || 1 } as React.CSSProperties}>
      <PageBanner avatar={<Avatar size={56} icon={<TrophyOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />} title={t('mc.form.title')} subtitle={f?.title ?? t('nav.marchMyDesc')}
        chips={f ? [dateRange(f.startDate, f.endDate), ...(f.closeDate && f.state === 'open' ? [t('mc.form.due', { d: dayjs(f.closeDate).format(DAY) })] : [])] : undefined} />
      {children}
    </div>
  )
  const back = <Button onClick={() => nav('/march')}>{t('mc.form.toMine')}</Button>
  if (q.isLoading) return shell(<Skeleton active paragraph={{ rows: 8 }} />)
  if (!f) return shell(<Alert type="error" showIcon title={marchError(t, q.error)} action={back} />)

  const who = <div className="mc-who"><div><span>{t('mc.name')}</span><b>{f.fullName ?? f.employeeId}</b></div><div><span>{t('mc.code')}</span><b>{f.employeeId}</b></div>{f.department && <div><span>{t('mc.dept')}</span><b>{f.department}</b></div>}</div>
  const state = (cls: string, icon: React.ReactNode, title: string, sub?: string) => <div className={`fv-state ${cls}`} style={{ marginBottom: 16 }}><span className="fv-state-ic">{icon}</span><div style={{ flex: 1 }}><b>{title}</b><span>{sub}</span></div>{back}</div>

  if (f.state === 'answered') return shell(
    <>
      {state('ok', <CheckCircleFilled />, t('mc.form.thanks'), t('mc.form.thanksAt', { at: dayjs(f.answeredAt).format('HH:mm DD/MM/YYYY') }))}
      <div className="fv-flow">{secs.map((s, i) => (
        <section key={i} className="fv-card fv-sec"><h3>{s.title || t('mc.form.general')}</h3>
          {s.items.map((x) => <div key={x.id} className="fv-q"><div className="fv-qt">{x.text}</div><p className="mc-answer">{f.answers[x.id] ? <>{answerText(t, f.answers[x.id])}{x.type === 'rating' && '/5'}</> : '—'}</p></div>)}
        </section>
      ))}</div>
    </>,
  )
  if (f.state === 'waiting') return shell(state('', <ClockCircleOutlined />, t('mc.form.waiting'), t('mc.form.waitingSub', { d: dayjs(f.endDate).add(1, 'day').format(DAY) })))
  if (f.state === 'closed') return shell(state('warn', <StopOutlined />, t('mc.form.closed'), t('mc.form.closedSub')))
  if (f.state === 'off' || secs.length === 0) return shell(state('', <CheckCircleFilled />, t('mc.form.off')))

  const required = f.questions.filter((x) => x.required)
  const done = required.filter((x) => answered(ans[x.id])).length
  const percent = required.length ? Math.round((100 * done) / required.length) : 100
  const set = (k: string, v: string) => setAns((a) => ({ ...a, [k]: a[k] === v && !f.questions.find((x) => x.id === k)?.required ? '' : v }))
  const go = (n: number) => { setStep(n); root.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  /** Thiếu câu bắt buộc trong các bước đã qua: tới đúng câu đó và báo đỏ. */
  const stopAtMissing = (upTo: number) => {
    const at = secs.slice(0, upTo + 1).findIndex((s) => s.items.some((x) => x.required && !answered(ans[x.id])))
    if (at < 0) return false
    const miss = secs[at].items.find((x) => x.required && !answered(ans[x.id]))!
    setTried(true); setStep(at); toast.error(t('mc.err.required'))
    window.setTimeout(() => root.current?.querySelector(`[data-key="${CSS.escape(miss.id)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60)
    return true
  }
  const onNext = () => { if (!stopAtMissing(step)) { setTried(false); go(step + 1) } }
  const onSend = () => { if (!stopAtMissing(secs.length - 1)) submit.mutate() }

  const field = (x: MarchQuestion) => {
    const v = ans[x.id]
    if (x.type === 'rating') return (
      <>
        <div className="fv-opts fv-scale n5" role="radiogroup" aria-label={x.text}>
          {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} role="radio" aria-checked={v === String(n)} data-s={n} className={`fv-opt${v === String(n) ? ' on' : ''}`} onClick={() => set(x.id, String(n))}><b>{n}</b></button>)}
        </div>
        <div className="mc-ends" aria-hidden><span>1 = {t('mc.form.low')}</span><span>5 = {t('mc.form.high')}</span></div>
      </>
    )
    if (x.type === 'choice') {
      const other = v?.startsWith(MARCH_OTHER_PREFIX)
      return (
        <div className="fv-choice" role="radiogroup" aria-label={x.text}>
          {(x.options ?? []).map((o) => <button type="button" key={o} role="radio" aria-checked={v === o} className={`fv-opt${v === o ? ' on' : ''}`} onClick={() => set(x.id, o)}>{o}</button>)}
          {x.allowOther && <button type="button" role="radio" aria-checked={!!other} className={`fv-opt${other ? ' on' : ''}`} onClick={() => { if (!other) setAns((a) => ({ ...a, [x.id]: MARCH_OTHER_PREFIX })) }}>{t('mc.form.other')}</button>}
          {other && <input autoFocus className="fv-area" maxLength={500} placeholder={t('mc.form.otherPh')} aria-label={t('mc.form.otherPh')} value={v!.slice(MARCH_OTHER_PREFIX.length)} onChange={(e) => setAns((a) => ({ ...a, [x.id]: MARCH_OTHER_PREFIX + e.target.value }))} />}
        </div>
      )
    }
    return <textarea className="fv-area" maxLength={2000} value={v ?? ''} aria-label={x.text} onChange={(e) => setAns((a) => ({ ...a, [x.id]: e.target.value }))} />
  }
  const cur = Math.min(step, secs.length - 1)
  const first = secs.slice(0, cur).reduce((n, s) => n + s.items.length, 0)

  return shell(
    <>
      <div className="fv-lock-note" role="status"><ClockCircleOutlined /> {t('mc.form.lock')}</div>
      {cur === 0 && f.intro && <div className="mc-intro">{f.intro}</div>}
      {cur === 0 && who}
      <ol className="fv-steps">
        {secs.map((s, i) => (
          <li key={i} className={i === cur ? 'cur' : i < cur ? 'done' : ''}>
            <button type="button" disabled={i > cur} onClick={() => go(i)} aria-current={i === cur ? 'step' : undefined} title={s.title}><b>{i < cur ? <CheckOutlined /> : i + 1}</b><span className="lb">{s.title || t('mc.form.general')}</span></button>
          </li>
        ))}
      </ol>
      <div className="fv-flow">
        <section className="fv-card fv-sec" aria-label={secs[cur].title}>
          <div className="fv-sec-h"><div><h3>{secs[cur].title || t('mc.form.general')}</h3><p>{t('mc.form.required')}{secs[cur].items.some((x) => x.type === 'rating') && `. ${t('mc.form.scale')}`}</p></div></div>
          {secs[cur].items.map((x, i) => (
            <div key={x.id} data-key={x.id} className={`fv-q${tried && x.required && !answered(ans[x.id]) ? ' missing' : ''}`}>
              <div className="fv-qt"><i>{first + i + 1}</i><span>{x.text}{x.required && ' *'}</span></div>
              {field(x)}
            </div>
          ))}
        </section>
        {cur === secs.length - 1 && <p className="fv-lead mc-once">{t('mc.form.once')}</p>}
      </div>
      <div className="fv-bar">
        <div className="fv-prog">
          <small>{t('mc.form.progress', { done, total: required.length })}</small>
          <div className="fv-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><div className="fv-fill" style={{ width: `${percent}%` }} /></div>
        </div>
        {cur > 0 && <button type="button" className="fv-back" onClick={() => go(cur - 1)}><ArrowLeftOutlined /> <span className="lb">{t('mc.back')}</span></button>}
        {cur < secs.length - 1
          ? <button type="button" className="fv-send" onClick={onNext}><span>{t('mc.next')}</span> <ArrowRightOutlined /></button>
          : <button type="button" className="fv-send" disabled={submit.isPending} onClick={onSend}>{submit.isPending ? '…' : t('mc.form.send')}</button>}
      </div>
    </>,
  )
}
