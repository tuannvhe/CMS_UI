import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AppstoreOutlined, HomeOutlined } from '@ant-design/icons'
import { allPagesOf, canSee, siteHome, useCurrentNav } from '../config/navigation'
import { useAuth } from '../auth/AuthContext'

/**
 * Thanh điều hướng dưới cùng trên điện thoại (2026-12-11): Trang chủ + tối đa 3 màn ghim (hoặc mở gần đây) + nút Menu mở ngăn kéo.
 * Dùng chung khoá localStorage với menu gọn (cmsvn.navPins / cmsvn.navRecent). Chỉ hiện ở màn ≤767px (CSS .app-tabbar).
 */
function load(key: string): string[] {
  try { const v = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [] } catch { return [] }
}

export function MobileTabBar({ onMenu }: { onMenu: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { page } = useCurrentNav()
  const home = siteHome(user)
  const uid = user?.userId ?? ''
  const items = useMemo(() => {
    const all = allPagesOf(user).filter((p) => canSee(p, user))
    const keys = [...load(`cmsvn.navPins:${uid}`), ...load(`cmsvn.navRecent:${uid}`)]
    const out: typeof all = []
    for (const k of keys) {
      const p = all.find((x) => x.key === k)
      if (p && p.path !== home && !out.includes(p)) out.push(p)
      if (out.length >= 3) break
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, uid, home, page.key])
  const atHome = page.path === home
  return (
    <nav className="app-tabbar" aria-label={t('common.menu')}>
      <button type="button" className={atHome ? 'on' : ''} aria-current={atHome ? 'page' : undefined} onClick={() => navigate(home)}><HomeOutlined /><span>{t('navc.home')}</span></button>
      {items.map((p) => (
        <button key={p.key} type="button" className={p.key === page.key ? 'on' : ''} aria-current={p.key === page.key ? 'page' : undefined} onClick={() => navigate(p.path)}>
          {p.icon}<span>{t(p.labelKey)}</span>
        </button>
      ))}
      <button type="button" onClick={onMenu}><AppstoreOutlined /><span>{t('navc.more')}</span></button>
    </nav>
  )
}
