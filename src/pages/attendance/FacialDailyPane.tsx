import type { TFunction } from 'i18next'
import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import { Alert, Card, Empty, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { facialDiff, facialDiffError, DAILY_STATUSES, type DailyStatus, type FacialDailyRow, type FacialDiffQuery } from '../../api/facialDiff'

const TONE: Record<DailyStatus, { tag: string; tile: string }> = {
  inDiff: { tag: 'warning', tile: '#D48806' }, outDiff: { tag: 'volcano', tile: '#E8590C' }, bothDiff: { tag: 'error', tile: '#D92D20' },
  onlyMachine: { tag: 'magenta', tile: '#C11574' }, onlyVendor: { tag: 'purple', tile: '#7A5AF8' }, matched: { tag: 'success', tile: '#2E9E4F' },
}
const hm = (v: string | null) => (v ? dayjs(v).format('HH:mm:ss') : '')
const diff = (s: number | null, t: TFunction) => (s == null ? <span className="cell-muted">—</span> : s === 0 ? '0' : <span style={{ color: '#D4380D' }}>{s > 0 ? '+' : ''}{t('fdf.sec', { n: s })}</span>)

/** So giờ vào đầu ngày / giờ ra cuối ngày của từng người giữa bảng máy và bảng vendor (ca đêm qua nửa đêm: giờ ra tính sang ngày sau). */
export default function FacialDailyPane({ params, ready, onError }: { params: Omit<FacialDiffQuery, 'status'>; ready: boolean; onError: (code: string, detail: string) => string }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<DailyStatus | 'diff' | undefined>('diff')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const q = useQuery({ queryKey: ['facial-diff', 'daily', params, status, page, pageSize], queryFn: () => facialDiff.daily({ ...params, status, page, pageSize }), enabled: ready, retry: false, placeholderData: (p) => p })
  const errQ = useQuery({ queryKey: ['facial-diff', 'daily-err', q.errorUpdatedAt], queryFn: () => facialDiffError(q.error), enabled: q.isError })
  const data = q.data
  const t0 = (v: string | null) => v ? <span>{hm(v)}</span> : <span className="cell-muted">—</span>
  const bad = (on: boolean, v: string | null) => v ? <span style={on ? { color: '#D4380D', fontWeight: 600 } : undefined}>{hm(v)}</span> : <span className="cell-muted">—</span>
  const columns: ColumnsType<FacialDailyRow> = [
    { title: t('fdf.col.person'), width: 220, fixed: 'left', render: (_: unknown, r) => <div style={{ lineHeight: 1.3 }}><b>{r.emp}</b>{r.empName && <div className="cell-muted">{r.empName}</div>}</div> },
    { title: t('fdf.col.day'), dataIndex: 'date', width: 110, render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: t('fdf.col.firstIn'), children: [
      { title: t('fdf.side.machine'), width: 95, render: (_: unknown, r) => t0(r.machineIn) },
      { title: t('fdf.side.vendor'), width: 95, render: (_: unknown, r) => bad(r.status === 'inDiff' || r.status === 'bothDiff', r.vendorIn) },
      { title: t('fdf.col.diff'), dataIndex: 'inDiffSeconds', width: 95, align: 'right', render: (v: number | null) => diff(v, t) },
    ] },
    { title: t('fdf.col.lastOut'), children: [
      { title: t('fdf.side.machine'), width: 95, render: (_: unknown, r) => t0(r.machineOut) },
      { title: t('fdf.side.vendor'), width: 95, render: (_: unknown, r) => bad(r.status === 'outDiff' || r.status === 'bothDiff', r.vendorOut) },
      { title: t('fdf.col.diff'), dataIndex: 'outDiffSeconds', width: 95, align: 'right', render: (v: number | null) => diff(v, t) },
    ] },
    { title: t('fdf.col.punches'), width: 110, render: (_: unknown, r) => <span style={r.machineCount !== r.vendorCount ? { color: '#D4380D' } : undefined}>{r.machineCount} / {r.vendorCount}</span> },
    { title: t('fdf.col.status'), dataIndex: 'status', width: 170, render: (v: DailyStatus) => <Tag color={TONE[v].tag} variant="filled">{t(`fdf.dstatus.${v}`)}</Tag> },
  ]
  const reset = () => setPage(1)
  const filtered = status && status !== 'diff' ? status : null
  return (
    <>
      <Alert type="info" showIcon style={{ marginBottom: 12 }} title={t('fdf.dailyHint')} />
      {q.isError && <Alert type="error" showIcon style={{ marginBottom: 12 }} title={errQ.data ? onError(errQ.data.code, errQ.data.detail) : t('fdf.err.load')} />}
      <div className="stat-grid" title={t('fdf.tileHint')}>
        {DAILY_STATUSES.map((s) => {
          const on = status === s
          const toggle = () => { setStatus(on ? 'diff' : s); reset() }
          const style = { ['--tile' as string]: TONE[s].tile, cursor: 'pointer', opacity: filtered && !on ? 0.55 : 1, boxShadow: on ? `0 0 0 2px ${TONE[s].tile}` : undefined } as CSSProperties
          return (
            <div key={s} className="stat-tile" role="button" tabIndex={0} aria-pressed={on} style={style} onClick={toggle}
              onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() } }}>
              <div className="st-label">{t(`fdf.dstatus.${s}`)}</div>
              <div><span className="st-value">{data ? data.counts[s].toLocaleString('vi-VN') : '—'}</span></div>
            </div>
          )
        })}
      </div>
      <Card size="small" title={data ? t('fdf.found', { count: data.total }) : t('fdf.modeDaily')}>
        <Table<FacialDailyRow> size="small" rowKey={(r) => `${r.emp}|${r.date}`} loading={q.isFetching} columns={columns} dataSource={data?.rows ?? []} scroll={{ x: 1050 }} bordered
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={status === 'diff' ? t('fdf.emptyDiff') : t('fdf.empty')} /> }}
          pagination={{ current: page, pageSize, total: data?.total ?? 0, showSizeChanger: true, pageSizeOptions: [25, 50, 100, 200], onChange: (p, s) => { setPage(s !== pageSize ? 1 : p); setPageSize(s) } }} />
      </Card>
    </>
  )
}
