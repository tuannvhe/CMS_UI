import { useState, type Key, type ReactNode } from 'react'
import { Button, Checkbox, Empty, Pagination, Spin, type TableProps } from 'antd'
import type { ColumnsType, ColumnType } from 'antd/es/table'
import { useTranslation } from 'react-i18next'

type AnyCol<T> = ColumnType<T> & { children?: ColumnsType<T> }

/** Làm phẳng cột nhóm (title cha + children) thành danh sách cột lá. */
function leaves<T>(cols: ColumnsType<T> | undefined): ColumnType<T>[] {
  return (cols ?? []).flatMap((c) => {
    const a = c as AnyCol<T>
    return a.children ? leaves(a.children) : [a as ColumnType<T>]
  })
}

const getAt = (rec: unknown, idx: unknown): unknown => {
  if (idx == null) return undefined
  const path = Array.isArray(idx) ? idx : [idx]
  return path.reduce<unknown>((o, k) => (o == null ? undefined : (o as Record<string, unknown>)[k as string]), rec)
}
const empty = (n: ReactNode) => n == null || n === '' || n === false || (Array.isArray(n) && n.length === 0)
const isAction = (c: { title?: unknown; key?: unknown }) => c.title == null || c.title === '' || c.key === 'action' || c.key === 'actions'
const MAX_FIELDS = 8

/**
 * Hiển thị danh sách dạng thẻ cho DataTable trên điện thoại: mỗi dòng một thẻ (cột đầu là tiêu đề thẻ, các cột còn lại là cặp "nhãn: giá trị", ô trống bị ẩn,
 * cột không có tiêu đề = nút thao tác ở chân thẻ). Dùng lại đúng hàm render của từng cột nên nội dung giống bảng.
 */
export function MobileCardList<T extends object>({ columns, data, props, loading, emptyText }: {
  columns: ColumnsType<T> | undefined; data: readonly T[]; props: TableProps<T>; loading?: boolean; emptyText?: ReactNode
}) {
  const { t } = useTranslation()
  const cols = leaves(columns)
  const head = cols.find((c) => !isAction(c) && !c.className?.includes?.('hidden-sm'))
  const fields = cols.filter((c) => c !== head && !isAction(c))
  const actions = cols.filter((c) => isAction(c))
  const [openMore, setOpenMore] = useState<Key[]>([])
  const [localExpanded, setLocalExpanded] = useState<Key[]>([])
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(20)

  const rowKey = (r: T, i: number): Key => {
    const k = props.rowKey
    return typeof k === 'function' ? k(r) as Key : typeof k === 'string' ? (r as Record<string, Key>)[k] : (r as { key?: Key }).key ?? i
  }
  const pg = props.pagination === false ? null : (props.pagination ?? {})
  const serverPaged = !!pg && pg.total !== undefined
  const current = pg?.current ?? page
  const pageSize = pg?.pageSize ?? size
  const rows = !pg || serverPaged ? data : data.slice((current - 1) * pageSize, current * pageSize)
  const sel = props.rowSelection && typeof props.rowSelection === 'object' ? props.rowSelection : null
  const selected = (sel?.selectedRowKeys ?? []) as Key[]
  const exp = props.expandable
  const expanded = (exp?.expandedRowKeys as Key[] | undefined) ?? localExpanded
  const setExpanded = (k: Key[]) => { if (exp?.expandedRowKeys) exp.onExpandedRowsChange?.(k); else setLocalExpanded(k) }

  const cell = (c: ColumnType<T>, r: T, i: number): ReactNode => {
    const v = getAt(r, c.dataIndex as never)
    return c.render ? (c.render(v, r, i) as ReactNode) : (v as ReactNode)
  }
  const toggleSel = (k: Key, r: T, on: boolean) => {
    if (!sel) return
    const keys = on ? [...selected, k] : selected.filter((x) => x !== k)
    const recs = data.filter((x, j) => keys.includes(rowKey(x, j)))
    sel.onChange?.(keys, recs, { type: 'multiple' })
    void r
  }

  return (
    <Spin spinning={!!loading}>
      <div className="mcl">
        {rows.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText as string | undefined} />}
        {rows.map((r, idx) => {
          const i = (serverPaged ? 0 : (current - 1) * pageSize) + idx
          const k = rowKey(r, i)
          const shown = fields.map((c) => ({ c, v: cell(c, r, i) })).filter((x) => !empty(x.v))
          const more = openMore.includes(k)
          const list = more ? shown : shown.slice(0, MAX_FIELDS)
          const acts = actions.map((c) => ({ c, v: cell(c, r, i) })).filter((x) => !empty(x.v))
          const canExpand = !!exp?.expandedRowRender && (exp.rowExpandable ? exp.rowExpandable(r) : true)
          const isOpen = expanded.includes(k)
          const rowCls = typeof props.rowClassName === 'function' ? props.rowClassName(r, i, 0) : props.rowClassName
          const click = props.onRow?.(r, i)?.onClick
          return (
            <div key={String(k)} className={`mcl-card ${rowCls ?? ''}`} onClick={click ? (e) => click(e as never) : undefined}>
              <div className="mcl-head">
                {sel && <Checkbox checked={selected.includes(k)} onClick={(e) => e.stopPropagation()} onChange={(e) => toggleSel(k, r, e.target.checked)} />}
                <div className="mcl-title">{head ? cell(head, r, i) : null}</div>
              </div>
              {list.length > 0 && (
                <dl className="mcl-grid">
                  {list.map(({ c, v }, j) => (
                    <div key={String(c.key ?? c.dataIndex ?? j)} className="mcl-row"><dt>{typeof c.title === 'function' ? '' : (c.title as ReactNode)}</dt><dd>{v}</dd></div>
                  ))}
                </dl>
              )}
              {shown.length > MAX_FIELDS && (
                <Button type="link" size="small" style={{ padding: 0 }} onClick={(e) => { e.stopPropagation(); setOpenMore(more ? openMore.filter((x) => x !== k) : [...openMore, k]) }}>
                  {more ? t('common.showLess', { defaultValue: 'Thu gọn' }) : t('common.showMore', { defaultValue: 'Xem thêm ({{n}})', n: shown.length - MAX_FIELDS })}
                </Button>
              )}
              {(acts.length > 0 || canExpand) && (
                <div className="mcl-actions" onClick={(e) => e.stopPropagation()}>
                  {canExpand && <Button size="small" onClick={() => setExpanded(isOpen ? expanded.filter((x) => x !== k) : [...expanded, k])}>{isOpen ? '▾' : '▸'} {t('common.details', { defaultValue: 'Chi tiết' })}</Button>}
                  {acts.map(({ c, v }, j) => <span key={String(c.key ?? j)}>{v}</span>)}
                </div>
              )}
              {isOpen && canExpand && <div className="mcl-expand" onClick={(e) => e.stopPropagation()}>{exp!.expandedRowRender!(r, i, 0, true)}</div>}
            </div>
          )
        })}
        {pg && (serverPaged ? (pg.total ?? 0) : data.length) > pageSize && (
          <Pagination simple size="small" current={current} pageSize={pageSize} total={serverPaged ? pg.total : data.length} showSizeChanger={false}
            onChange={(p, s) => {
              setPage(p); setSize(s)
              pg.onChange?.(p, s)
              props.onChange?.({ current: p, pageSize: s }, {}, {}, { action: 'paginate', currentDataSource: [...data] })
            }} />
        )}
      </div>
    </Spin>
  )
}
