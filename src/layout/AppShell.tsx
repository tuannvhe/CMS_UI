import { useEffect, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Drawer } from 'antd'
import { MenuFoldOutlined, MenuOutlined, MenuUnfoldOutlined, SearchOutlined } from '@ant-design/icons'
import logoMark from '../assets/logo1.png'
import { useTranslation } from 'react-i18next'
import { siteHome, useCurrentNav } from '../config/navigation'
import { useAuth } from '../auth/AuthContext'
import { useDataDictionaryLoader } from '../utils/dataText'
import { CommandPalette } from './CommandPalette'
import { LeftRail } from './LeftRail'
import { StatusBar } from './StatusBar'
import { TopBar } from './TopBar'
import { QaPanel } from './QaPanel'
import { HnLeftRail, HnWorkspaceSidebar } from './HnNav'
import { OccasionDecor } from '../components/OccasionDecor'
import { FloatingHScroll } from '../components/FloatingHScroll'
import { PushRequiredGate } from '../components/PushRequiredGate'
import { FoodVoteGate, useFoodVoteLock } from '../pages/meals/FoodVoteGate'
import { MarchGate, useMarchLock } from '../pages/march/MarchGate'
import { UserPanel } from './UserPanel'
import { MobileTabBar } from './MobileTabBar'
import { WorkspaceSidebar } from './WorkspaceSidebar'
import { CompactSidebar, NAV_W_DEFAULT, NAV_W_MAX, NAV_W_MIN } from './CompactSidebar'
import { useNavMode } from '../hooks/useNavMode'

/**
 * Khung ứng dụng theo wireframe:
 *   left rail | sidebar | top bar (các màn đang mở) / main; Hỏi đáp = nút chat nổi góc dưới bên phải
 *   bottom bar (trạng thái) trải suốt chiều ngang.
 * Trên điện thoại: rail + sidebar gộp vào Drawer, bottom bar ẩn.
 */
