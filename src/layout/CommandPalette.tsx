import { useMemo, useState, type KeyboardEvent } from 'react'
import { Avatar, Input, Modal, Empty } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/AuthContext'
import { useQuery } from '@tanstack/react-query'
import { allPagesOf, canSee } from '../config/navigation'
import { peopleSearch, type PersonHit } from '../api/peopleSearch'
import { useDebouncedValue } from '../hooks/useDebounce'
import { useToast } from '../hooks/useToast'

/** Bỏ dấu tiếng Việt để gõ "nghi phep" vẫn tìm ra "Nghỉ phép". */
const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

function Body({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)

  // Chưa gõ gì: các màn mở gần đây (dùng chung với menu gọn) nằm trên cùng, có nhãn "Gần đây"
  const recentKeys = useMemo(() => { try { const v = JSON.parse(localStorage.getItem(`cmsvn.navRecent:${user?.userId ?? ''}`) ?? '[]'); return Array.isArray(v) ? (v as string[]).slice(0, 5) : [] } catch { return [] as string[] } }, [user?.userId])
  const results = useMemo(() => {
    const needle = fold(q.trim())
    const list = allPagesOf(user).filter((p) => canSee(p, user) && fold(`${t(p.labelKey)} ${t(p.descKey)} ${t(p.workspace.labelKey)}`).includes(needle))
    if (needle) return list
    const rank = (k: string) => { const i = recentKeys.indexOf(k); return i < 0 ? 99 : i }
    return [...list].sort((a, b) => rank(a.key) - rank(b.key))
  }, [q, t, user, recentKeys])
  const recentCount = q.trim() ? 0 : results.filter((p) => recentKeys.includes(p.key)).length

  // Tìm nhân viên (chỉ quản trị và người được cấp trang "Tra cứu NV mới"): từ 2 ký tự, chờ ngừng gõ rồi mới gọi
  const toast = useToast()
  const canPeople = user?.site !== 'HN' && (!!user?.isAdmin || !!user?.grantedPages?.includes('idCardLookup'))
  const dq = useDebouncedValue(q.trim(), 350)
  const peopleQ = useQuery({ queryKey: ['people-search', dq], queryFn: () => peopleSearch.search(dq), enabled: canPeople && dq.length >= 2, staleTime: 60_000, retry: false })
  const people: PersonHit[] = canPeople && dq.length >= 2 && dq === q.trim() ? (peopleQ.data ?? []) : []
  const total = results.length + people.length
  const copyId = (h: PersonHit) => {
    navigator.clipboard?.writeText(h.employeeId).then(() => toast.success(t('navc.copied', { id: h.employeeId }))).catch(() => toast.error(t('navc.copyFail')))
    onClose()
  }

  const open = (path: string) => { navigate(path); onClose() }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, total - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)) }
    if (e.key === 'Enter') { if (results[idx]) open(results[idx].path); else if (people[idx - results.length]) copyId(people[idx - results.length]) }
  }

  return (
    <div>
      <Input
        autoFocus
        size="large"
        variant="borderless"
        prefix={<SearchOutlined />}
        placeholder={t('common.searchPlaceholder')}
        value={q}
        onChange={(e) => { setQ(e.target.value); setIdx(0) }}
        onKeyDown={onKeyDown}
        style={{ borderBottom: '1px solid var(--c-border)', borderRadius: 0 }}
      />
      <div style={{ maxHeight: 360, overflowY: 'auto', padding: 8 }}>
        {total === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('common.searchEmpty')} />}
        {results.map((p, i) => (
          <div key={p.key}>
          {recentCount > 0 && i === 0 && <div className="cp-label">{t('navc.recentLabel')}</div>}
          <button
            type="button"
            className={`side-item${i === idx ? ' active' : ''}`}
            onMouseEnter={() => setIdx(i)}
            onClick={() => open(p.path)}
          >
            <span className="si-icon">{p.icon}</span>
            <span style={{ minWidth: 0 }}>
              <div className="si-title">{t(p.labelKey)}</div>
              <div className="si-desc">{t(p.workspace.labelKey)} · {t(p.descKey)}</div>
            </span>
          </button>
          </div>
        ))}
        {people.length > 0 && <div className="cp-label">{t('navc.people')}</div>}
        {people.map((h, j) => (
          <button key={h.employeeId} type="button" className={`side-item${results.length + j === idx ? ' active' : ''}`} onMouseEnter={() => setIdx(results.length + j)} onClick={() => copyId(h)}>
            <Avatar size={36} src={h.photoUrl ?? undefined} style={{ flex: 'none' }}>{h.name.trim().charAt(0).toUpperCase()}</Avatar>
            <span style={{ minWidth: 0 }}>
              <div className="si-title">{h.name}{!h.active && <span className="cp-off"> · {t('navc.inactive')}</span>}</div>
              <div className="si-desc">{h.employeeId}{h.department ? ` · ${h.department}` : ''}{h.factory ? ` · ${h.factory}` : ''}</div>
            </span>
          </button>
        ))}
        {people.length > 0 && <div className="cp-hint">{t('navc.copyHint')}</div>}
      </div>
    </div>
  )
}

/** Hộp tìm nhanh trang/chức năng (mở bằng Ctrl+K hoặc nút tìm kiếm trên left rail). */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      closable={false}
      width={560}
      styles={{ body: { padding: 0 }, container: { padding: 0, overflow: 'hidden' } }}
      style={{ top: 96 }}
    >
      {open && <Body onClose={onClose} />}
    </Modal>
  )
}
