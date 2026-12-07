import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from 'antd'
import { CheckOutlined, EditOutlined, FullscreenExitOutlined, FullscreenOutlined, LeftOutlined, MinusOutlined, PlusOutlined, RightOutlined, UnorderedListOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import type { OjtDay, OjtDetail, OjtReview } from '../../api/ojt'
import { ojtLocale } from './OjtDayCard'
import { OjtAvatar, useOjtAvatars } from './OjtCommon'
import { looksVietnamese, mostlyVietnamese } from './OjtNotebook'
import './ojt-book.css'

const monday = (date: string) => { const d = dayjs(date); return d.subtract((d.day() + 6) % 7, 'day').format('YYYY-MM-DD') }

/** Cầu chì chống vòng lặp: một việc chạy quá 40 lần trong 1 giây thì bỏ qua các lần sau (và ghi một dòng lỗi vào Console) thay vì làm treo cả tab. */
const guardLog: Record<string, number[]> = {}
function loopOk(name: string): boolean {
  const now = Date.now()
  const a = (guardLog[name] ??= []).filter((t) => now - t < 1000)
  a.push(now)
  guardLog[name] = a
  if (a.length > 40) { if (a.length === 41) console.error(`[OjtBook] vòng lặp "${name}" bị chặn (>40 lần/giây)`); return false }
  return true
}

interface Block { label?: string; text: string; cls?: string }
type PageDef =
  | { kind: 'cover' }
  | { kind: 'toc' }
  | { kind: 'day'; day: OjtDay; no: number; part: number; parts: number; blocks: Block[]; last: boolean; foot: boolean }
  | { kind: 'review'; week: number; review: OjtReview }
interface WeekEntry { key: string; n: number; page: number; done: number; total: number }

/** Màn hình nhỏ: xem từng trang một thay vì hai trang. */
function useNarrow() {
  const get = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches
  const [n, setN] = useState(get)
  useEffect(() => {
    const m = window.matchMedia('(max-width: 760px)')
    const f = () => setN(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return n
}

export interface BookProps {
  detail: OjtDetail
  /** Có = người xem được viết nhật ký ngay trên trang sổ (nhân viên mới). */
  onSaveLog?: (date: string, v: { content: string; difficulty: string }) => Promise<unknown>
  /** Có = người xem được nhận xét ngay ở khung cuối trang (mentor / trưởng BP). */
  onSaveNote?: (date: string, note: string) => Promise<unknown>
  /** Nhảy tới ngày này (và mở khung viết nếu edit). nonce đổi là nhảy lại. */
  focus?: { date: string; edit?: boolean; nonce: number }
  /** Phần bên trái thanh công cụ (nút quay lại, tên, trạng thái...) để không tốn thêm một hàng. */
  leading?: ReactNode
  /** Chiều cao cố định (vd. "85vh" khi nằm trong modal); không có thì tự chiếm hết phần màn hình còn lại. */
  fixedHeight?: string
}

/** Ô viết dạng trang vở: giấy kẻ dòng, chữ nằm đúng trên dòng, dài tới đâu dòng kẻ kéo dài tới đó (ô tự cao thêm, không có thanh cuộn của ô nhập). */
function Ruled({ value, onChange, maxLength, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; maxLength: number; placeholder?: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => { const el = ref.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px` }, [value])
  return (
    <div className="bk-ruled" onClick={(e) => { if (e.target === e.currentTarget) ref.current?.focus() }}>
      <textarea ref={ref} rows={1} autoFocus={autoFocus} maxLength={maxLength} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

/** Khung viết nhật ký ngay trên trang sổ. */
function DayEditor({ day, onSave, onCancel }: { day: OjtDay; onSave: BookProps['onSaveLog']; onCancel: () => void }) {
  const { t } = useTranslation()
  const [content, setContent] = useState(day.log?.content ?? '')
  const [difficulty, setDifficulty] = useState(day.log?.difficulty ?? '')
  const [busy, setBusy] = useState(false)
  const blocked = mostlyVietnamese(content) || mostlyVietnamese(difficulty)
  const vi = looksVietnamese(content) || looksVietnamese(difficulty)
  const submit = async () => {
    setBusy(true)
    try { await onSave!(day.date, { content: content.trim(), difficulty: difficulty.trim() }); onCancel() } catch { /* màn cha đã báo lỗi */ } finally { setBusy(false) }
  }
  return (
    <div className="bk-editor">
      <label>{t('ojt.content')} <em>*</em></label>
      <Ruled autoFocus maxLength={2000} value={content} placeholder={t('ojt.contentPh')} onChange={setContent} />
      <label className="bk-hard">{t('ojt.difficultyAsk')}</label>
      <Ruled maxLength={1000} value={difficulty} onChange={setDifficulty} />
      <div className={`bk-hint${vi ? ' warn' : ''}`}>{blocked ? t('ojt.viBlocked') : vi ? t('ojt.enBannerWarn') : t('ojt.enBannerText')}</div>
      <div className="bk-actions">
        <Button onClick={onCancel}>{t('ojt.cancel')}</Button>
        <Button type="primary" icon={<CheckOutlined />} loading={busy} disabled={!content.trim() || blocked} onClick={submit}>{t('ojt.save')}</Button>
      </div>
    </div>
  )
}

/** Khung nhận xét của mentor ở cuối trang ngày (nhập được nếu có quyền, không thì chỉ đọc). */
function NoteFoot({ day, onSave }: { day: OjtDay; onSave?: BookProps['onSaveNote'] }) {
  const { t } = useTranslation()
  const saved = day.log?.mentorNote ?? ''
  const [text, setText] = useState(saved)
  const [busy, setBusy] = useState(false)
  useEffect(() => { setText(saved) }, [saved, day.date])
  if (!onSave) return <div className="bk-foot"><label>{t('ojt.mentorNote')}</label>{saved ? <div className="bk-text">{saved}</div> : <div className="bk-text bk-muted">{t('ojt.book.noNote')}</div>}</div>
  const submit = async () => { setBusy(true); try { await onSave(day.date, text) } catch { /* màn cha đã báo lỗi */ } finally { setBusy(false) } }
  return (
    <div className="bk-foot bk-foot-edit">
      <label>{t('ojt.mentorNote')}</label>
      <Ruled maxLength={1000} value={text} placeholder={t('ojt.notePh')} onChange={setText} />
      <Button size="small" type="primary" loading={busy} disabled={text === saved} onClick={submit}>{t('ojt.noteSave')}</Button>
    </div>
  )
}

interface Turn { from: number; to: number; p: number; drag: boolean; auto?: boolean }

/**
 * Sổ OJT dạng sách lật trang: bìa → mục lục → mỗi ngày một trang (chữ dài tự chia sang trang kế, không cuộn) → trang nhận xét tuần.
 * Kéo chuột / vuốt để lật như giở sách thật (thả quá 30% thì lật hẳn), hoặc phím ← →. Viết nhật ký và nhận xét ngay trên trang.
 */
export function OjtBook({ detail, onSaveLog, onSaveNote, focus, leading, fixedHeight }: BookProps) {
  const { t, i18n } = useTranslation()
  const loc = ojtLocale(i18n.language)
  const narrow = useNarrow()
  const today = dayjs().format('YYYY-MM-DD')
  const photos = useOjtAvatars([detail.plan.employeeId])
  const [size, setSize] = useState({ w: 0, h: 0 })
  const stageRef = useRef<HTMLDivElement>(null)
  const mPage = useRef<HTMLDivElement>(null)
  const mBody = useRef<HTMLDivElement>(null)
  const mFoot = useRef<HTMLDivElement>(null)
  const probe = useRef<HTMLDivElement>(null)
  const cache = useRef(new Map<string, { blocks: Block[]; last: boolean }[]>())
  const [layout, setLayout] = useState<{ pages: PageDef[]; weeks: WeekEntry[] } | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [full, setFull] = useState(false)
  const [pg, setPg] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const f = () => setFull(document.fullscreenElement === rootRef.current)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])
  // Sổ chiếm hết phần màn hình còn lại bên dưới vị trí của nó
  useLayoutEffect(() => {
    let raf = 0, last = ''
    const f = () => {
      const el = rootRef.current
      if (!el || !loopOk('height')) return
      let h: string
      if (document.fullscreenElement === el) h = '100vh'
      else if (fixedHeight) h = fixedHeight
      else {
        const top = Math.max(0, el.getBoundingClientRect().top)
        const vh = window.visualViewport?.height ?? window.innerHeight
        h = `${Math.max(460, Math.floor(vh - top - 12))}px`
      }
      if (h !== last) { last = h; el.style.height = h }   // chỉ ghi khi đổi, tránh kéo theo vòng đo lại
    }
    const sched = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(f) }
    f()
    const timers = [100, 300, 800, 1500].map((ms) => window.setTimeout(f, ms))
    window.addEventListener('resize', sched)
    window.addEventListener('scroll', sched, true)
    window.visualViewport?.addEventListener('resize', sched)
    document.addEventListener('fullscreenchange', f)
    return () => {
      cancelAnimationFrame(raf); timers.forEach(window.clearTimeout)
      window.removeEventListener('resize', sched); window.removeEventListener('scroll', sched, true)
      window.visualViewport?.removeEventListener('resize', sched)
      document.removeEventListener('fullscreenchange', f)
    }
  }, [fixedHeight])
  // Cỡ sổ vừa khít khu vực nền (tỉ lệ cố định), sau đó nhân với mức phóng to
  useLayoutEffect(() => {
    const el = sceneRef.current
    if (!el) return
    const read = () => {
      if (!loopOk('fit')) return
      const padX = narrow ? 6 : el.clientWidth < 1000 ? 64 : 120, padY = narrow ? 56 : 34   // màn rộng chừa chỗ cho đồ vật trên mặt bàn
      const aw = el.clientWidth - 2 * padX, ah = el.clientHeight - 2 * padY
      const ratio = narrow ? 0.72 : Math.min(1.9, Math.max(1.42, aw / Math.max(1, ah)))
      const w = Math.max(200, Math.floor(Math.min(aw, ah * ratio))), h = Math.floor(w / ratio)
      setFit((p) => (p.w === w && p.h === h ? p : { w, h }))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [narrow])
  const toggleFull = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void rootRef.current?.requestFullscreen?.() }

  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const read = () => { if (!loopOk('size')) return; const r = el.getBoundingClientRect(); const w = Math.round(narrow ? r.width : r.width / 2); const h = Math.round(r.height); setSize((s) => (s.w === w && s.h === h ? s : { w, h })) }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [narrow])

  // Chia nhật ký từng ngày thành các trang vừa khung (đo bằng một trang ẩn cùng kích thước và kiểu chữ)
  useLayoutEffect(() => {
    const body = mBody.current, foot = mFoot.current, pr = probe.current
    if (!body || !foot || !pr || size.w === 0) return
    if (!loopOk('layout')) return
    const capLast = body.clientHeight
    const fcs = getComputedStyle(foot)
    const footH = foot.offsetHeight + parseFloat(fcs.marginTop || '0')
    const capFull = capLast + footH
    pr.style.width = `${body.clientWidth}px`
    const fits = (blocks: Block[], cap: number) => {
      pr.textContent = ''
      for (const b of blocks) {
        if (b.label) { const l = document.createElement('label'); l.className = b.cls ?? ''; l.textContent = b.label; pr.appendChild(l) }
        const d = document.createElement('div'); d.className = 'bk-text'; d.textContent = b.text; pr.appendChild(d)
      }
      return pr.offsetHeight <= cap + 1
    }
    // lấy nhiều nhất có thể vào một trang cao `cap`; trả về [phần vừa, phần còn lại]
    const take = (rem: Block[], cap: number): [Block[], Block[]] => {
      const cur: Block[] = []
      const rest = [...rem]
      while (rest.length) {
        const b = rest[0]
        if (fits([...cur, b], cap)) { cur.push(b); rest.shift(); continue }
        const tok = b.text.split(/(\s+)/)
        let lo = 0, hi = tok.length
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (fits([...cur, { ...b, text: tok.slice(0, mid).join('') }], cap)) lo = mid; else hi = mid - 1 }
        if (lo === 0 && cur.length === 0) lo = Math.min(tok.length, 2)   // một từ dài hơn cả trang: vẫn phải đặt
        if (lo > 0) { cur.push({ ...b, text: tok.slice(0, lo).join('').trimEnd() }); rest[0] = { ...b, label: undefined, text: tok.slice(lo).join('').trimStart() }; if (!rest[0].text) rest.shift() }
        break
      }
      return [cur, rest]
    }
    const chunk = (blocks: Block[], hasFoot: boolean): { blocks: Block[]; last: boolean }[] => {
      const key = `${capLast}|${capFull}|${body.clientWidth}|${hasFoot}|${blocks.map((x) => `${x.label}\u0001${x.text}`).join('\u0002')}`
      const hit = cache.current.get(key)
      if (hit) return hit
      const out: { blocks: Block[]; last: boolean }[] = []
      let rem = blocks
      const lastCap = hasFoot ? capLast : capFull
      for (let guard = 0; guard < 60; guard++) {
        if (rem.length === 0 || fits(rem, lastCap)) { out.push({ blocks: rem, last: true }); break }
        const cap = fits(rem, capFull) ? lastCap : capFull   // vừa trang đầy nhưng không chừa chỗ cho khung nhận xét: ép bớt để phần cuối sang trang sau
        const [cur, rest] = take(rem, cap)
        out.push({ blocks: cur, last: false })
        rem = rest
      }
      cache.current.set(key, out)
      return out
    }

    const days = [...detail.days].filter((d) => d.date <= today && (d.log || d.onLeave || d.date < today || (d.canWrite && !!onSaveLog))).sort((a, b) => a.date.localeCompare(b.date))
    const startKey = monday(detail.plan.startDate)
    const reviewOf = (k: string) => detail.reviews?.find((r) => r.kind === 'week' && r.periodStart === k)
    const pages: PageDef[] = [{ kind: 'cover' }, { kind: 'toc' }]
    const weeks: WeekEntry[] = []
    let no = 0
    for (const k of [...new Set(days.map((d) => monday(d.date)))]) {
      const n = Math.round(dayjs(k).diff(dayjs(startKey), 'day') / 7) + 1
      const ds = days.filter((d) => monday(d.date) === k)
      weeks.push({ key: k, n, page: pages.length, done: ds.filter((d) => d.log).length, total: ds.length })
      for (const day of ds) {
        no++
        const blocks: Block[] = []
        if (day.log) {
          blocks.push({ label: t('ojt.blockDid'), text: day.log.content })
          if (day.log.difficulty) blocks.push({ label: t('ojt.blockHard'), text: day.log.difficulty, cls: 'bk-hard' })
        }
        const foot = !!day.log   // mỗi trang ngày có sẵn khung nhận xét
        const parts = chunk(blocks, foot)
        parts.forEach((p, i) => pages.push({ kind: 'day', day, no, part: i, parts: parts.length, blocks: p.blocks, last: p.last, foot: foot && p.last }))
      }
      const rv = reviewOf(k)
      if (rv && (rv.comment || rv.avg != null)) pages.push({ kind: 'review', week: n, review: rv })
    }
    setLayout({ pages, weeks })
  }, [detail, size.w, size.h, narrow, today, i18n.language, onSaveNote, onSaveLog, t])

  const pages = layout?.pages ?? [{ kind: 'cover' } as PageDef]
  const weeks = layout?.weeks ?? []
  const total = pages.length
  // narrow: pos = chỉ số trang; rộng: pos = lần mở sách (0 = bìa, s ≥ 1: trang 2s-1 bên trái, 2s bên phải)
  const last = narrow ? total - 1 : Math.floor(total / 2)
  const [pos, setPos] = useState(0)
  const [turn, setTurn] = useState<Turn | null>(null)
  const cur = Math.min(pos, last)
  const slots = useCallback((p: number): [number | null, number | null] => {
    if (narrow) return [null, p < total ? p : null]
    const l = 2 * p - 1, r = 2 * p
    return [l >= 1 && l < total ? l : null, r < total ? r : null]
  }, [narrow, total])
  const pageToPos = (i: number) => (narrow ? i : Math.ceil(i / 2))

  useEffect(() => { setPos(0); setTurn(null) }, [narrow, detail.plan.id])
  const queued = useRef<number | null>(null)
  const goRef = useRef<(to: number) => void>(() => {})
  const commit = (to: number) => {
    setPos(Math.max(0, Math.min(last, to))); setTurn(null)
    const q = queued.current
    queued.current = null
    if (q !== null) window.setTimeout(() => goRef.current(q), 0)
  }
  const go = useCallback((to: number) => {
    const target = Math.max(0, Math.min(last, to))
    autoOpen.current.on = false
    if (turn) { queued.current = target; return }   // đang lật: xếp hàng, lật xong sẽ lật tiếp
    if (target === cur) return
    setTurn({ from: cur, to: target, p: 0, drag: false, auto: true })   // p chuyển 0 → 1 trong useLayoutEffect bên dưới để chắc chắn có hiệu ứng
  }, [turn, cur, last])
  const leafRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!turn || turn.drag) return
    if (turn.auto && turn.p === 0) {
      void leafRef.current?.getBoundingClientRect()   // ép trình duyệt tính kiểu ban đầu rồi mới đổi sang p = 1 thì transition mới chạy
      const id = requestAnimationFrame(() => setTurn((x) => (x && x.auto && x.p === 0 ? { ...x, p: 1 } : x)))
      return () => cancelAnimationFrame(id)
    }
    // phòng khi trình duyệt không bắn transitionend: tự chốt sau 0,9 giây
    const id = window.setTimeout(() => { if (turn.p >= 1) commit(turn.to); else setTurn(null) }, 1200)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn])
  goRef.current = go
  // phòng khi mất sự kiện thả chuột (thả ngoài cửa sổ) khi đang kéo: sau 5 giây không động đậy thì huỷ
  useEffect(() => {
    if (!turn?.drag) return
    const id = window.setTimeout(() => setTurn(null), 5000)
    return () => window.clearTimeout(id)
  }, [turn])
  const goPage = (i: number) => go(pageToPos(i))
  const onLeafEnd = (e: React.TransitionEvent) => {
    if (e.target !== e.currentTarget || e.propertyName !== 'transform' || !turn || turn.drag) return
    if (turn.p >= 1) commit(turn.to); else if (turn.p <= 0) setTurn(null)
  }

  // Nhảy tới ngày được yêu cầu (bấm ở dải "viết bù", nút Viết hôm nay, ...)
  const lastNonce = useRef<number | null>(null)
  useEffect(() => {
    if (!focus || !layout || lastNonce.current === focus.nonce) return
    lastNonce.current = focus.nonce
    const i = layout.pages.findIndex((p) => p.kind === 'day' && p.day.date === focus.date && p.part === 0)
    if (i < 0) return
    setPos(pageToPos(i)); setTurn(null)
    if (focus.edit && onSaveLog) setEditing(focus.date)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, layout])

  // Mở sổ đúng chỗ đang cần: mentor → ngày đầu tiên chưa nhận xét (không còn thì ngày viết gần nhất); nhân viên → trang hôm nay (không có thì ngày gần nhất).
  // Nhớ theo NGÀY và đặt lại vị trí mỗi khi chia trang lại, cho tới khi người dùng tự lật.
  const autoOpen = useRef<{ plan: number; date: string | null; foot: boolean; on: boolean }>({ plan: -1, date: null, foot: false, on: false })
  useEffect(() => {
    if (!layout) return
    const ao = autoOpen.current
    if (ao.plan !== detail.plan.id) {
      ao.plan = detail.plan.id; ao.on = !focus; ao.date = null
      const days = layout.pages.filter((p): p is Extract<PageDef, { kind: 'day' }> => p.kind === 'day' && p.foot)
      if (onSaveNote) {
        const todo = days.find((p) => p.day.log && !p.day.log.mentorNote)
        const lastWritten = [...days].reverse().find((p) => p.day.log)
        ao.date = (todo ?? lastWritten)?.day.date ?? null; ao.foot = true
      } else {
        const all = layout.pages.filter((p): p is Extract<PageDef, { kind: 'day' }> => p.kind === 'day' && p.part === 0)
        ao.date = (all.find((p) => p.day.date === today) ?? all[all.length - 1])?.day.date ?? null; ao.foot = false
      }
    }
    if (!ao.on || !ao.date) return
    const i = layout.pages.findIndex((p) => p.kind === 'day' && p.day.date === ao.date && (ao.foot ? p.foot : p.part === 0))
    if (i > 0) { setPos(pageToPos(i)); setTurn(null) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout])

  // Kéo chuột / vuốt để lật
  const drag = useRef<{ x0: number; started: boolean; moved: boolean } | null>(null)
  const pRef = useRef(0)
  const shadeRef = useRef<HTMLElement>(null)
  const geom = useRef<{ angleOf: (p: number) => number; shiftAt: (p: number) => number } | null>(null)
  const dragState = useRef({ cur, last, narrow, total })
  dragState.current = { cur, last, narrow, total }
  const onPointerDown = (e: React.PointerEvent) => {
    if (turn || (e.pointerType === 'mouse' && e.button !== 0)) return
    if ((e.target as HTMLElement).closest('textarea,input,.ant-btn,.bk-toc button,.bk-editor,.bk-foot')) return
    const d = { x0: e.clientX, started: false, moved: false }
    drag.current = d
    e.preventDefault()   // không cho trình duyệt bôi chọn chữ / kéo thả gốc khi đang lật (dễ làm mất sự kiện thả chuột)
    const stop = (ev: Event) => ev.preventDefault()
    document.addEventListener('selectstart', stop); document.addEventListener('dragstart', stop)
    const width = stageRef.current?.getBoundingClientRect().width ?? 800
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - d.x0
      if (!d.started) {
        if (Math.abs(dx) < 8) return
        const to = dragState.current.cur + (dx < 0 ? 1 : -1)
        if (to < 0 || to > dragState.current.last) return
        d.started = true; d.moved = true
        autoOpen.current.on = false
        pRef.current = 0
        setTurn({ from: dragState.current.cur, to, p: 0, drag: true })
      }
      // khi kéo chỉ chỉnh style trực tiếp, không render lại cả sổ cho mỗi lần chuột nhích
      const p = Math.max(0, Math.min(1, Math.abs(dx) / (dragState.current.narrow ? width * 0.85 : width * 0.5)))
      pRef.current = p
      const g = geom.current
      if (g) {
        if (leafRef.current) leafRef.current.style.transform = `rotateY(${g.angleOf(p)}deg)`
        if (shadeRef.current) shadeRef.current.style.opacity = String(Math.sin(Math.PI * p) * 0.55)
        if (stageRef.current) stageRef.current.style.transform = `translateX(${g.shiftAt(p)}%)`
      }
    }
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up)
      document.removeEventListener('selectstart', stop); document.removeEventListener('dragstart', stop); window.removeEventListener('blur', cancelAll)
      if (!d.started && Math.abs(ev.clientX - d.x0) < 6) {
        const r = stageRef.current?.getBoundingClientRect()
        if (r) { const rel = (ev.clientX - r.left) / r.width; const { narrow: nr } = dragState.current; go(dragState.current.cur + (rel < (nr ? 0.3 : 0.5) ? -1 : 1)) }
      }
      if (d.started) {
        const pr = pRef.current
        const fin = pr > 0.3 ? 1 : 0
        setTurn((x) => (x ? { ...x, p: pr } : x))   // đưa state về đúng vị trí đang kéo
        window.setTimeout(() => {
          if (fin === pr) { if (fin === 1) setTurn((x) => { if (x) queueMicrotask(() => commit(x.to)); return x }); else setTurn(null) }
          else setTurn((x) => (x ? { ...x, drag: false, p: fin } : x))
        }, 0)
      }
      setTimeout(() => { drag.current = null }, 0)
    }
    const cancelAll = () => up({ clientX: d.x0 } as PointerEvent)   // mất tiêu điểm cửa sổ giữa lúc kéo: thả luôn
    window.addEventListener('blur', cancelAll)
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
  }
  const edgeClick = (n: number) => { if (drag.current?.moved) return; go(cur + n) }
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('textarea,input')) return
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1) } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1) }
  }

  const fmt = (d: string, f: string) => dayjs(d).locale(loc).format(f)

  const renderDay = (p: Extract<PageDef, { kind: 'day' }>, num: ReactNode, measure = false): ReactNode => {
    const day = p.day, log = day.log
    const state = log ? 'done' : day.onLeave ? 'leave' : day.date === today ? 'today' : 'miss'
    const isEditing = !measure && editing === day.date && p.part === 0 && !!onSaveLog
    return (
      <div className={`bk-page bk-paper bk-day bk-${state}`}>
        <header className="bk-day-head">
          <div className="bk-date"><small>{fmt(day.date, 'ddd')}</small><b>{fmt(day.date, 'DD')}</b><span>{fmt(day.date, 'MM/YYYY')}</span></div>
          <div className="bk-day-meta">
            <b>{t('ojt.book.dayNo', { n: p.no })}{p.parts > 1 ? ` · ${p.part + 1}/${p.parts}` : ''}</b>
            <span className={`bk-tag ${state}`}>{state === 'done' ? t('ojt.written') : state === 'leave' ? t('ojt.onLeave') : state === 'today' ? t('ojt.today') : t('ojt.missing')}</span>
          </div>
          {onSaveLog && day.canWrite && !day.onLeave && p.part === 0 && !isEditing && (
            <Button className="bk-write" type={log ? 'default' : 'primary'} icon={<EditOutlined />} onClick={() => setEditing(day.date)}>{log ? t('ojt.edit') : t('ojt.writeToday')}</Button>
          )}
        </header>
        <div className="bk-body">
          {isEditing ? <DayEditor day={day} onSave={onSaveLog} onCancel={() => setEditing(null)} /> : (
            p.blocks.length ? p.blocks.map((b, i) => <div key={i}>{b.label && <label className={b.cls}>{b.label}</label>}<div className="bk-text">{b.text}</div></div>)
              : <p className="bk-empty">{state === 'leave' ? t('ojt.todayLeave') : state === 'today' ? t('ojt.book.writeHint') : t('ojt.book.noEntry')}</p>
          )}
        </div>
        {measure ? <div className="bk-foot" ref={mFoot} /> : p.foot && !isEditing && <NoteFoot day={day} onSave={onSaveNote} />}
        {num}
      </div>
    )
  }

  const renderPage = (i: number | null): ReactNode => {
    if (i == null || !pages[i]) return <div className="bk-page bk-blank" />
    const p = pages[i]
    const num = <span className={`bk-num ${i % 2 ? 'odd' : 'even'}`}>{i + 1}</span>
    if (p.kind === 'cover') {
      return (
        <div className="bk-page bk-cover">
          <i className="bk-cover-rings" aria-hidden />
          <div className="bk-cover-in">
            <small>{t('ojt.book.coverTop')}</small>
            <h2>{t('ojt.book.coverTitle')}</h2>
            <i className="bk-rule" />
            <div className="bk-label" style={{ ['--ph' as string]: `${Math.round(Math.max(54, Math.min(88, size.w * 0.15)))}px` }}>
              <span className="bk-label-photo"><OjtAvatar name={detail.plan.employeeName} src={photos[detail.plan.employeeId]} size={Math.round(Math.max(54, Math.min(88, size.w * 0.15)))} /></span>
              <b className="bk-label-name">{detail.plan.employeeName ?? detail.plan.employeeId}</b>
              <dl>
                <div><dt>{t('ojt.book.lblId')}</dt><dd>{detail.plan.employeeId}</dd></div>
                {detail.plan.department && <div><dt>{t('ojt.book.lblDept')}</dt><dd>{detail.plan.department}</dd></div>}
                <div><dt>{t('ojt.book.lblTime')}</dt><dd>{fmt(detail.plan.startDate, 'DD/MM/YYYY')} → {fmt(detail.plan.endDate, 'DD/MM/YYYY')}</dd></div>
                {detail.plan.mentorName && <div><dt>{t('ojt.book.lblMentor')}</dt><dd>{detail.plan.mentorName}</dd></div>}
              </dl>
            </div>
            <span className="bk-cover-hint">{t('ojt.book.dragHint')}</span>
          </div>
        </div>
      )
    }
    if (p.kind === 'toc') {
      return (
        <div className="bk-page bk-paper">
          <h3 className="bk-h">{t('ojt.book.toc')}</h3>
          {weeks.length === 0 ? <p className="bk-empty">{t('ojt.book.empty')}</p> : (
            <ol className="bk-toc">
              {weeks.map((w) => (
                <li key={w.key}>
                  <button type="button" onClick={() => goPage(w.page)}>
                    <b>{t('ojt.weekN', { n: w.n })}</b>
                    <span>{fmt(w.key, 'DD/MM')} – {fmt(dayjs(w.key).add(5, 'day').format('YYYY-MM-DD'), 'DD/MM')} · {w.done}/{w.total}</span>
                    <i />
                    <em>{w.page}</em>
                  </button>
                </li>
              ))}
            </ol>
          )}
          {num}
        </div>
      )
    }
    if (p.kind === 'review') {
      const r = p.review
      return (
        <div className="bk-page bk-paper bk-review">
          <h3 className="bk-h">{t('ojt.book.reviewTitle', { n: p.week })}</h3>
          {r.avg != null && <div className="bk-avg"><b>{r.avg.toFixed(1)}</b><span>/5</span></div>}
          {r.comment && <div className="bk-text">{r.comment}</div>}
          {r.byName && <p className="bk-sign">— {r.byName}</p>}
          {num}
        </div>
      )
    }
    return renderDay(p, num)
  }

  const [L, R] = slots(cur)
  let baseL = L, baseR = R
  let leaf: { front: number | null; back: number | null; mode: 'fwd' | 'back' | 'one'; rev: boolean } | null = null
  if (turn) {
    const f = slots(turn.from), tt = slots(turn.to)
    const fwd = turn.to > turn.from
    if (narrow) { baseR = fwd ? tt[1] : f[1]; leaf = { front: fwd ? f[1] : tt[1], back: null, mode: 'one', rev: !fwd } }
    else if (fwd) { baseL = f[0]; baseR = tt[1]; leaf = { front: f[1], back: tt[0], mode: 'fwd', rev: false } }
    else { baseL = tt[0]; baseR = f[1]; leaf = { front: f[0], back: tt[1], mode: 'back', rev: false } }
  }
  const angle = !turn || !leaf ? 0 : leaf.mode === 'back' ? 180 * turn.p : leaf.rev ? -180 * (1 - turn.p) : -180 * turn.p
  const shownPos = turn && turn.p >= 0.5 ? turn.to : cur
  const atCover = !narrow && cur === 0 && !turn
  const sample = { kind: 'day', day: { date: today, log: null, canWrite: false, onLeave: false }, no: 1, part: 0, parts: 1, blocks: [], last: true, foot: true } as PageDef

  const curPage = (() => { const sl = slots(shownPos); return (sl[0] ?? sl[1] ?? 0) + 1 })()
  const jumpInput = () => { const n = parseInt(pg ?? '', 10); setPg(null); if (!Number.isNaN(n)) goPage(Math.max(1, Math.min(total, n)) - 1) }
  const shiftOf = (p: number) => (!narrow && p === 0 ? -25 : 0)
  const shift = turn ? shiftOf(turn.from) + (shiftOf(turn.to) - shiftOf(turn.from)) * turn.p : shiftOf(cur)
  geom.current = turn && leaf
    ? { angleOf: (q) => (leaf.mode === 'back' ? 180 * q : leaf.rev ? -180 * (1 - q) : -180 * q), shiftAt: (q) => shiftOf(turn.from) + (shiftOf(turn.to) - shiftOf(turn.from)) * q }
    : null
  const fs = `${Math.max(10.5, Math.min(14, size.w / 52))}px`

  return (
    <div className={`bk-root${full ? ' is-full' : ''}`} ref={rootRef} tabIndex={0} onKeyDown={onKey}>
      <div className="bk-toolbar">
        <div className="bk-lead">{leading}</div>
        <div className="bk-pager">
          <button type="button" aria-label={t('ojt.book.prev')} disabled={cur <= 0} onClick={() => go(cur - 1)}><LeftOutlined /></button>
          <label className="bk-pg-box">
            <input inputMode="numeric" aria-label={t('ojt.book.goto')} value={pg ?? String(curPage)} onFocus={(e) => { setPg(''); e.currentTarget.select() }} onChange={(e) => setPg(e.target.value.replace(/\D/g, ''))}
              onBlur={jumpInput} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
            <span>/ {total}</span>
          </label>
          <button type="button" aria-label={t('ojt.book.next')} disabled={cur >= last} onClick={() => go(cur + 1)}><RightOutlined /></button>
        </div>
        <div className="bk-tools">
          <button type="button" aria-label="-" disabled={zoom <= 0.6} onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.1) * 10) / 10))}><MinusOutlined /></button>
          <span className="bk-zoom">{Math.round(zoom * 100)}%</span>
          <button type="button" aria-label="+" disabled={zoom >= 1.6} onClick={() => setZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 10) / 10))}><PlusOutlined /></button>
          <button type="button" aria-label={t('ojt.book.fullscreen')} onClick={toggleFull}>{full ? <FullscreenExitOutlined /> : <FullscreenOutlined />}</button>
        </div>
      </div>
      <div className="bk-scene" ref={sceneRef}>
        <SceneDeco />
        <button type="button" className="bk-toc-float" onClick={() => goPage(1)}><UnorderedListOutlined /> {t('ojt.book.toc')}</button>
        <button type="button" className="bk-edge bk-edge-l" aria-label={t('ojt.book.prev')} disabled={cur <= 0} onClick={() => edgeClick(-1)}><LeftOutlined /></button>
        <button type="button" className="bk-edge bk-edge-r" aria-label={t('ojt.book.next')} disabled={cur >= last} onClick={() => edgeClick(1)}><RightOutlined /></button>
        <div className="bk-scroll-area">
          <div className={`bk-book${narrow ? ' single' : ''}${atCover ? ' at-cover' : ''}${!narrow && (turn ? turn.from > 0 && turn.to > 0 : cur > 0) ? ' rim' : ''}`} style={{ width: fit.w * zoom || undefined, height: fit.h * zoom || undefined, ['--bk-fs' as string]: fs }}>
            <div className="bk-stage" ref={stageRef} onPointerDown={onPointerDown} style={{ transform: `translateX(${shift}%)`, transition: turn && !turn.drag ? 'transform var(--bk-dur) var(--bk-ease)' : 'none' }}>
              {!narrow && <div className="bk-slot bk-left">{renderPage(baseL)}</div>}
              <div className="bk-slot bk-right">{renderPage(baseR)}</div>
              {!narrow && !atCover && <i className="bk-spine" aria-hidden />}
              {leaf && turn && (
                <div className={`bk-leaf ${leaf.mode}${turn.auto ? ' auto' : ''}`} ref={leafRef} style={{ transform: `rotateY(${angle}deg)`, transition: turn.drag ? 'none' : 'transform var(--bk-dur) var(--bk-ease)' }} onTransitionEnd={onLeafEnd}>
                  <div className="bk-face bk-front">{renderPage(leaf.front)}</div>
                  <div className="bk-face bk-reverse">{renderPage(leaf.back)}</div>
                  <i className="bk-shade" ref={shadeRef} style={{ opacity: Math.sin(Math.PI * (turn.p)) * 0.55 }} />
                </div>
              )}
              {leaf && turn?.auto && <i className={`bk-cast ${leaf.mode}`} aria-hidden />}
            </div>
          </div>
        </div>
      </div>
      {/* Trang ẩn để đo chỗ chứa chữ của một trang ngày */}
      <div className="bk-measure" aria-hidden style={{ width: size.w, height: size.h, ['--bk-fs' as string]: fs }}>
        <div className="bk-book" style={{ width: size.w, height: size.h, aspectRatio: 'auto' }} ref={mPage}>
          {size.w > 0 && renderDay(sample as Extract<PageDef, { kind: 'day' }>, null, true)}
          <div className="bk-body bk-probe" ref={probe} />
        </div>
      </div>
      <MeasureRefs mPage={mPage} mBody={mBody} />
    </div>
  )
}

/** Đồ vật trên mặt bàn (tĩnh, chỉ là SVG, không động): cà phê, bút chì, chậu cây. Ẩn trên màn hẹp. */
function SceneDeco() {
  return (
    <div className="bk-deco-i" aria-hidden>
      <svg className="bk-deco-cup" viewBox="0 0 150 150">
        <ellipse cx="78" cy="84" rx="62" ry="58" fill="rgba(90,55,30,.16)" />
        <circle cx="72" cy="76" r="58" fill="#fdfbf7" stroke="#e6dccb" strokeWidth="2" />
        <circle cx="72" cy="76" r="40" fill="#fff" stroke="#ece3d3" strokeWidth="2" />
        <circle cx="72" cy="76" r="33" fill="#6b3f26" />
        <path d="M52 66a24 24 0 0 1 22-14" stroke="#a8714a" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".7" />
        <rect x="108" y="62" width="26" height="22" rx="11" fill="#fff" stroke="#ece3d3" strokeWidth="2" />
        <rect x="116" y="68" width="12" height="10" rx="5" fill="#f1ebe0" />
      </svg>
      <svg className="bk-deco-pen" viewBox="0 0 260 120">
        <g transform="rotate(-14 130 60)">
          <rect x="22" y="48" width="200" height="14" rx="3" fill="rgba(90,55,30,.2)" transform="translate(4 7)" />
          <rect x="20" y="40" width="30" height="16" rx="3" fill="#e98b9a" /><rect x="46" y="40" width="10" height="16" fill="#b9bfc7" />
          <rect x="56" y="40" width="130" height="16" fill="#f6c744" /><rect x="56" y="40" width="130" height="5" fill="#fbdd7d" />
          <polygon points="186,40 226,48 186,56" fill="#f1d3a1" /><polygon points="214,45 226,48 214,51" fill="#4a4f57" />
        </g>
        <g transform="rotate(-6 130 90) translate(10 36)">
          <rect x="20" y="40" width="30" height="16" rx="3" fill="#8fb5e8" /><rect x="46" y="40" width="10" height="16" fill="#b9bfc7" />
          <rect x="56" y="40" width="130" height="16" fill="#3f7fd0" /><rect x="56" y="40" width="130" height="5" fill="#6aa0e6" />
          <polygon points="186,40 226,48 186,56" fill="#f1d3a1" /><polygon points="214,45 226,48 214,51" fill="#2b4f86" />
        </g>
      </svg>
      <svg className="bk-deco-plant" viewBox="0 0 170 170">
        <circle cx="92" cy="98" r="52" fill="rgba(90,55,30,.16)" />
        <circle cx="85" cy="90" r="50" fill="#c9784f" /><circle cx="85" cy="90" r="40" fill="#a95f3b" />
        <g fill="#5f9e5a"><ellipse cx="85" cy="52" rx="14" ry="34" /><ellipse cx="85" cy="128" rx="14" ry="34" /><ellipse cx="47" cy="90" rx="34" ry="14" /><ellipse cx="123" cy="90" rx="34" ry="14" /></g>
        <g fill="#7bb871"><ellipse cx="58" cy="63" rx="13" ry="30" transform="rotate(-45 58 63)" /><ellipse cx="112" cy="63" rx="13" ry="30" transform="rotate(45 112 63)" /><ellipse cx="58" cy="117" rx="13" ry="30" transform="rotate(45 58 117)" /><ellipse cx="112" cy="117" rx="13" ry="30" transform="rotate(-45 112 117)" /></g>
        <circle cx="85" cy="90" r="9" fill="#a8d7a0" />
      </svg>
    </div>
  )
}

/** Gắn ref cho thân trang trong trang đo (trang đo dựng bằng cùng hàm renderDay nên tìm bằng selector). */
function MeasureRefs({ mPage, mBody }: { mPage: React.RefObject<HTMLDivElement>; mBody: React.RefObject<HTMLDivElement> }) {
  useLayoutEffect(() => { (mBody as React.MutableRefObject<HTMLDivElement | null>).current = mPage.current?.querySelector('.bk-page .bk-body') as HTMLDivElement | null })
  return null
}