export default function AppShell() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const { page } = useCurrentNav()
  const { user } = useAuth()
  // Trang bị ẩn theo menu của nhóm quyền: không cho vào bằng đường dẫn trực tiếp (về trang chủ).
  const blocked = !!user?.hiddenPages?.includes(page.key)
  // Cơ sở HN: không dùng các phần của khung gọi API VINA (đơn chờ duyệt, hỏi đáp, nhắc quên chấm công, SignalR VINA...)
  const isHn = user?.site === 'HN'
  useDataDictionaryLoader(!!user?.userId && !isHn)   // tên bộ phận / chức vụ… hiển thị theo ngôn ngữ đang chọn
  // Còn dùng mật khẩu mặc định: chỉ được ở trang đổi mật khẩu.
  // HN: mật khẩu tạm do Nhân sự reset cũng bị buộc đổi, ở trang đổi mật khẩu riêng của HN
  const pwPath = isHn ? '/hn/change-password' : '/settings/security'
  const mustChange = !!user?.mustChangePassword && pathname !== pwPath
  const mainRef = useRef<HTMLElement>(null)
  // Bình chọn món ăn bắt buộc (2026-12-02): chưa vote thì khoá mọi màn khác (không vào được, menu / thanh trên / Ctrl+K bị chặn) cho tới khi gửi phiếu
  const canLock = !isHn && !!user?.userId && !mustChange && pathname !== '/settings/security'
  const voteLock = useFoodVoteLock(canLock)
  // Đánh giá sau hành quân cũng bắt buộc như vậy: đã đi, đã về mà chưa gửi form thì chỉ vào được trang làm form
  const marchDue = useMarchLock(canLock)
  const locked = voteLock || !!marchDue
  // Hộp nhắc đang chặn: không hiện ở đúng trang làm phiếu / form đang nợ; trang quét QR đào tạo cũng không bị khoá (điểm danh có giờ). Nợ cả hai thì làm bình chọn món trước.
  const onVotePage = pathname.startsWith('/meals/vote')
  const onMarchForm = !!marchDue && pathname === `/march/survey/${marchDue.eventId}`
  const gate = !locked || onMarchForm || pathname.startsWith('/training/scan') ? null : voteLock ? (onVotePage ? null : 'vote') : 'march'

  const [paletteOpen, setPaletteOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  // Ẩn / hiện thanh menu bên cạnh (nhớ theo trình duyệt)
  const [sideHidden, setSideHidden] = useState(() => { try { return localStorage.getItem('cmsvn.sideHidden') === '1' } catch { return false } })
  // Kiểu menu: gọn có ghim (mặc định) hoặc kiểu cũ; cơ sở HN dùng menu riêng nên luôn kiểu cũ
  const { mode: navMode } = useNavMode()
  const compact = navMode === 'compact' && !isHn
  const [csCollapsed, setCsCollapsed] = useState(() => { try { return localStorage.getItem('cmsvn.navCollapsed') === '1' } catch { return false } })
  // Độ rộng menu gọn (kéo mép để đổi, nhớ theo trình duyệt)
  const [csWidth, setCsWidth] = useState(() => { try { const n = Number(localStorage.getItem('cmsvn.navWidth')); return n >= NAV_W_MIN && n <= NAV_W_MAX ? n : NAV_W_DEFAULT } catch { return NAV_W_DEFAULT } })
  const changeCsWidth = (w: number) => { setCsWidth(w); try { localStorage.setItem('cmsvn.navWidth', String(w)) } catch { /* bỏ qua */ } }
  const toggleCs = () => setCsCollapsed((v) => { try { localStorage.setItem('cmsvn.navCollapsed', v ? '0' : '1') } catch { /* bỏ qua */ } return !v })
  const toggleSide = () => setSideHidden((v) => { try { localStorage.setItem('cmsvn.sideHidden', v ? '0' : '1') } catch { /* bỏ qua */ } return !v })

  // Về đầu trang khi đổi trang
  useEffect(() => { mainRef.current?.scrollTo({ top: 0 }) }, [pathname])

  // Ctrl/Cmd + K mở hộp tìm kiếm
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!locked) setPaletteOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [locked])

  return (
    <>
      <div style={compact && !csCollapsed ? ({ '--nvc-w': `${csWidth}px` } as React.CSSProperties) : undefined} className={`app-shell${compact ? ` nav-compact${csCollapsed ? ' nvc-collapsed' : ''}` : sideHidden ? ' side-hidden' : ''}${locked ? ' fv-locked' : ''}`}>
        <header className="app-mobilebar">
          <button type="button" className="rail-btn" aria-label={t('common.menu')} onClick={() => setDrawerOpen(true)}><MenuOutlined /></button>
          <strong style={{ flex: 1, fontSize: 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t(page.labelKey)}</strong>
          <button type="button" className="rail-btn" aria-label={t('common.search')} onClick={() => setPaletteOpen(true)}><SearchOutlined /></button>
        </header>

        <TopBar onSearch={() => setPaletteOpen(true)} />

        {compact
          ? <CompactSidebar collapsed={csCollapsed} onToggle={toggleCs} onSearch={() => setPaletteOpen(true)} width={csWidth} onWidth={changeCsWidth} />
          : isHn ? <HnLeftRail flyout={sideHidden} /> : <LeftRail flyout={sideHidden} />}

        <aside className="app-side" aria-label={t('common.menu')}>
          {!sideHidden && (isHn ? <HnWorkspaceSidebar /> : <WorkspaceSidebar />)}
        </aside>

        <button type="button" className="side-toggle" onClick={toggleSide} aria-label={t(sideHidden ? 'common.showMenu' : 'common.hideMenu')} title={t(sideHidden ? 'common.showMenu' : 'common.hideMenu')}>
          {sideHidden ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
        </button>

        <main className="app-main" ref={mainRef}>
          {mustChange ? <Navigate to={pwPath} replace /> : blocked ? <Navigate to={siteHome(user)} replace /> : gate ? null : <Outlet />}
        </main>


        {!isHn && !locked && <MobileTabBar onMenu={() => setDrawerOpen(true)} />}
        <StatusBar />
        {!isHn && <QaPanel />}
        <OccasionDecor />
        <FloatingHScroll />
        {/* Thông báo đẩy bắt buộc (2026-11-26): chưa cho phép thì chặn bằng hộp thoại hướng dẫn; không chặn trang đổi mật khẩu bắt buộc */}
        {!isHn && !mustChange && pathname !== '/settings/security' && <PushRequiredGate />}
        {gate === 'vote' && <FoodVoteGate />}
        {gate === 'march' && marchDue && <MarchGate due={marchDue} />}
      </div>

      <Drawer
        placement="left"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        closable={false}
        size={300}
        styles={{ body: { padding: compact ? 0 : 12 } }}
      >
        {compact ? (
          <CompactSidebar drawer collapsed={false} onToggle={() => undefined} onSearch={() => { setDrawerOpen(false); setPaletteOpen(true) }} width={NAV_W_DEFAULT} onWidth={() => undefined} onNavigate={() => setDrawerOpen(false)} />
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <div className="rail-logo" style={{ margin: 0 }} aria-hidden><img src={logoMark} alt="" /></div>
              <strong style={{ fontSize: 17 }}>{t('appName')}</strong>
            </div>
            {isHn ? <HnWorkspaceSidebar onNavigate={() => setDrawerOpen(false)} /> : <WorkspaceSidebar onNavigate={() => setDrawerOpen(false)} />}
            <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--c-border)' }}>
              <UserPanel />
            </div>
          </>
        )}
      </Drawer>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  )
}
