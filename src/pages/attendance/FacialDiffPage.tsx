import { useEffect, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { Alert, Avatar, Button, Card, DatePicker, Empty, Input, InputNumber, Segmented, Select, Table, Tag, Tooltip } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { ApiOutlined, FileExcelOutlined, ReloadOutlined, ClockCircleOutlined, DatabaseOutlined } from '@ant-design/icons'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { facialDiff, facialDiffError, FACIAL_STATUSES, type FacialDiffQuery, type FacialDiffRow, type FacialStatus } from '../../api/facialDiff'
import { PageBanner } from '../../components/PageBanner'
import { FilterBar, FilterRow } from '../../components/FilterBar'
import { useToast } from '../../hooks/useToast'
import FacialDailyPane from './FacialDailyPane'

const STATUS_TONE: Record<FacialStatus, { tag: string; tile: string }> = {
  onlyMachine: { tag: 'error', tile: '#D92D20' },
  onlyVendor: { tag: 'purple', tile: '#7A5AF8' },
  timeDiff: { tag: 'warning', tile: '#D48806' },
  personDiff: { tag: 'volcano', tile: '#E8590C' },
  machineDiff: { tag: 'processing', tile: '#2F6FB0' },
  typeDiff: { tag: 'gold', tile: '#B7791F' },
  matched: { tag: 'success', tile: '#2E9E4F' },
}
const fmt = (v: string | null | undefined) => (v ? dayjs(v).format('DD/MM HH:mm:ss') : '')

/** Lệch dữ liệu máy chấm công: bảng lấy thẳng từ máy ↔ bảng vendor đẩy lên (chỉ đọc + xuất Excel). */
export default function FacialDiffPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const [range, setRange] = useState<[Dayjs, Dayjs]>([dayjs().subtract(2, 'day'), dayjs()])
  const [table, setTable] = useState<string | undefined>()
  const [emp, setEmp] = useState('')
  const [machine, setMachine] = useState('')
  const [empQ, setEmpQ] = useState('')
  const [machineQ, setMachineQ] = useState('')
  const [tol, setTol] = useState(0)
  const [status, setStatus] = useState<FacialDiffQuery['status']>('diff')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [exporting, setExporting] = useState(false)
  const [mode, setMode] = useState<'rows' | 'daily'>('rows')

  const info = useQuery({ queryKey: ['facial-diff', 'info'], queryFn: facialDiff.info, staleTime: 60_000, retry: false })
  const maxDays = info.data?.maxRangeDays ?? 31
  const tooLong = range[1].diff(range[0], 'day') + 1 > maxDays
  const usedTable = table ?? info.data?.defaultTable ?? undefined
  const ready = !!usedTable && !tooLong
  // ô lọc chữ: chờ ngừng gõ rồi mới gọi API
  useEffect(() => { const h = setTimeout(() => { setEmpQ(emp.trim()); setMachineQ(machine.trim()); setPage(1) }, 400); return () => clearTimeout(h) }, [emp, machine])
  const params: FacialDiffQuery = { from: range[0].format('YYYY-MM-DD'), to: range[1].format('YYYY-MM-DD'), table: usedTable, emp: empQ || undefined, machine: machineQ || undefined, status, tolerance: tol }
  const list = useQuery({ queryKey: ['facial-diff', 'list', params, page, pageSize], queryFn: () => facialDiff.list({ ...params, page, pageSize }), enabled: ready && mode === 'rows', retry: false, placeholderData: (p) => p })
  const errQ = useQuery({ queryKey: ['facial-diff', 'err', list.errorUpdatedAt], queryFn: () => facialDiffError(list.error), enabled: list.isError })
  const errText = (code: string, detail: string) => {
    if (code === 'invalid_input') return detail === 'range_too_long' ? t('fdf.err.range_too_long', { days: maxDays }) : t('fdf.err.invalid', { d: detail || code })
    if (['facial_diff_unavailable', 'table_not_found'].includes(code)) return t(`fdf.err.${code}`)
    return t('fdf.err.load')
  }
  const refresh = useMutation({ mutationFn: () => list.refetch() })
  const reset = () => setPage(1)

  const doExport = async () => {
    setExporting(true)
    try { await facialDiff.exportExcel(params) }
    catch (e) { const { code, detail } = await facialDiffError(e); toast.error(code ? errText(code, detail) : t('fdf.err.export')) }
    finally { setExporting(false) }
  }

  const data = list.data
  const time = (v: string | null | undefined, bad = false) => (v ? <span style={bad ? { color: '#D4380D', fontWeight: 600 } : undefined}>{fmt(v)}</span> : <span className="cell-muted">—</span>)
  const mach = (v: string | null | undefined, bad = false) => (v ? <Tooltip title={v}><span style={bad ? { color: '#D4380D', fontWeight: 600 } : undefined}>…{v.slice(-8)}</span></Tooltip> : <span className="cell-muted">—</span>)
  const kind = (v: string | null | undefined, bad = false) => (v ? <span style={bad ? { color: '#D4380D', fontWeight: 600 } : undefined}>{v}</span> : <span className="cell-muted">—</span>)
  const columns: ColumnsType<FacialDiffRow> = [
    { title: t('fdf.col.status'), dataIndex: 'status', width: 170, fixed: 'left', render: (v: FacialStatus) => <Tag color={STATUS_TONE[v].tag} variant="filled">{t(`fdf.status.${v}`)}</Tag> },
    { title: t('fdf.col.person'), width: 210, render: (_: unknown, r) => {
      const e = r.vendor?.emp ?? r.machine?.emp
      return <div style={{ lineHeight: 1.3 }}><b>{e}</b>{r.empName && <div className="cell-muted">{r.empName}</div>}</div>
    } },
    { title: t('fdf.grpMachine'), children: [
      { title: t('fdf.col.time'), width: 130, render: (_: unknown, r) => time(r.machine?.time, r.diffTime) },
      { title: t('fdf.col.machineNo'), width: 110, render: (_: unknown, r) => mach(r.machine?.machine, r.diffMachine) },
      { title: t('fdf.col.type'), width: 70, render: (_: unknown, r) => kind(r.machine?.type, r.diffType) },
    ] },
    { title: t('fdf.grpVendor'), children: [
      { title: t('fdf.col.time'), width: 130, render: (_: unknown, r) => time(r.vendor?.time, r.diffTime) },
      { title: t('fdf.col.machineNo'), width: 110, render: (_: unknown, r) => mach(r.vendor?.machine, r.diffMachine) },
      { title: t('fdf.col.type'), width: 70, render: (_: unknown, r) => kind(r.vendor?.type, r.diffType) },
      { title: t('fdf.col.created'), width: 130, render: (_: unknown, r) => time(r.vendor?.created) },
    ] },
    { title: t('fdf.col.diff'), dataIndex: 'timeDiffSeconds', width: 100, align: 'right', render: (v: number | null) => (v == null ? <span className="cell-muted">—</span> : v === 0 ? '0' : <span style={{ color: '#D4380D' }}>{v > 0 ? '+' : ''}{t('fdf.sec', { n: v })}</span>) },
  ]

  const chips = data ? [
    <span key="db"><DatabaseOutlined /> {data.sourceTable} ↔ {data.vendorTable}</span>,
    <span key="at"><ClockCircleOutlined /> {t('fdf.generatedAt', { at: dayjs(data.generatedAt).format('HH:mm:ss DD/MM/YYYY') })}</span>,
  ] : undefined
  const toggle = (s: FacialStatus) => { setStatus(status === s ? 'diff' : s); reset() }
  const filteredLabel = status && status !== 'diff' ? t(`fdf.status.${status}`) : null
  const errCode = errQ.data?.code ?? ''

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<ApiOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.facialDiff')} subtitle={t('nav.facialDiffDesc')} chips={chips} />
      <Alert type="info" showIcon style={{ margin: '12px 0' }} title={t('fdf.hint')} />
      {info.isError && <Alert type="error" showIcon style={{ marginBottom: 12 }} title={t('fdf.err.load')} />}
      {info.data && info.data.tables.length === 0 && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={t('fdf.noTable')} />}
      <Card size="small" style={{ margin: '12px 0' }}>
        <FilterBar>
          <FilterRow kind="find">
            <Segmented value={mode} onChange={(v) => setMode(v as 'rows' | 'daily')} options={[{ value: 'rows', label: t('fdf.modeRows') }, { value: 'daily', label: t('fdf.modeDaily') }]} />
            <Select style={{ minWidth: 260 }} value={usedTable} placeholder={t('fdf.table')} onChange={(v) => { setTable(v); reset() }}
              options={(info.data?.tables ?? []).map((x) => ({ value: x, label: x }))} loading={info.isLoading} />
            <DatePicker.RangePicker allowClear={false} format="DD/MM/YYYY" value={range}
              onChange={(v) => { if (v && v[0] && v[1]) { setRange([v[0], v[1]]); reset() } }} />
            <Input allowClear style={{ width: 150 }} placeholder={t('fdf.emp')} value={emp} onChange={(e) => setEmp(e.target.value)} />
            <Input allowClear style={{ width: 170 }} placeholder={t('fdf.machine')} value={machine} onChange={(e) => setMachine(e.target.value)} />
            <Tooltip title={t('fdf.tol')}><InputNumber min={0} max={3600} style={{ width: 90 }} value={tol} addonAfter="s" onChange={(v) => { setTol(Number(v) || 0); reset() }} /></Tooltip>
            {mode === 'rows' && <Select style={{ width: 140 }} value={status === 'diff' ? 'diff' : status === undefined ? 'all' : 'one'} onChange={(v) => { setStatus(v === 'diff' ? 'diff' : undefined); reset() }}
              options={[{ value: 'diff', label: t('fdf.allDiff') }, { value: 'all', label: t('fdf.allRows') }, ...(status && status !== 'diff' ? [{ value: 'one', label: t(`fdf.status.${status}`), disabled: true }] : [])]} />}
            <Button icon={<ReloadOutlined />} onClick={() => refresh.mutate()} loading={refresh.isPending} disabled={!ready || mode !== 'rows'}>{t('fdf.refresh')}</Button>
            {mode === 'rows' && <Button icon={<FileExcelOutlined />} onClick={doExport} loading={exporting} disabled={!ready || !data?.total}>{t('fdf.export')}</Button>}
          </FilterRow>
        </FilterBar>
      </Card>
      {tooLong && <Alert type="info" showIcon style={{ marginBottom: 12 }} title={t('fdf.err.range_too_long', { days: maxDays })} />}
      {mode === 'daily' && <FacialDailyPane params={{ from: params.from, to: params.to, table: usedTable, emp: params.emp, machine: params.machine, tolerance: tol }} ready={ready} onError={errText} />}
      {mode === 'rows' && list.isError && <Alert type="error" showIcon style={{ marginBottom: 12 }} title={errQ.data ? errText(errCode, errQ.data.detail) : t('fdf.err.load')} />}

      {mode === 'rows' && <>
      <div className="stat-grid" title={t('fdf.tileHint')}>
        {FACIAL_STATUSES.map((s) => {
          const on = status === s
          const style: CSSProperties = { ['--tile' as string]: STATUS_TONE[s].tile, cursor: 'pointer', opacity: filteredLabel && !on ? 0.55 : 1, boxShadow: on ? `0 0 0 2px ${STATUS_TONE[s].tile}` : undefined } as CSSProperties
          return (
            <div key={s} className="stat-tile" role="button" tabIndex={0} aria-pressed={on} style={style} onClick={() => toggle(s)}
              onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(s) } }}>
              <div className="st-label" title={t(`fdf.status.${s}`)}>{t(`fdf.status.${s}`)}</div>
              <div><span className="st-value">{data ? data.counts[s].toLocaleString('vi-VN') : '—'}</span></div>
            </div>
          )
        })}
      </div>

      <Card size="small" title={data ? (filteredLabel ? t('fdf.foundFiltered', { count: data.total, status: filteredLabel }) : t('fdf.found', { count: data.total })) : t('nav.facialDiff')}
        extra={filteredLabel && status && status !== 'diff' ? <Tag closable color={STATUS_TONE[status].tag} onClose={(e) => { e.preventDefault(); setStatus('diff'); reset() }}>{filteredLabel}</Tag> : undefined}>
        <Table<FacialDiffRow> size="small" rowKey="id" loading={list.isFetching} columns={columns} dataSource={data?.rows ?? []} scroll={{ x: 1200 }} bordered
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={status === 'diff' ? t('fdf.emptyDiff') : t('fdf.empty')} /> }}
          pagination={{ current: page, pageSize, total: data?.total ?? 0, showSizeChanger: true, pageSizeOptions: [25, 50, 100, 200], onChange: (p, s) => { setPage(s !== pageSize ? 1 : p); setPageSize(s) } }} />
      </Card>
      </>}
    </div>
  )
}
