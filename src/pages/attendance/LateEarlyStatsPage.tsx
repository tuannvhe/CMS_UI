import { useState } from 'react'
import { Alert, Avatar, Button, DatePicker, Empty, Input, Select, Space, Tabs, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { ClockCircleOutlined, DownloadOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { getDepartments } from '../../api/attendance'
import { downloadLateEarlyExcel, getLateEarlyStats, leErrorCode, type LeFilter, type LeKind, type LeRow, type LeSummary } from '../../api/lateEarlyStats'
import { personColumn, deptColumn, TimeRange } from '../../components/cells'
import { DataTable } from '../../components/DataTable'
import { PageBanner } from '../../components/PageBanner'
import { StatTiles } from '../../components/StatTiles'
import { useToast } from '../../hooks/useToast'
import { fmtDate } from '../../utils/format'
import { foldFilter } from '../../utils/search'

/** Thống kê đi muộn (bảo vệ nhập ở cổng) và về sớm (đơn đã duyệt): tab chi tiết + tab tổng hợp số lần, xuất Excel hai sheet. */
export default function LateEarlyStatsPage() {
  const { t } = useTranslation()
  const msg = useToast()
  const [kind, setKind] = useState<LeKind>('')
  const [range, setRange] = useState<[Dayjs, Dayjs]>([dayjs().startOf('month'), dayjs()])
  const [department, setDepartment] = useState<string>()
  const [employee, setEmployee] = useState('')
  const [applied, setApplied] = useState<LeFilter | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [exporting, setExporting] = useState(false)

  const depts = useQuery({ queryKey: ['att', 'departments'], queryFn: getDepartments, staleTime: 60_000 })
  const q = useQuery({
    queryKey: ['late-early-stats', applied, page, pageSize],
    queryFn: () => getLateEarlyStats(applied!, page, pageSize),
    enabled: applied !== null, retry: false, placeholderData: (prev) => prev,
  })

  const [errCode, setErrCode] = useState('')
  if (q.isError && !errCode) leErrorCode(q.error).then((c) => setErrCode(c || 'generic'))
  const errText = !q.isError ? '' : t(`les.err.${['range_too_long', 'invalid_range', 'too_many_rows', 'forbidden'].includes(errCode) ? errCode : 'generic'}`)

  const filter = (): LeFilter => ({ from: fmtDate(range[0]), to: fmtDate(range[1]), kind, department, employee: employee.trim() })
  const apply = () => { setErrCode(''); setPage(1); setApplied(filter()) }

  const onExport = async () => {
    setExporting(true)
    try { await downloadLateEarlyExcel(applied ?? filter()); msg.success(t('att.exportDone')) }
    catch (e) {
      const c = await leErrorCode(e)
      msg.error(c === 'too_many_rows' ? t('les.err.too_many_rows') : c === 'range_too_long' ? t('les.err.range_too_long') : t('att.exportFailed'))
    } finally { setExporting(false) }
  }

  const tt = q.data?.totals

  const detailCols: ColumnsType<LeRow> = [
    personColumn<LeRow>(t('att.name'), 220),
    deptColumn<LeRow>(t('att.dept'), 170),
    { title: t('les.date'), width: 110, render: (_: unknown, r) => <b>{dayjs(r.date).format('DD/MM/YYYY')}</b> },
    { title: t('les.day'), width: 90, render: (_: unknown, r) => t(`cal.dow.${dayjs(r.date).day()}`) },
    {
      title: t('les.type'), width: 120, align: 'center',
      render: (_: unknown, r) => <Tag color={r.kind === 'late' ? 'orange' : 'blue'} variant="filled" style={{ margin: 0 }}>{t(r.kind === 'late' ? 'les.kindLate' : 'les.kindEarly')}</Tag>,
    },
    {
      title: t('les.time'), width: 140, align: 'center',
      render: (_: unknown, r) => (r.timeTo ? <TimeRange from={r.timeFrom} to={r.timeTo} /> : <b>{r.timeFrom}</b>),
    },
    { title: t('les.reason'), dataIndex: 'reason', width: 260, ellipsis: { showTitle: true } },
  ]

  const summaryCols: ColumnsType<LeSummary> = [
    personColumn<LeSummary>(t('att.name'), 240),
    deptColumn<LeSummary>(t('att.dept'), 180),
    { title: t('les.lateCount'), dataIndex: 'lateCount', width: 130, align: 'right', sorter: (a, b) => a.lateCount - b.lateCount },
    { title: t('les.earlyCount'), dataIndex: 'earlyCount', width: 130, align: 'right', sorter: (a, b) => a.earlyCount - b.earlyCount },
    { title: t('les.total'), dataIndex: 'total', width: 120, align: 'right', defaultSortOrder: 'descend', sorter: (a, b) => a.total - b.total, render: (v: number) => <b>{v}</b> },
    { title: t('les.last'), dataIndex: 'lastDate', width: 120, render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '—') },
  ]

  const empty = applied === null ? <Empty description={t('les.pressQuery')} /> : <Empty description={t('les.empty')} />

  const toolbar = (
    <Space wrap>
      <Select<LeKind> value={kind} onChange={setKind} style={{ width: 180 }} aria-label={t('les.type')}
        options={[{ value: '', label: t('les.kindAll') }, { value: 'late', label: t('les.kindLate') }, { value: 'early', label: t('les.kindEarly') }]} />
      <DatePicker.RangePicker allowClear={false} format="DD/MM/YYYY" value={range} onChange={(v) => v?.[0] && v?.[1] && setRange([v[0], v[1]])}
        presets={[
          { label: t('att.thisMonth'), value: [dayjs().startOf('month'), dayjs()] },
          { label: t('att.lastMonth'), value: [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')] },
          { label: t('les.thisYear'), value: [dayjs().startOf('year'), dayjs()] },
          { label: t('les.lastYear'), value: [dayjs().subtract(1, 'year').startOf('year'), dayjs().subtract(1, 'year').endOf('year')] },
        ]} />
      <Select allowClear showSearch filterOption={foldFilter()} value={department} onChange={setDepartment} style={{ width: 190 }} placeholder={t('att.allDepts')}
        options={(depts.data ?? []).map((d) => ({ value: d, label: d }))} />
      <Input allowClear placeholder={t('les.employeePh')} value={employee} onChange={(e) => setEmployee(e.target.value)} onPressEnter={apply} style={{ width: 190 }} />
      <Button type="primary" loading={q.isFetching} onClick={apply}>{t('att.query')}</Button>
    </Space>
  )

  return (
    <div className="page wide">
      <PageBanner
        avatar={<Avatar size={56} icon={<ClockCircleOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.lateEarlyStats')} subtitle={t('nav.lateEarlyStatsDesc')}
        chips={applied ? [`${dayjs(applied.from).format('DD/MM/YYYY')} – ${dayjs(applied.to).format('DD/MM/YYYY')}`] : []}
        extra={<Button size="large" icon={<DownloadOutlined />} loading={exporting} onClick={onExport}>{t('att.export')}</Button>}
      />
      {errText && <Alert type="error" showIcon title={errText} style={{ marginBottom: 16 }} />}
      <Alert type="info" showIcon title={t('les.hint')} style={{ marginBottom: 16 }} />
      {tt && (
        <StatTiles items={[
          { label: t('les.tileLate'), value: tt.late.toLocaleString(), color: '#D48806' },
          { label: t('les.tileEarly'), value: tt.early.toLocaleString(), color: '#2F6FB0' },
          { label: t('les.tileEmployees'), value: tt.employees.toLocaleString(), color: 'var(--c-primary)' },
        ]} />
      )}
      <div className="list-table">
        <div style={{ marginBottom: 12 }}>{toolbar}</div>
        <Tabs
          items={[
            {
              key: 'detail', label: t('les.tabDetail'),
              children: (
                <DataTable<LeRow>
                  rowKey={(r) => `${r.kind}-${r.id}`} size="small" sticky={false} scroll={{ x: 1100 }}
                  loading={q.isFetching} columns={detailCols} dataSource={q.data?.rows ?? []} locale={{ emptyText: empty }}
                  pagination={{
                    current: page, pageSize, total: q.data?.total ?? 0, showSizeChanger: true, pageSizeOptions: [20, 50, 100],
                    showTotal: (n: number) => n.toLocaleString(), onChange: (p: number, s: number) => { setPage(p); setPageSize(s) },
                  }}
                />
              ),
            },
            {
              key: 'summary', label: t('les.tabSummary'),
              children: (
                <DataTable<LeSummary>
                  rowKey={(r) => r.employeeId} size="small" sticky={false} scroll={{ x: 900 }}
                  loading={q.isFetching} columns={summaryCols} dataSource={q.data?.summary ?? []} locale={{ emptyText: empty }}
                  pagination={{ defaultPageSize: 50, showSizeChanger: true, pageSizeOptions: [20, 50, 100], showTotal: (n: number) => n.toLocaleString() }}
                />
              ),
            },
          ]}
        />
      </div>
    </div>
  )
}
