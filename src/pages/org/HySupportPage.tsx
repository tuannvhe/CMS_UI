import { useMemo, useState } from 'react'
import { Alert, Avatar, Button, Card, DatePicker, Empty, Input, Modal, Popconfirm, Space, Statistic, Tabs, Tag, Upload } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { DeleteOutlined, DownloadOutlined, FileExcelOutlined, ReloadOutlined, TeamOutlined, UploadOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { hySupport, type HySupportAddResult, type HySupportExtra, type HySupportPerson, type HySupportRow, type HySupportSyncResult } from '../../api/hySupport'
import { hySupportRequests } from '../../api/hySupportRequests'
import { PageBanner } from '../../components/PageBanner'
import { FilterBar, FilterRow } from '../../components/FilterBar'
import { DataTable } from '../../components/DataTable'
import { usePinnedColumns } from '../../components/PinnedColumns'
import { useToast } from '../../hooks/useToast'

/** Buổi đi hỗ trợ Hưng Yên: danh sách người do HR nhập + thống kê số buổi theo lượt chấm máy HY. Khoá trang "hySupport". */
export default function HySupportPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  // Thống kê theo THÁNG dương lịch (từ ngày 1 đến cuối tháng), mặc định tháng hiện tại
  const [month, setMonth] = useState<Dayjs>(() => dayjs().startOf('month'))
  const m = month.format('YYYYMM')
  const [codes, setCodes] = useState('')
  const [note, setNote] = useState('')
  const [startDate, setStartDate] = useState<Dayjs | null>(null)
  const [exporting, setExporting] = useState(false)
  // Bổ sung ngày đi HY (HR thêm tay cho người không chấm ở máy HY)
  const [xCodes, setXCodes] = useState('')
  const [xRange, setXRange] = useState<[Dayjs, Dayjs] | null>(null)
  const [xReason, setXReason] = useState('')
  const extras = useQuery({ queryKey: ['hy-support', 'extras', m], queryFn: () => hySupport.extras(m), retry: false, placeholderData: (p) => p })

  const stats = useQuery({ queryKey: ['hy-support', 'stats', m], queryFn: () => hySupport.stats(m), retry: false, placeholderData: (p) => p })
  const people = useQuery({ queryKey: ['hy-support', 'people'], queryFn: () => hySupport.people(), retry: false, placeholderData: (p) => p })
  const refreshAll = () => qc.invalidateQueries({ queryKey: ['hy-support'] })

  const showResult = (r: HySupportAddResult) => {
    toast.success(t('hys.result', { added: r.added }))
    if (r.duplicate.length) toast.warning(t('hys.dup', { list: r.duplicate.join(', ') }))
    if (r.notFound.length) toast.warning(t('hys.notFound', { list: r.notFound.join(', ') }))
    if (r.invalid.length) toast.warning(t('hys.invalid', { list: r.invalid.join(', ') }))
    refreshAll()
  }
  const add = useMutation({ mutationFn: () => hySupport.add(codes, note || undefined, startDate?.format('YYYY-MM-DD')), onSuccess: (r) => { showResult(r); setCodes(''); setNote(''); setStartDate(null) }, onError: () => toast.error(t('hys.err.add')) })
  const addExtra = useMutation({
    mutationFn: () => hySupport.addExtras(xCodes, xRange![0].format('YYYY-MM-DD'), xRange![1].format('YYYY-MM-DD'), xReason),
    onSuccess: (r) => {
      toast.success(t('hys.extra.done', { added: r.added }))
      if (r.duplicate) toast.warning(t('hys.extra.dup', { count: r.duplicate }))
      if (r.notFound.length) toast.warning(t('hys.notFound', { list: r.notFound.join(', ') }))
      setXCodes(''); setXReason(''); setXRange(null); refreshAll()
    },
    onError: () => toast.error(t('hys.extra.err')),
  })
  const decideExtra = useMutation({
    mutationFn: (v: { id: number; ok: boolean }) => v.ok ? hySupportRequests.approve([v.id]) : hySupportRequests.reject([v.id], t('hysr.adminRejected')),
    onSuccess: () => { refreshAll() },
    onError: () => toast.error(t('hysr.err.generic')),
  })
  const removeExtra = useMutation({ mutationFn: (id: number) => hySupport.removeExtra(id), onSuccess: () => { toast.success(t('hys.removed')); refreshAll() }, onError: () => toast.error(t('hys.err.remove')) })
  const remove = useMutation({ mutationFn: (id: number) => hySupport.remove(id), onSuccess: () => { toast.success(t('hys.removed')); refreshAll() }, onError: () => toast.error(t('hys.err.remove')) })

  const [syncing, setSyncing] = useState(false)
  // Đẩy file HR: xem trước số người thêm / cập nhật / xoá, xác nhận rồi mới áp dụng.
  const doSync = async (file: File) => {
    setSyncing(true)
    try {
      const pre = await hySupport.sync(file, true)
      const detail = (r: HySupportSyncResult) => (
        <div>
          <p>{t('hys.sync.summary', { added: r.added, updated: r.updated, removed: r.removed, unchanged: r.unchanged })}</p>
          {r.removedCodes.length > 0 && <p><b>{t('hys.sync.removedList')}</b> {r.removedCodes.slice(0, 40).join(', ')}{r.removedCodes.length > 40 ? ` … (+${r.removedCodes.length - 40})` : ''}</p>}
          {r.notFound.length > 0 && <p><b>{t('hys.sync.notFoundList')}</b> {r.notFound.slice(0, 40).join(', ')}{r.notFound.length > 40 ? ` … (+${r.notFound.length - 40})` : ''}</p>}
        </div>
      )
      Modal.confirm({
        title: t('hys.sync.title'), content: detail(pre), okText: t('hys.sync.apply'), cancelText: t('hys.sync.cancel'), width: 560,
        onOk: async () => {
          try { const r = await hySupport.sync(file, false); toast.success(t('hys.sync.done', { added: r.added, updated: r.updated, removed: r.removed })); refreshAll() } catch { toast.error(t('hys.err.add')) }
        },
      })
    } catch { toast.error(t('hys.err.add')) } finally { setSyncing(false) }
  }

  const doExport = async () => {
    setExporting(true)
    try { await hySupport.exportExcel(m) } catch { toast.error(t('hys.err.export')) } finally { setExporting(false) }
  }

  const dash = <span className="cell-muted">—</span>
  const statCols = useMemo<ColumnsType<HySupportRow>>(() => [
    { title: t('hys.col.code'), dataIndex: 'employeeId', key: 'employeeId', width: 120 },
    { title: t('hys.col.name'), dataIndex: 'fullName', key: 'fullName', width: 220, render: (v: string | null) => v ? <b>{v}</b> : dash },
    { title: t('hys.col.dept'), dataIndex: 'department', key: 'department', width: 240, render: (v: string | null) => v || dash },
    { title: t('hys.col.type'), dataIndex: 'registerType', key: 'registerType', width: 130, render: (v: string | null) => v || dash },
    { title: t('hys.col.sessions'), dataIndex: 'sessions', key: 'sessions', width: 100, sorter: (a, b) => a.sessions - b.sessions, render: (v: number) => <Tag color={v > 0 ? 'blue' : 'default'}>{v}</Tag> },
    {
      title: t('hys.col.days'), key: 'days', width: 520,
      render: (_: unknown, r: HySupportRow) => r.days.length === 0 ? dash : (
        <Space size={[4, 4]} wrap>
          {r.days.map((d) => (
            <Tag key={d.date} color={d.manual ? 'orange' : 'blue'} title={d.manual ? t('hys.extra.tip') : t('hys.scans', { count: d.scans })}>{dayjs(d.date).format('DD/MM')}{d.manual ? '*' : ''}</Tag>
          ))}
        </Space>
      ),
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [t])
  const statPinned = usePinnedColumns<HySupportRow>('hysupport.stats', statCols, ['employeeId'])

  const peopleCols = useMemo<ColumnsType<HySupportPerson>>(() => [
    { title: t('hys.col.code'), dataIndex: 'employeeId', key: 'employeeId', width: 120 },
    { title: t('hys.col.name'), dataIndex: 'fullName', key: 'fullName', width: 240, render: (v: string | null) => v ? <b>{v}</b> : dash },
    { title: t('hys.col.dept'), dataIndex: 'department', key: 'department', width: 260, render: (v: string | null) => v || dash },
    { title: t('hys.col.position'), dataIndex: 'position', key: 'position', width: 100, render: (v: string | null) => v || dash },
    { title: t('hys.col.shift'), dataIndex: 'shift', key: 'shift', width: 120, render: (v: string | null) => v || dash },
    { title: t('hys.col.type'), dataIndex: 'registerType', key: 'registerType', width: 130, render: (v: string | null) => v || dash },
    { title: t('hys.col.start'), dataIndex: 'startDate', key: 'startDate', width: 130, render: (v: string | null) => v ? dayjs(v).format('DD/MM/YYYY') : dash },
    { title: t('hys.col.note'), dataIndex: 'note', key: 'note', width: 200, render: (v: string | null) => v || dash },
    {
      title: t('hys.col.action'), key: 'action', width: 80, fixed: 'right',
      render: (_: unknown, r: HySupportPerson) => (
        <Popconfirm title={t('hys.removeConfirm')} onConfirm={() => remove.mutate(r.id)}>
          <Button size="small" danger icon={<DeleteOutlined />} aria-label={t('hys.remove')} />
        </Popconfirm>
      ),
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [t])
  const peoplePinned = usePinnedColumns<HySupportPerson>('hysupport.people', peopleCols, ['employeeId'])

  const extraCols = useMemo<ColumnsType<HySupportExtra>>(() => [
    { title: t('hys.col.code'), dataIndex: 'employeeId', key: 'employeeId', width: 120 },
    { title: t('hys.col.name'), dataIndex: 'fullName', key: 'fullName', width: 220, render: (v: string | null) => v ? <b>{v}</b> : dash },
    { title: t('hys.col.dept'), dataIndex: 'department', key: 'department', width: 220, render: (v: string | null) => v || dash },
    { title: t('hys.extra.date'), dataIndex: 'date', key: 'date', width: 120, render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: t('hys.extra.reason'), dataIndex: 'reason', key: 'reason', width: 280 },
    { title: t('hys.extra.by'), dataIndex: 'createdBy', key: 'createdBy', width: 110, render: (v: string | null) => v || dash },
    { title: t('hysr.status'), dataIndex: 'status', key: 'status', width: 110, render: (v: 'pending' | 'approved' | 'rejected', r: HySupportExtra) => <Tag color={v === 'approved' ? 'green' : v === 'pending' ? 'orange' : 'red'} title={r.rejectReason ?? r.decidedBy ?? ''}>{t(`hysr.st.${v}`)}</Tag> },
    {
      title: t('hys.col.action'), key: 'action', width: 150, fixed: 'right',
      render: (_: unknown, r: HySupportExtra) => (
        <Space size={4}>
        {r.status === 'pending' && <Button size="small" type="primary" onClick={() => decideExtra.mutate({ id: r.id, ok: true })}>{t('hysr.approve')}</Button>}
        {r.status === 'pending' && <Button size="small" danger onClick={() => decideExtra.mutate({ id: r.id, ok: false })}>{t('hysr.reject')}</Button>}
        <Popconfirm title={t('hys.extra.removeConfirm')} onConfirm={() => removeExtra.mutate(r.id)}>
          <Button size="small" danger icon={<DeleteOutlined />} aria-label={t('hys.remove')} />
        </Popconfirm>
        </Space>
      ),
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [t])

  const s = stats.data
  const empty = <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('hys.empty')} />

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<TeamOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.hySupport')} subtitle={t('nav.hySupportDesc')} />
      <Alert type="info" showIcon style={{ margin: '12px 0' }} title={t('hys.hint')} />
      <Card size="small" style={{ margin: '12px 0' }}>
        <FilterBar>
          <FilterRow kind="find">
            <span>{t('hys.month')}</span>
            <DatePicker picker="month" allowClear={false} value={month} format="MM/YYYY" onChange={(v) => v && setMonth(v.startOf('month'))} />
            {s && <span className="cell-muted">{t('hys.period', { from: dayjs(s.from).format('DD/MM/YYYY'), to: dayjs(s.to).format('DD/MM/YYYY') })}</span>}
            <Button icon={<ReloadOutlined />} onClick={refreshAll} loading={stats.isFetching}>{t('hys.refresh')}</Button>
            <Button icon={<FileExcelOutlined />} onClick={doExport} loading={exporting} disabled={!s?.people}>{t('hys.export')}</Button>
          </FilterRow>
        </FilterBar>
      </Card>
      {(stats.isError || people.isError) && <Alert type="error" showIcon style={{ marginBottom: 12 }} title={t('hys.err.load')} />}
      <Tabs items={[
        {
          key: 'stats', label: t('hys.tab.stats'), children: (
            <>
              <Card size="small" style={{ marginBottom: 12 }}>
                <Space size={40} wrap>
                  <Statistic title={t('hys.sum.people')} value={s?.people ?? 0} />
                  <Statistic title={t('hys.sum.went')} value={s?.went ?? 0} />
                  <Statistic title={t('hys.sum.sessions')} value={s?.totalSessions ?? 0} />
                </Space>
              </Card>
              <DataTable<HySupportRow> rowKey="employeeId" loading={stats.isFetching} columns={statPinned.columns} dataSource={s?.rows ?? []}
                scroll={{ x: 1300, y: 'calc(100vh - 520px)' }} filterResetKey={m} locale={{ emptyText: empty }}
                pagination={{ pageSize: 50, pageSizeOptions: [25, 50, 100, 200], showSizeChanger: true, showTotal: (n) => t('hys.found', { count: n }) }} />
            </>
          ),
        },
        {
          key: 'extra', label: t('hys.tab.extra'), children: (
            <>
              <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={t('hys.extra.hint')} />
              <Card size="small" title={t('hys.extra.title')} style={{ marginBottom: 12 }}>
                <Space orientation="vertical" style={{ width: '100%' }}>
                  <Input.TextArea rows={3} value={xCodes} onChange={(e) => setXCodes(e.target.value)} placeholder={t('hys.extra.codes')} />
                  <Space wrap>
                    <DatePicker.RangePicker value={xRange} onChange={(v) => setXRange(v && v[0] && v[1] ? [v[0], v[1]] : null)} format="DD/MM/YYYY" />
                    <Input style={{ width: 360 }} maxLength={200} value={xReason} onChange={(e) => setXReason(e.target.value)} placeholder={t('hys.extra.reasonPh')} />
                    <Button type="primary" loading={addExtra.isPending} disabled={!xCodes.trim() || !xRange || !xReason.trim()} onClick={() => addExtra.mutate()}>{t('hys.extra.btn')}</Button>
                  </Space>
                </Space>
              </Card>
              <DataTable<HySupportExtra> rowKey="id" loading={extras.isFetching} columns={extraCols} dataSource={extras.data ?? []}
                scroll={{ x: 1150, y: 'calc(100vh - 640px)' }} filterResetKey={m} locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('hys.extra.empty')} /> }}
                pagination={{ pageSize: 50, pageSizeOptions: [25, 50, 100, 200], showSizeChanger: true, showTotal: (n) => t('hys.found', { count: n }) }} />
            </>
          ),
        },
        {
          key: 'people', label: t('hys.tab.people'), children: (
            <>
              <Card size="small" title={t('hys.add.title')} style={{ marginBottom: 12 }}>
                <Space orientation="vertical" style={{ width: '100%' }}>
                  <Input.TextArea rows={4} value={codes} onChange={(e) => setCodes(e.target.value)} placeholder={t('hys.add.placeholder')} />
                  <Space wrap>
                    <DatePicker value={startDate} onChange={setStartDate} format="DD/MM/YYYY" placeholder={t('hys.add.start')} />
                    <Input style={{ width: 280 }} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('hys.add.note')} />
                    <Button type="primary" loading={add.isPending} disabled={!codes.trim()} onClick={() => add.mutate()}>{t('hys.add.btn')}</Button>
                    <Upload accept=".xlsx" showUploadList={false} beforeUpload={(f) => { void doSync(f); return false }}>
                      <Button icon={<UploadOutlined />} loading={syncing}>{t('hys.add.excel')}</Button>
                    </Upload>
                    <Button icon={<DownloadOutlined />} onClick={() => hySupport.template(false).catch(() => toast.error(t('hys.err.export')))}>{t('hys.tpl.blank')}</Button>
                    <Button icon={<DownloadOutlined />} onClick={() => hySupport.template(true).catch(() => toast.error(t('hys.err.export')))}>{t('hys.tpl.current')}</Button>
                  </Space>
                </Space>
              </Card>
              <DataTable<HySupportPerson> rowKey="id" loading={people.isFetching} columns={peoplePinned.columns} dataSource={people.data ?? []}
                scroll={{ x: 1400, y: 'calc(100vh - 560px)' }} locale={{ emptyText: empty }}
                pagination={{ pageSize: 50, pageSizeOptions: [25, 50, 100, 200], showSizeChanger: true, showTotal: (n) => t('hys.found', { count: n }) }} />
            </>
          ),
        },
      ]} />
    </div>
  )
}
