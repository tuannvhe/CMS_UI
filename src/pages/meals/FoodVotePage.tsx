import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Avatar, Button, Skeleton, Tabs } from 'antd'
import { ArrowLeftOutlined, ArrowRightOutlined, CheckCircleFilled, CheckOutlined, ClockCircleOutlined, CoffeeOutlined, FrownFilled, FrownOutlined, MehOutlined, SmileFilled, SmileOutlined, StopOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import dayjs from 'dayjs'
import { FOOD_CATEGORIES, FOOD_SITES, FOOD_TASTES, foodVote, type FoodBallot, type FoodCategory, type FoodSite } from '../../api/foodVote'
import { PageBanner } from '../../components/PageBanner'
import { SqlNotReady } from '../../components/SqlNotReady'
import { useToast } from '../../hooks/useToast'
import { FoodVoteShare } from './FoodVoteShare'
import './foodVote.css'

type Scale = 'sat' | 'qual' | 'div'
/** 7 câu khảo sát (như Google Form cũ): điểm cao = tốt nhất; câu 5 (độ đa dạng) thang 4. */
const QUESTIONS: { n: 1 | 2 | 3 | 4 | 5 | 6 | 7; scale: Scale }[] = [
  { n: 1, scale: 'sat' }, { n: 2, scale: 'sat' }, { n: 3, scale: 'qual' }, { n: 4, scale: 'sat' }, { n: 5, scale: 'div' }, { n: 6, scale: 'qual' }, { n: 7, scale: 'qual' },
]
const VALUES: Record<Scale, number[]> = { sat: [5, 4, 3, 2, 1], qual: [5, 4, 3, 2, 1], div: [4, 3, 2, 1] }
const FACES: Record<number, React.ReactNode> = { 1: <FrownFilled />, 2: <FrownOutlined />, 3: <MehOutlined />, 4: <SmileOutlined />, 5: <SmileFilled /> }
type Answers = { gender?: 'M' | 'F'; taste?: string } & Partial<Record<`q${1 | 2 | 3 | 4 | 5 | 6 | 7}`, number>>

/** Form bình chọn món ăn của nhà máy mình: chọn món yêu thích theo nhóm + khảo sát nhà ăn. Một phiếu mỗi người mỗi tháng; thanh gửi dính đáy hiện tiến độ. */
export default function FoodVotePage() {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { site: siteParam } = useParams()
  // /meals/vote/hy → Hưng Yên, /meals/vote/bn → Bắc Ninh; /meals/vote (không kèm nhà máy) → chuyển tới nhà máy của mình
  const site: FoodSite | undefined = FOOD_SITES.find((s) => s.toLowerCase() === (siteParam ?? '').toLowerCase())
  const goSite = (s: FoodSite) => navigate(`/meals/vote/${s.toLowerCase()}`, { replace: !siteParam })
  const [ans, setAns] = useState<Answers>({})
  const [picked, setPicked] = useState<Partial<Record<FoodCategory, number[]>>>({})
  const [favorite, setFavorite] = useState('')
  const [improve, setImprove] = useState('')
  const [tried, setTried] = useState(false)
  const [step, setStep] = useState(0)
  const root = useRef<HTMLDivElement>(null)

  const q = useQuery({ queryKey: ['food-vote', 'form', site], queryFn: () => foodVote.form(site), retry: false })
  const errOf = (e: unknown) => {
    const d = axios.isAxiosError(e) ? e.response?.data : undefined
    return { key: (d?.detail ?? d?.title ?? '') as string, status: axios.isAxiosError(e) ? e.response?.status : undefined }
  }
  const submit = useMutation({
    mutationFn: (b: FoodBallot) => foodVote.submit(b),
    onSuccess: () => { toast.success(t('fv.sent')); qc.invalidateQueries({ queryKey: ['food-vote'] }); window.scrollTo({ top: 0, behavior: 'smooth' }) },
    onError: (e) => toast.error(t(`fv.err.${errOf(e).key}`, { defaultValue: t('fv.err.generic') })),
  })

  const f = q.data
  const err = q.isError ? errOf(q.error) : null
  // mở link của nhà máy không phải của mình: hỏi nhà máy của mình để chỉ đường sang
  const wrongSite = err?.status === 403 && err.key === 'wrong_site'
  const own = useQuery({ queryKey: ['food-vote', 'form', 'own'], queryFn: () => foodVote.form(), enabled: wrongSite, retry: false })
  useEffect(() => { if (!siteParam && f) goSite(f.site) }, [siteParam, f]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPicked({}) }, [f?.site])   // đổi nhà máy: món đã chọn của nhà máy trước không còn hợp lệ
  const month = f?.poll ? `${f.poll.month.slice(4)}/${f.poll.month.slice(0, 4)}` : dayjs().format('MM/YYYY')
  const required = ['gender', 'q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'taste'] as const
  const done = required.filter((k) => ans[k] !== undefined).length
  const pickedCount = useMemo(() => Object.values(picked).reduce((s, v) => s + (v?.length ?? 0), 0), [picked])
  const percent = Math.round((100 * done) / required.length)

  const banner = (
    <PageBanner
      avatar={<Avatar size={56} icon={<CoffeeOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
      title={t('fv.title')}
      subtitle={f ? t('fv.subtitle', { site: t(`fv.site.${f.site}`), month }) : t('nav.foodVoteDesc')}
      chips={f?.poll ? [t('fv.deadline', { d: dayjs(f.poll.closeAt).format('DD/MM/YYYY') })] : undefined}
      extra={<FoodVoteShare site={f?.site ?? site ?? 'HY'} />}
    />
  )
  // Hai tab nhà máy, mỗi tab một link riêng (/meals/vote/hy, /meals/vote/bn)
  const activeSite = f?.site ?? site ?? own.data?.site
  const tabs = (
    <Tabs className="fv-tabs" size="large" activeKey={activeSite} onChange={(k) => goSite(k as FoodSite)}
      items={(['HY', 'BN'] as FoodSite[]).map((s) => ({ key: s, label: t(`fv.site.${s}`), disabled: !!f && !f.sites.includes(s) }))} />
  )
  const shell = (children: React.ReactNode) => <div className="page wide fv" ref={root}>{banner}{tabs}{children}</div>

  if (err?.key === 'table_missing' || err?.status === 503) return shell(<SqlNotReady title={t('fv.notReady')} onRetry={() => q.refetch()} loading={q.isFetching} />)
  if (wrongSite) {
    const mine = own.data?.site
    return shell(
      <Alert type="warning" showIcon style={{ borderRadius: 14 }} message={t('fv.wrongSiteTitle', { site: t(`fv.site.${site ?? 'HY'}`) })}
        description={mine ? t('fv.wrongSite', { mine: t(`fv.site.${mine}`) }) : undefined}
        action={mine ? <Button type="primary" onClick={() => goSite(mine)}>{t('fv.goMine', { mine: t(`fv.site.${mine}`) })}</Button> : undefined} />,
    )
  }
  if (q.isLoading || (!siteParam && !!f)) return shell(<Skeleton active paragraph={{ rows: 8 }} />)
  if (!f) return shell(<Alert type="error" showIcon message={t('fv.err.generic')} />)

  const state = f.voted ? 'voted' : f.open ? 'open' : f.poll && (f.poll.status === 'closed' || dayjs(f.now).isAfter(dayjs(f.poll.closeAt))) ? 'closed' : 'notOpen'

  if (state !== 'open') {
    const [cls, icon, title, sub] = state === 'voted' ? ['ok', <CheckCircleFilled key="i" />, t('fv.votedTitle'), t('fv.voted')]
      : state === 'closed' ? ['warn', <StopOutlined key="i" />, t('fv.closedTitle'), t('fv.closed')]
      : ['', <ClockCircleOutlined key="i" />, t('fv.notOpenTitle'), t('fv.notOpen')]
    return shell(<><div className={`fv-state ${cls}`}><span className="fv-state-ic">{icon}</span><div><b>{title}</b><span>{sub}</span></div></div></>)
  }

  const toggle = (c: FoodCategory, id: number) => setPicked((p) => {
    const cur = p[c] ?? []
    if (cur.includes(id)) return { ...p, [c]: cur.filter((x) => x !== id) }
    return cur.length >= f.maxPerCategory ? p : { ...p, [c]: [...cur, id] }
  })
  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setAns((a) => ({ ...a, [k]: v }))
  const missing = (k: (typeof required)[number]) => tried && ans[k] === undefined

  const go = (n: number) => { setStep(n); root.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  /** Kiểm đủ các câu bắt buộc; thiếu thì quay về bước khảo sát, báo đỏ câu thiếu và cuộn tới đó. */
  const firstMissing = () => required.find((k) => ans[k] === undefined)
  const complain = (first: (typeof required)[number]) => {
    setTried(true); toast.error(t('fv.needAll')); setStep(1)
    window.setTimeout(() => root.current?.querySelector(`[data-key="${first}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60)
  }
  const onNext = () => {
    if (step === 1) { const m = firstMissing(); if (m) return complain(m) }
    go(Math.min(2, step + 1))
  }
  const onSend = () => {
    const first = firstMissing()
    if (first) return complain(first)
    submit.mutate({
      site: f.site, gender: ans.gender!, q1: ans.q1!, q2: ans.q2!, q3: ans.q3!, q4: ans.q4!, q5: ans.q5!, q6: ans.q6!, q7: ans.q7!, taste: ans.taste!,
      favorite: favorite.trim() || undefined, improve: improve.trim() || undefined, dishIds: FOOD_CATEGORIES.flatMap((c) => picked[c] ?? []),
    })
  }

  const Opt = ({ on, onClick, s, children }: { on: boolean; onClick: () => void; s?: number; children: React.ReactNode }) => (
    <button type="button" className={`fv-opt${on ? ' on' : ''}`} data-s={s} aria-pressed={on} onClick={onClick}>{children}</button>
  )
  const dishCats = FOOD_CATEGORIES.filter((c) => f.dishes.some((d) => d.category === c))

  const Scale = ({ k, scale }: { k: `q${1 | 2 | 3 | 4 | 5 | 6 | 7}`; scale: Scale }) => {
    const vals = VALUES[scale]
    const cur = ans[k]
    return (
      <>
        <div className={`fv-opts fv-scale n${vals.length}`} role="radiogroup">
          {vals.map((v) => (
            <button type="button" key={v} role="radio" aria-checked={cur === v} className={`fv-opt${cur === v ? ' on' : ''}`} data-s={v} onClick={() => set(k, v)}>
              <em aria-hidden>{FACES[Math.max(1, Math.min(5, scale === 'div' ? v + 1 : v))]}</em><b>{v}</b><span>{t(`fv.${scale}.${v}`)}</span>
            </button>
          ))}
        </div>
        <div className={`fv-picked${cur === undefined ? ' hint' : ''}`} aria-live="polite">{cur !== undefined ? `${cur} · ${t(`fv.${scale}.${cur}`)}` : `${vals[0]} = ${t(`fv.${scale}.${vals[0]}`)}  ·  1 = ${t(`fv.${scale}.1`)}`}</div>
      </>
    )
  }
  const sec = (n: number, title: string, hint: string, meta?: React.ReactNode) => (
    <div className="fv-sec-h"><span className="fv-num">{n}</span><div><h3>{title}</h3><p>{hint}</p></div>{meta && <span className="fv-sec-meta">{meta}</span>}</div>
  )

  return shell(
    <>
      {!f.voted && f.open && <div className="fv-lock-note" role="status"><ClockCircleOutlined /> {t('fv.lockNote')}</div>}
      {step === 0 && <p className="fv-lead">{t('fv.intro')} {f && f.sites.length > 1 && <b>{t('fv.siteHint')}</b>}</p>}
      <ol className="fv-steps" aria-label="steps">
        {[t('fv.secDishes'), t('fv.secSurvey'), t('fv.favoriteTitle')].map((label, i) => (
          <li key={i} className={i === step ? 'cur' : i < step ? 'done' : ''}>
            <button type="button" disabled={i > step} onClick={() => go(i)} aria-current={i === step ? 'step' : undefined}>
              <b>{i < step ? <CheckOutlined /> : i + 1}</b><span className="lb">{label}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="fv-flow">
        {step === 0 && <section className="fv-card fv-sec" aria-label={t('fv.secDishes')}>
          {sec(1, t('fv.secDishes'), t('fv.secDishesHint', { n: f.maxPerCategory }), t('fv.totalPicked', { n: pickedCount }))}
          {dishCats.length === 0 && <Alert type="warning" showIcon message={t('fv.noDishes')} />}
          <div className="fv-cats">
            {dishCats.map((c) => {
              const cur = picked[c] ?? []
              const full = cur.length >= f.maxPerCategory
              return (
                <div key={c} className="fv-cat">
                  <div className="fv-cat-h">
                    {t(`fv.cat.${c}`)}<span className={`fv-count${full ? ' full' : ''}`}>{cur.length}/{f.maxPerCategory}</span>
                  </div>
                  <div className="fv-chips">
                    {f.dishes.filter((d) => d.category === c).map((d) => {
                      const on = cur.includes(d.id)
                      return (
                        <button type="button" key={d.id} className={`fv-chip${on ? ' on' : ''}`} aria-pressed={on} disabled={full && !on} onClick={() => toggle(c, d.id)}>
                          <span className="fv-tick"><CheckOutlined /></span>{d.name}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </section>}

        {step === 1 && <section className="fv-card fv-sec" aria-label={t('fv.secSurvey')}>
          {sec(2, t('fv.secSurvey'), t('fv.surveyHint'), `${done}/${required.length}`)}
          <div className={`fv-q fv-q-row${missing('gender') ? ' missing' : ''}`} data-key="gender">
            <div className="fv-qt">{t('fv.gender')} *</div>
            <div className="fv-opts two"><Opt on={ans.gender === 'M'} onClick={() => set('gender', 'M')}>{t('fv.male')}</Opt><Opt on={ans.gender === 'F'} onClick={() => set('gender', 'F')}>{t('fv.female')}</Opt></div>
          </div>
          {QUESTIONS.map(({ n, scale }) => {
            const key = `q${n}` as const
            return (
              <div key={n} className={`fv-q${missing(key) ? ' missing' : ''}`} data-key={key}>
                <div className="fv-qt"><i>{n}</i>{t(`fv.q.${n}`)} *</div>
                <Scale k={key} scale={scale} />
              </div>
            )
          })}
          <div className={`fv-q fv-q-row${missing('taste') ? ' missing' : ''}`} data-key="taste">
            <div className="fv-qt"><i>8</i>{t('fv.tasteQ')} *</div>
            <div className="fv-opts t4">{FOOD_TASTES.map((k) => <Opt key={k} on={ans.taste === k} onClick={() => set('taste', k)}>{t(`fv.taste.${k}`)}</Opt>)}</div>
          </div>
        </section>}

        {step === 2 && <section className="fv-card fv-sec" aria-label={t('fv.favoriteTitle')}>
          {sec(3, t('fv.favoriteTitle'), t('fv.optional'))}
          <div className="fv-q fv-q-row">
            <div className="fv-qt">{t('fv.favorite')}</div>
            <textarea className="fv-area" maxLength={500} value={favorite} onChange={(e) => setFavorite(e.target.value)} aria-label={t('fv.favorite')} />
          </div>
          <div className="fv-q fv-q-row">
            <div className="fv-qt">{t('fv.improve')}</div>
            <textarea className="fv-area" maxLength={1000} value={improve} onChange={(e) => setImprove(e.target.value)} aria-label={t('fv.improve')} />
          </div>
        </section>}
      </div>

      <div className="fv-bar">
        <div className="fv-prog">
          <small>{t('fv.progress', { done, total: required.length, dishes: pickedCount })}</small>
          <div className="fv-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><div className="fv-fill" style={{ width: `${percent}%` }} /></div>
        </div>
        {step > 0 && <button type="button" className="fv-back" onClick={() => go(step - 1)}><ArrowLeftOutlined /> <span className="lb">{t('fv.back')}</span></button>}
        {step < 2
          ? <button type="button" className="fv-send" onClick={onNext}><span>{t('fv.next')}</span> <ArrowRightOutlined /></button>
          : <button type="button" className="fv-send" disabled={submit.isPending} onClick={onSend}>{submit.isPending ? '…' : t('fv.send')}</button>}
      </div>
    </>,
  )
}
