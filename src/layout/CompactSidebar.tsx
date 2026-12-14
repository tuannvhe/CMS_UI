import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { Badge, Popover, Tooltip } from 'antd'
import { CaretRightOutlined, CloseCircleFilled, CloseOutlined, MenuFoldOutlined, MenuUnfoldOutlined, SearchOutlined, SettingOutlined, StarFilled, StarOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { WORKSPACES, allPagesOf, canSee, homeOf, useCurrentNav, type NavPage, type Workspace } from '../config/navigation'
import { useAuth } from '../auth/AuthContext'
import { useQaDots } from '../hooks/useQaDots'
import { usePendingApprovals } from '../hooks/usePendingApprovals'
import { usePendingEvaluations } from '../hooks/usePendingEvaluations'
import { usePendingRegistrations } from '../hooks/usePendingRegistrations'
import { usePendingReview } from '../hooks/usePendingReview'
import { ForgotPunchReminder } from '../components/ForgotPunchReminder'
import { ClosingAlertPopup } from '../components/ClosingAlertPopup'
import { UserAvatar } from '../components/UserAvatar'
import logoMark from '../assets/logo1.png'
import { UserPanel } from './UserPanel'

/** Thứ tự phân hệ trên thanh (giống thanh icon cũ); Cài đặt nằm ở chân thanh. */
const ORDER = ['home', 'attendance', 'payroll', 'forms', 'requests', 'evaluation', 'recruit', 'meeting', 'kpi', 'customs', 'security', 'org', 'system', 'other'] as const

export const NAV_W_DEFAULT = 292
export const NAV_W_MIN = 248
export const NAV_W_MAX = 420

type PageRef = NavPage & { workspace: Workspace }

const pinKey = (uid?: string) => `cmsvn.navPins:${uid ?? ''}`
const recentKey = (uid?: string) => `cmsvn.navRecent:${uid ?? ''}`
function loadList(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch { return [] }
}
function saveList(key: string, list: string[]) { try { localStorage.setItem(key, JSON.stringify(list)) } catch { /* bỏ qua */ } }
/** Bỏ dấu tiếng Việt, hạ chữ thường: tìm "cham cong" ra "Chấm công" */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()

/**
 * Thanh menu gọn có ghim (mẫu 5, 2026-12-11): một cột duy nhất thay cho cột icon + cột danh sách.
 *   - Ghim: bấm ngôi sao cạnh một màn để đưa lên đầu thanh; kéo thả (hoặc Alt + mũi tên lên / xuống) để sắp xếp.
 *   - Alt + 1…9 mở nhanh màn ghim thứ 1…9. Mục "Gần đây" tự ghi vài màn vừa mở.
 *   - Ô tìm lọc ngay danh sách màn trong thanh (không dấu cũng được); Ctrl + K vẫn mở hộp tìm toàn hệ thống.
 *   - Kéo mép phải để đổi độ rộng (nhấp đúp để về mặc định). Thu gọn còn cột icon 76px, rê chuột bung danh sách màn.
 * Quyền xem vẫn theo canSee; huy hiệu đếm đơn giữ như menu cũ. Tiền tố CSS: nvc- (tránh trùng .cs-* của màn tờ khai).
 */
export function CompactSidebar({ collapsed, onToggle, onSearch, width, onWidth, drawer = false, onNavigate }: { collapsed: boolean; onToggle: () => void; onSearch: () => void; width: number; onWidth: (w: number) => void; /** Đặt trong ngăn kéo điện thoại: không nút thu gọn, không kéo độ rộng, không phím tắt Alt+số / nhắc quên chấm công (đã có ở bản chính) */ drawer?: boolean; /** Gọi sau khi chọn một màn (đóng ngăn kéo) */ onNavigate?: () => void }) {
  const { t } = useTranslation()
  const nav = useNavigate()
  const navigate = useCallback((to: string) => { nav(to); onNavigate?.() }, [nav, onNavigate])
  const { user } = useAuth()
  const { page, workspace } = useCurrentNav()
  const pending = usePendingApprovals()
  const evaluationCount = usePendingEvaluations()
  const registrationCount = usePendingRegistrations()
  const reviewCount = usePendingReview()
  const qaDots = useQaDots()

  const badgeOf = (key: string) => key === 'approvalFinger' ? pending.forms('finger') : key === 'approvalOvertime' ? pending.forms('overtime') : key === 'approvalLeave' ? pending.forms('leave') : key === 'approvalGoOut' ? pending.forms('goout') : key === 'approvalLate' ? pending.forms('late') : key === 'approvalEarly' ? pending.forms('early') : key === 'evaluation' ? evaluationCount : key === 'evaluationRegister' ? registrationCount : key === 'evaluationHr' ? reviewCount : 0
  const dotOf = (key: string) => (key === 'qa' && qaDots.reply) || (key === 'qaManage' && qaDots.pending)

  const uid = user?.userId
  const [pins, setPins] = useState<string[]>(() => loadList(pinKey(uid)))
  const [recent, setRecent] = useState<string[]>(() => loadList(recentKey(uid)))
  useEffect(() => { setPins(loadList(pinKey(uid))); setRecent(loadList(recentKey(uid))) }, [uid])
  // Mục Ghim đóng / mở (nhớ theo trình duyệt)
  const [pinOpen, setPinOpen] = useState(() => { try { return localStorage.getItem('cmsvn.navPinsOpen') !== '0' } catch { return true } })
  const togglePinOpen = () => setPinOpen((v) => { try { localStorage.setItem('cmsvn.navPinsOpen', v ? '0' : '1') } catch { /* bỏ qua */ } return !v })
  const [popKey, setPopKey] = useState('')   // màn vừa ghim: ngôi sao nảy một nhịp
  useEffect(() => { if (!popKey) return; const id = window.setTimeout(() => setPopKey(''), 500); return () => window.clearTimeout(id) }, [popKey])
  const togglePin = useCallback((key: string) => {
    setPins((cur) => {
      const next = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]
      saveList(pinKey(uid), next)
      return next
    })
    setPopKey(key)
  }, [uid])
  const movePin = useCallback((from: string, to: string) => {
    setPins((cur) => {
      const a = [...cur], i = a.indexOf(from), j = a.indexOf(to)
      if (i < 0 || j < 0 || i === j) return cur
      a.splice(i, 1); a.splice(j, 0, from)
      saveList(pinKey(uid), a)
      return a
    })
  }, [uid])
  const nudgePin = useCallback((key: string, d: -1 | 1) => {
    setPins((cur) => {
      const i = cur.indexOf(key), j = i + d
      if (i < 0 || j < 0 || j >= cur.length) return cur
      const a = [...cur];[a[i], a[j]] = [a[j], a[i]]
      saveList(pinKey(uid), a)
      return a
    })
  }, [uid])
  const [drag, setDrag] = useState<{ from: string; over: string } | null>(null)

  // Gần đây: ghi lại màn vừa mở (tối đa 8, hiện 3 màn chưa ghim và không phải màn đang xem)
  useEffect(() => {
    setRecent((cur) => {
      if (cur[0] === page.key) return cur
      const next = [page.key, ...cur.filter((k) => k !== page.key)].slice(0, 8)
      saveList(recentKey(uid), next)
      return next
    })
  }, [page.key, uid])

  const removeRecent = (key: string) => setRecent((cur) => { const next = cur.filter((k) => k !== key); saveList(recentKey(uid), next); return next })

  // Phân hệ đang xổ ra: phân hệ của màn hiện tại luôn được mở khi đổi màn
  const [open, setOpen] = useState<Record<string, boolean>>({ [workspace.key]: true })
  useEffect(() => { setOpen((o) => (o[workspace.key] ? o : { ...o, [workspace.key]: true })) }, [workspace.key])

  const groups = useMemo(() => ORDER
    .map((k) => WORKSPACES.find((w) => w.key === k))
    .filter((w): w is Workspace => !!w)
    .map((w) => ({ w, pages: w.pages.filter((p) => canSee(p, user)) }))
    .filter((g) => g.pages.length > 0), [user])

  const pinned = useMemo(() => {
    const all = allPagesOf(user)
    return pins.map((k) => all.find((p) => p.key === k)).filter((p): p is PageRef => !!p && canSee(p, user))
  }, [pins, user])
  const curPinned = pinned.some((p) => p.key === page.key)
  const recentPages = useMemo(() => {
    const all = allPagesOf(user)
    return recent.filter((k) => k !== page.key && !pins.includes(k)).map((k) => all.find((p) => p.key === k)).filter((p): p is PageRef => !!p && canSee(p, user)).slice(0, 3)
  }, [recent, pins, page.key, user])

  // Alt + 1…9: mở nhanh màn ghim thứ n (bỏ qua khi đang gõ trong ô nhập)
  useEffect(() => {
    if (drawer) return
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      const m = /^Digit([1-9])$/.exec(e.code)
      if (!m) return
      if ((e.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable="true"]')) return
      const p = pinned[Number(m[1]) - 1]
      if (!p) return
      e.preventDefault()
      navigate(p.path)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pinned, navigate, drawer])

  // Ô tìm lọc ngay các màn trong thanh
  const [q, setQ] = useState('')
  const results = useMemo(() => {
    const k = fold(q.trim())
    if (!k) return null
    const out: PageRef[] = []
    groups.forEach((g) => g.pages.forEach((p) => { if (fold(t(p.labelKey)).includes(k) || fold(t(g.w.labelKey)).includes(k)) out.push({ ...p, workspace: g.w }) }))
    return out
  }, [q, groups, t])
  const go = (path: string) => { setQ(''); navigate(path) }

  // Thanh xanh trượt tới màn đang xem (chỉ dùng transform nên không buộc trình duyệt tính lại bố cục)
  const inner = useRef<HTMLDivElement>(null)
  const [bar, setBar] = useState<{ y: number; h: number } | null>(null)
  const [animate, setAnimate] = useState(false)
  const measure = useCallback(() => {
    const root = inner.current
    const el = root?.querySelector<HTMLElement>('.nvc-row.on:not(.sec)')
    if (!root || !el || el.closest('.nvc-grp:not(.open), .nvc-pinsec:not(.open)')) { setBar(null); return }
    setBar({ y: el.offsetTop + (el.offsetParent === root ? 0 : (el.offsetParent as HTMLElement | null)?.offsetTop ?? 0), h: el.offsetHeight })
  }, [])
  useLayoutEffect(() => {
    if (collapsed) return
    measure()
    const id = window.setTimeout(() => { measure(); setAnimate(true) }, 80)
    const ro = typeof ResizeObserver !== 'undefined' && inner.current ? new ResizeObserver(measure) : null
    if (ro && inner.current) ro.observe(inner.current)
    return () => { window.clearTimeout(id); ro?.disconnect() }
  }, [collapsed, page.key, open, pins, pinOpen, q, recent, measure])

  // Kéo mép phải để đổi độ rộng: cập nhật thẳng biến CSS lúc kéo (không vẽ lại React), thả chuột mới lưu
  const rootRef = useRef<HTMLElement>(null)
  const clampW = (w: number) => Math.round(Math.min(NAV_W_MAX, Math.max(NAV_W_MIN, w)))
  const startResize = (e: ReactPointerEvent<HTMLSpanElement>) => {
    const root = rootRef.current, shell = root?.closest<HTMLElement>('.app-shell'), handle = e.currentTarget
    if (!root || !shell) return
    e.preventDefault()
    const left = root.getBoundingClientRect().left
    let w = width
    shell.classList.add('nvc-resizing')
    handle.setPointerCapture(e.pointerId)
    const move = (ev: PointerEvent) => { w = clampW(ev.clientX - left); shell.style.setProperty('--nvc-w', `${w}px`) }
    const up = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', up)
      handle.removeEventListener('pointercancel', up)
      shell.classList.remove('nvc-resizing')
      onWidth(w)
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', up)
    handle.addEventListener('pointercancel', up)
  }
  const onResizeKey = (e: ReactKeyboardEvent<HTMLSpanElement>) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); onWidth(clampW(width - 16)) }
    else if (e.key === 'ArrowRight') { e.preventDefault(); onWidth(clampW(width + 16)) }
    else if (e.key === 'Home') { e.preventDefault(); onWidth(NAV_W_DEFAULT) }
  }

  const wsCount = (g: { pages: NavPage[] }) => g.pages.reduce((n, p) => n + badgeOf(p.key), 0)
  const wsDot = (g: { pages: NavPage[] }) => g.pages.some((p) => dotOf(p.key))
  const settings = WORKSPACES.find((w) => w.key === 'settings')

  const header = (
    <div className="nvc-head">
      <div className="nvc-logo" aria-hidden><img src={logoMark} alt="" /></div>
      {!collapsed && <strong className="nvc-name">{t('appName')}</strong>}
      {!drawer && (
        <Tooltip title={t(collapsed ? 'navc.expand' : 'navc.collapse')} placement="right">
          <button type="button" className="nvc-iconbtn" aria-label={t(collapsed ? 'navc.expand' : 'navc.collapse')} onClick={onToggle}>
            {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          </button>
        </Tooltip>
      )}
    </div>
  )

  const userBtn = (
    <Popover trigger="click" placement={collapsed ? 'rightBottom' : 'topLeft'} content={<UserPanel />}>
      <button type="button" className="nvc-user" aria-label={user?.fullName}>
        <UserAvatar name={user?.fullName} src={user?.avatarUrl} size={36} preview={false} />
        {!collapsed && (
          <span className="nvc-user-t"><b>{user?.fullName}</b><span>{user?.userId}{user?.groupName ? ` · ${user.groupName}` : ''}</span></span>
        )}
      </button>
    </Popover>
  )

  /* ===== Thu gọn: cột icon, rê chuột bung danh sách màn ===== */
  if (collapsed) {
    return (
      <nav key="col" className="nvc-root nvc-col" aria-label={t('common.menu')}>
        {header}
        <button type="button" className="nvc-iconbtn nvc-search-ico" aria-label={t('common.search')} onClick={onSearch}><SearchOutlined /></button>
        <div className="nvc-col-list">
          {groups.map((g) => {
            const w = g.w
            const active = workspace.key === w.key
            const count = wsCount(g)
            const btn = (
              <button type="button" aria-label={t(w.labelKey)} aria-current={active ? 'page' : undefined} className={`nvc-ws-ico${active ? ' on' : ''}`} onClick={() => navigate(homeOf(w, user))}>
                {w.icon}
              </button>
            )
            const wrapped = count > 0 ? <Badge count={count} size="small" overflowCount={99} offset={[-6, 4]}>{btn}</Badge> : wsDot(g) ? <Badge dot status="error" offset={[-6, 6]}>{btn}</Badge> : btn
            return g.pages.length > 1 ? (
              <Popover key={w.key} placement="rightTop" arrow={false} mouseEnterDelay={0.1} mouseLeaveDelay={0.15} styles={{ container: { padding: 8 } }}
                content={(
                  <div className="rail-fly">
                    <div className="side-fly-title"><span className="sft-icon">{w.icon}</span><span className="sft-text"><b>{t(w.labelKey)}</b><span>{t(w.subKey)}</span></span></div>
                    {g.pages.map((p) => (
                      <button key={p.key} type="button" className={`side-fly-item${p.key === page.key ? ' active' : ''}`} onClick={() => navigate(p.path)}>
                        <span className="si-icon">{p.icon}</span><span className="si-title">{t(p.labelKey)}</span>
                        {badgeOf(p.key) > 0 && <Badge count={badgeOf(p.key)} overflowCount={99} style={{ marginLeft: 8 }} />}
                      </button>
                    ))}
                  </div>
                )}>
                <span className="nvc-ws-wrap">{wrapped}</span>
              </Popover>
            ) : <Tooltip key={w.key} title={t(w.labelKey)} placement="right"><span className="nvc-ws-wrap">{wrapped}</span></Tooltip>
          })}
        </div>
        <div className="nvc-spacer" />
        {settings && (
          <Tooltip title={t('navc.settings')} placement="right">
            <button type="button" className={`nvc-iconbtn${workspace.key === 'settings' ? ' on' : ''}`} aria-label={t('navc.settings')} onClick={() => navigate(homeOf(settings, user))}><SettingOutlined /></button>
          </Tooltip>
        )}
        {userBtn}
        <><ForgotPunchReminder /><ClosingAlertPopup /></>
      </nav>
    )
  }

  /* ===== Mở rộng ===== */
  const star = (p: NavPage) => {
    const on = pins.includes(p.key)
    return (
      <button type="button" className={`nvc-star${on ? ' on' : ''}${popKey === p.key ? ' pop' : ''}`} aria-pressed={on} aria-label={`${t(on ? 'navc.unpin' : 'navc.pin')}: ${t(p.labelKey)}`} onClick={() => togglePin(p.key)}>
        {on ? <StarFilled /> : <StarOutlined />}
      </button>
    )
  }
  const simpleRow = (p: PageRef, cls: string, showWs: boolean) => (
    <div key={p.key} className={`nvc-row ${cls}${p.key === page.key ? ' on' : ''}`}>
      <button type="button" className="nvc-link" title={`${t(p.workspace.labelKey)} › ${t(p.labelKey)}`} aria-current={p.key === page.key ? 'page' : undefined} onClick={() => go(p.path)}>
        <span className="nvc-ico">{p.icon}</span>
        <span className="nvc-txt"><span className="nvc-t1">{t(p.labelKey)}</span>{showWs && <span className="nvc-t2">{t(p.workspace.labelKey)}</span>}</span>
        {badgeOf(p.key) > 0 && <Badge count={badgeOf(p.key)} overflowCount={99} />}
      </button>
      {cls === 'nvc-recent' && (
        <button type="button" className="nvc-star nvc-rm" aria-label={`${t('navc.clear')}: ${t(p.labelKey)}`} title={t('navc.clear')} onClick={() => removeRecent(p.key)}><CloseOutlined /></button>
      )}
      {star(p)}
    </div>
  )
  const dropOn = (key: string) => (e: DragEvent) => { if (drag) { e.preventDefault(); if (drag.over !== key) setDrag({ ...drag, over: key }) } }

  return (
    <nav key="open" ref={rootRef} className={`nvc-root${drawer ? ' nvc-drawer' : ''}`} aria-label={t('common.menu')}>
      {header}
      <label className="nvc-search">
        <SearchOutlined />
        <input
          value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('navc.search')} aria-label={t('navc.search')} autoComplete="off" spellCheck={false}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setQ('')
            else if (e.key === 'Enter' && results && results[0]) go(results[0].path)
          }}
        />
        {q ? <button type="button" className="nvc-clear" aria-label={t('navc.clear')} onClick={() => setQ('')}><CloseCircleFilled /></button> : <kbd>Ctrl K</kbd>}
      </label>

      <div className="nvc-scroll">
        <div className="nvc-inner" ref={inner}>
          <span className={`nvc-ind${animate ? ' animate' : ''}`} style={bar ? { transform: `translateY(${bar.y}px)`, height: bar.h, opacity: 1 } : { opacity: 0 }} aria-hidden />

          {results ? (
            <>
              <div className="nvc-lab">{t('navc.results')}<span className="nvc-lab-n">{results.length}</span></div>
              {results.length === 0 && <div className="nvc-hint">{t('navc.noResult')}</div>}
              {results.map((p) => simpleRow(p, 'nvc-res', true))}
            </>
          ) : (
            <>
              <div className={`nvc-pinsec${pinOpen ? ' open' : ''}`}>
                <button type="button" className="nvc-lab nvc-lab-btn" aria-expanded={pinOpen} onClick={togglePinOpen}>
                  <CaretRightOutlined className="nvc-caret" />{t('navc.pinned')}{pinned.length > 0 && <span className="nvc-lab-n">{pinned.length}</span>}
                </button>
                <div className="nvc-body"><div className="nvc-pin-in">
                  {pinned.length === 0 && <div className="nvc-hint"><StarOutlined />{t('navc.pinHint')}</div>}
                  {pinned.map((p, i) => (
                    <div
                      key={p.key}
                      className={`nvc-row nvc-pin${p.key === page.key ? ' on' : ''}${drag?.from === p.key ? ' dragging' : ''}${drag && drag.over === p.key && drag.from !== p.key ? ' over' : ''}`}
                      draggable
                      onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.key); setDrag({ from: p.key, over: p.key }) }}
                      onDragOver={dropOn(p.key)}
                      onDrop={(e) => { e.preventDefault(); if (drag) movePin(drag.from, p.key); setDrag(null) }}
                      onDragEnd={() => setDrag(null)}
                    >
                      <button
                        type="button" className="nvc-link" title={`${t(p.workspace.labelKey)} › ${t(p.labelKey)}${i < 9 ? `  (Alt+${i + 1})` : ''}`}
                        aria-current={p.key === page.key ? 'page' : undefined} aria-keyshortcuts={i < 9 ? `Alt+${i + 1}` : undefined} tabIndex={pinOpen ? 0 : -1}
                        onClick={() => go(p.path)}
                        onKeyDown={(e) => { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); nudgePin(p.key, e.key === 'ArrowUp' ? -1 : 1) } }}
                      >
                        <span className="nvc-ico">{p.icon}</span>
                        <span className="nvc-txt"><span className="nvc-t1">{t(p.labelKey)}</span><span className="nvc-t2">{t(p.workspace.labelKey)}</span></span>
                        {badgeOf(p.key) > 0 && <Badge count={badgeOf(p.key)} overflowCount={99} />}
                        {i < 9 && <kbd className="nvc-key" aria-hidden>{i + 1}</kbd>}
                      </button>
                      {star(p)}
                    </div>
                  ))}
                </div></div>
              </div>

              {recentPages.length > 0 && (
                <>
                  <div className="nvc-lab">{t('navc.recent')}</div>
                  {recentPages.map((p) => simpleRow(p, 'nvc-recent', false))}
                </>
              )}

              <div className="nvc-lab">{t('navc.all')}</div>
              {groups.map((g) => {
                const w = g.w
                const single = g.pages.length === 1
                const isOpen = !!open[w.key]
                const hasCur = workspace.key === w.key
                const count = wsCount(g)
                if (single) {
                  const p = g.pages[0]
                  return (
                    <div key={w.key} className={`nvc-row nvc-ws-row${p.key === page.key ? ` on${curPinned ? ' sec' : ''}` : ''}`}>
                      <button type="button" className="nvc-link" aria-current={p.key === page.key ? 'page' : undefined} onClick={() => go(p.path)}>
                        <span className="nvc-wsico">{w.icon}</span><span className="nvc-txt nvc-ws-t">{t(w.labelKey)}</span>
                      </button>
                      {star(p)}
                    </div>
                  )
                }
                return (
                  <div key={w.key} className={`nvc-grp${isOpen ? ' open' : ''}${hasCur ? ' cur' : ''}`}>
                    <button type="button" className="nvc-gh" aria-expanded={isOpen} onClick={() => setOpen((o) => ({ ...o, [w.key]: !o[w.key] }))}>
                      <span className="nvc-wsico">{w.icon}</span>
                      <span className="nvc-txt nvc-ws-t">{t(w.labelKey)}</span>
                      {!isOpen && count > 0 && <Badge count={count} overflowCount={99} />}
                      {!isOpen && count === 0 && wsDot(g) && <Badge dot status="error" />}
                      <CaretRightOutlined className="nvc-caret" />
                    </button>
                    <div className="nvc-body"><div className="nvc-body-in">
                      {g.pages.map((p) => (
                        <div key={p.key} className={`nvc-row nvc-sub${p.key === page.key ? ` on${curPinned ? ' sec' : ''}` : ''}`}>
                          <button type="button" className="nvc-link" title={t(p.descKey)} aria-current={p.key === page.key ? 'page' : undefined} tabIndex={isOpen ? 0 : -1} onClick={() => go(p.path)}>
                            <span className="nvc-ico">{p.icon}</span>
                            <span className="nvc-txt">{t(p.labelKey)}</span>
                            {badgeOf(p.key) > 0 && <Badge count={badgeOf(p.key)} overflowCount={99} />}
                            {dotOf(p.key) && <Badge dot status="error" />}
                          </button>
                          {star(p)}
                        </div>
                      ))}
                    </div></div>
                  </div>
                )
              })}
            </>
          )}
        </div>
      </div>

      <div className="nvc-foot">
        {userBtn}
        {settings && (
          <Tooltip title={t('navc.settings')} placement="top">
            <button type="button" className={`nvc-iconbtn${workspace.key === 'settings' ? ' on' : ''}`} aria-label={t('navc.settings')} onClick={() => navigate(homeOf(settings, user))}><SettingOutlined /></button>
          </Tooltip>
        )}
      </div>
      {!drawer && <><ForgotPunchReminder /><ClosingAlertPopup /></>}
      {!drawer && <span
        className="nvc-resize" role="separator" aria-orientation="vertical" aria-label={t('navc.resize')} aria-valuemin={NAV_W_MIN} aria-valuemax={NAV_W_MAX} aria-valuenow={width} tabIndex={0}
        onPointerDown={startResize} onDoubleClick={() => onWidth(NAV_W_DEFAULT)} onKeyDown={onResizeKey}
      />}
    </nav>
  )
}
