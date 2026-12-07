import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { Tooltip } from 'antd'
import { PushpinFilled, PushpinOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import type { ColumnsType } from 'antd/es/table'

// Nút ghim ở tiêu đề cột: mờ khi chưa ghim, hiện rõ khi rê chuột vào tiêu đề (không phụ thuộc index.css)
const CSS = `.col-pin-title{display:inline-flex;align-items:center;gap:6px}
.col-pin{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:4px;cursor:pointer;color:var(--c-text-3,#98a2b3);opacity:0;transition:opacity .12s,background .12s;font-size:12px;flex:none}
th:hover .col-pin,.col-pin.on,.col-pin:focus-visible{opacity:1}
.col-pin:hover{background:rgba(0,0,0,.06);color:var(--c-primary,#1677ff)}
.col-pin.on{color:var(--c-primary,#1677ff)}`
if (typeof document !== 'undefined' && !document.getElementById('col-pin-css')) {
  const el = document.createElement('style'); el.id = 'col-pin-css'; el.textContent = CSS; document.head.appendChild(el)
}

function PinTitle({ title, on, onToggle }: { title: ReactNode; on: boolean; onToggle: () => void }) {
  const { t } = useTranslation()
  const stop = (e: React.SyntheticEvent) => { e.stopPropagation(); e.preventDefault() }
  return (
    <span className="col-pin-title">
      <span>{title}</span>
      <Tooltip title={t(on ? 'common.colPin.unpin' : 'common.colPin.pin')}>
        <span role="button" tabIndex={0} aria-pressed={on} className={`col-pin${on ? ' on' : ''}`}
          onClick={(e) => { stop(e); onToggle() }} onMouseDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { stop(e); onToggle() } }}>
          {on ? <PushpinFilled /> : <PushpinOutlined />}
        </span>
      </Tooltip>
    </span>
  )
}

const load = (key: string): string[] | null => {
  try { const v = JSON.parse(localStorage.getItem(`colpin.${key}`) ?? 'null') as unknown; return Array.isArray(v) ? v.map(String) : null } catch { return null }
}

/**
 * Ghim cột kiểu Excel: bấm biểu tượng ghim ở tiêu đề cột → cột đó dồn sang trái và đứng yên khi kéo ngang (fixed: 'left').
 * Nhớ theo trình duyệt (localStorage "colpin.{storageKey}"); defaults = các cột ghim sẵn khi người dùng chưa chọn.
 * Cột nhận diện theo key / dataIndex, không có thì theo vị trí (giống useResizableColumns: gọi SAU useResizableColumns để vị trí không lệch).
 * Cột ghim phải (nút thao tác) và cột không có tiêu đề giữ nguyên.
 */
export function usePinnedColumns<T>(storageKey: string, columns: ColumnsType<T>, defaults: string[] = []) {
  const [pins, setPins] = useState<string[]>(() => load(storageKey) ?? defaults)
  const toggle = useCallback((id: string) => setPins((s) => {
    const n = s.includes(id) ? s.filter((x) => x !== id) : [...s, id]
    try { localStorage.setItem(`colpin.${storageKey}`, JSON.stringify(n)) } catch { /* trình duyệt chặn lưu */ }
    return n
  }), [storageKey])
  const cols = useMemo(() => {
    const items = columns.map((c, i) => ({ c, id: String(c.key ?? (('dataIndex' in c && c.dataIndex) ? String(c.dataIndex) : `c${i}`)) }))
    const pinnable = (c: (typeof items)[number]['c']) => c.fixed !== 'right' && c.title !== undefined && c.title !== null && c.title !== '' && typeof c.title !== 'function'
    const on = (x: (typeof items)[number]) => x.c.fixed === 'left' || (pinnable(x.c) && pins.includes(x.id))
    // Cột ghim dồn lên đầu (giữ thứ tự gốc) vì antd chỉ cố định được các cột liền nhau ở mép trái
    const ordered = [...items.filter(on), ...items.filter((x) => !on(x))]
    return ordered.map((x) => {
      if (!pinnable(x.c) || x.c.fixed === 'left') return x.c   // cột vốn cố định trái (vd số thứ tự): luôn ghim, không cho bỏ
      const pinned = on(x)
      return { ...x.c, fixed: pinned ? 'left' as const : undefined, title: <PinTitle title={x.c.title as ReactNode} on={pinned} onToggle={() => toggle(x.id)} /> }
    }) as ColumnsType<T>
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns, pins, toggle])
  return { columns: cols, pinned: pins }
}
