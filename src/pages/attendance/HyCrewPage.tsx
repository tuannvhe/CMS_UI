import { useMemo, useState } from 'react'
import { Alert, Avatar, Button, Card, DatePicker, Empty, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Table, Tabs, Tag, Tooltip, Upload } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { CalendarOutlined, DeleteOutlined, EditOutlined, UploadOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { hyCrew, type HyCrewImportResult, type HyCrewKind, type HyCrewPerson, type HyCrewScheduleDay } from '../../api/hyCrew'
import { PageBanner } from '../../components/PageBanner'
import { DataTable } from '../../components/DataTable'
import { AppModal } from '../../components/AppModal'
import { useToast } from '../../hooks/useToast'

const CREWS = ['A', 'B', 'C'] as const
const KIND_COLOR: Record<HyCrewKind, string> = { day: 'gold', night: 'geekblue', rest: 'default' }

/** 2026-12-29 [Truong] - Lịch kíp nhà máy Hưng Yên: danh sách công nhân đi kíp A/B/C (bảng công tính theo lịch kíp từ ngày chuyển kíp). Khoá trang "hyCrew". */
export default function HyCrewPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const people = useQuery({ queryKey: ['hy-crew', 'list'], queryFn: hyCrew.list, retry: false })
  const refresh = () => qc.invalidateQueries({ queryKey: ['hy-crew'] })

  // Thêm / cập nhật 1 người
  const [code, setCode] = useState('')
  const [crew, setCrew] = useState<string>('A')
  const [start, setStart] = useState<Dayjs | null>(dayjs('2026-12-07'))
  const errList = (r: HyCrewImportResult) => r.errors.map((e) => `${e.row ? `#${e.row} ` : ''}${e.employeeId}: ${t(`hyc.rowErr.${e.code}`)}`)
  const add = useMutation({
    mutationFn: () => hyCrew.add(code.trim(), crew, start!.format('YYYY-MM-DD')),
    onSuccess: (r) => {
      if (r.errors.length) toast.warning(errList(r).join('; '))
      else { toast.success(t('hyc.saved')); setCode('') }
      refresh()
    },
    onError: () => toast.error(t('hyc.err.save')),
  })

  // Nhập Excel: xem trước rồi mới áp dụng
  const [importing, setImporting] = useState(false)
  const doImport = async (file: File) => {
    setImporting(true)
    try {
      const pre = await hyCrew.importFile(file, true)
      const errs = errList(pre)
      Modal.confirm({
        title: t('hyc.imp.title'), width: 600, okText: t('hyc.imp.apply'), cancelText: t('hyc.imp.cancel'), okButtonProps: { disabled: pre.added + pre.updated === 0 },
        content: (
          <div>
            <p>{t('hyc.imp.summary', { added: pre.added, updated: pre.updated, unchanged: pre.unchanged })}</p>
            {errs.length > 0 && <p><b>{t('hyc.imp.errors', { count: errs.length })}</b> {errs.slice(0, 30).join('; ')}{errs.length > 30 ? ` … (+${errs.length - 30})` : ''}</p>}
          </div>
        ),
        onOk: async () => {
          try { const r = await hyCrew.importFile(file, false); toast.success(t('hyc.imp.done', { added: r.added, updated: r.updated })); refresh() } catch { toast.error(t('hyc.err.save')) }
        },
      })
    } catch { toast.error(t('hyc.err.file')) } finally { setImporting(false) }
  }

  // Sửa 1 người
  const [editing, setEditing] = useState<HyCrewPerson | null>(null)
  const [eCrew, setECrew] = useState('A')
  const [eStart, setEStart] = useState<Dayjs | null>(null)
  const [eEnd, setEEnd] = useState<Dayjs | null>(null)
  const [eNote, setENote] = useState('')
  const openEdit = (r: HyCrewPerson) => { setEditing(r); setECrew(r.crew); setEStart(dayjs(r.startDate)); setEEnd(r.endDate ? dayjs(r.endDate) : null); setENote(r.note ?? '') }
  const save = useMutation({
    mutationFn: () => hyCrew.update(editing!.id, { crew: eCrew, startDate: eStart!.format('YYYY-MM-DD'), endDate: eEnd ? eEnd.format('YYYY-MM-DD') : null, note: eNote.trim() || null }),
    onSuccess: () => { toast.success(t('hyc.saved')); setEditing(null); refresh() },
    onError: () => toast.error(t('hyc.err.save')),
  })
  const remove = useMutation({ mutationFn: (id: number) => hyCrew.remove(id), onSuccess: () => { toast.success(t('hyc.removed')); refresh() }, onError: () => toast.error(t('hyc.err.save')) })

  // Lịch kíp để đối chiếu
  const [from, setFrom] = useState<Dayjs>(() => dayjs().startOf('day'))
  const [days, setDays] = useState(14)
  const schedule = useQuery({ queryKey: ['hy-crew', 'schedule', from.format('YYYY-MM-DD'), days], queryFn: () => hyCrew.schedule(from.format('YYYY-MM-DD'), days), retry: false })

  const dash = <span className="cell-muted">—</span>
  const cols = useMemo<ColumnsType<HyCrewPerson>>(() => [
    { title: t('hyc.col.code'), dataIndex: 'employeeId', key: 'employeeId', width: 110 },
    { title: t('hyc.col.name'), dataIndex: 'fullName', key: 'fullName', width: 220, render: (v: string | null) => v ? <b>{v}</b> : dash },
    { title: t('hyc.col.dept'), dataIndex: 'department', key: 'department', width: 220, render: (v: string | null) => v || dash },
    {
      title: t('hyc.col.crew'), dataIndex: 'crew', key: 'crew', width: 80, align: 'center',
      filters: CREWS.map((c) => ({ text: c, value: c })), onFilter: (v, r) => r.crew === v, render: (v: string) => <Tag color="blue">{v}</Tag>,
    },
    { title: t('hyc.col.start'), dataIndex: 'startDate', key: 'startDate', width: 130, render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: t('hyc.col.end'), dataIndex: 'endDate', key: 'endDate', width: 130, render: (v: string | null) => v ? dayjs(v).format('DD/MM/YYYY') : dash },
    { title: t('hyc.col.note'), dataIndex: 'note', key: 'note', width: 200, render: (v: string | null) => v || dash },
    {
      title: t('hyc.col.action'), key: 'action', width: 100, fixed: 'right',
      render: (_: unknown, r: HyCrewPerson) => (
        <Space size={4}>
          <Tooltip title={t('hyc.edit')}><Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} aria-label={t('hyc.edit')} /></Tooltip>
          <Popconfirm title={t('hyc.removeConfirm')} onConfirm={() => remove.mutate(r.id)}>
            <Tooltip title={t('hyc.remove')}><Button size="small" danger icon={<DeleteOutlined />} aria-label={t('hyc.remove')} /></Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [t])

  const scheduleCols = useMemo<ColumnsType<HyCrewScheduleDay>>(() => [
    { title: t('hyc.col.date'), dataIndex: 'date', key: 'date', width: 120, render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: t('hyc.col.dow'), key: 'dow', width: 80, render: (_: unknown, r: HyCrewScheduleDay) => { const d = dayjs(r.date).day(); return <span style={d === 0 ? { color: '#d92d20' } : undefined}>{d === 0 ? 'CN' : `T${d + 1}`}</span> } },
    ...CREWS.map((c) => ({
      title: t('hyc.tag', { crew: c, kind: '' }).replace(/ · $/, ''), key: c, width: 110, align: 'center' as const,
      render: (_: unknown, r: HyCrewScheduleDay) => { const k = r[c.toLowerCase() as 'a' | 'b' | 'c']; return <Tag color={KIND_COLOR[k]} style={{ marginInlineEnd: 0 }}>{t(`hyc.kind.${k}`)}</Tag> },
    })),
  ], [t])

  const crewOptions = CREWS.map((c) => ({ value: c, label: c }))

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<CalendarOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.hyCrew')} subtitle={t('nav.hyCrewDesc')} />
      <Alert type="info" showIcon style={{ margin: '12px 0' }} title={t('hyc.hint')} />
      {people.isError && <Alert type="error" showIcon style={{ marginBottom: 12 }} title={t('hyc.err.load')} />}
      <Tabs items={[
        {
          key: 'people', label: t('hyc.tab.people'), children: (
            <>
              <Card size="small" title={t('hyc.add.title')} style={{ marginBottom: 12 }}>
                <Space wrap>
                  <Input style={{ width: 160 }} value={code} onChange={(e) => setCode(e.target.value)} placeholder={t('hyc.add.code')} maxLength={50} />
                  <Select style={{ width: 90 }} value={crew} onChange={setCrew} options={crewOptions} aria-label={t('hyc.add.crew')} />
                  <DatePicker value={start} onChange={setStart} format="DD/MM/YYYY" placeholder={t('hyc.add.start')} />
                  <Button type="primary" loading={add.isPending} disabled={!code.trim() || !start} onClick={() => add.mutate()}>{t('hyc.add.btn')}</Button>
                  <Upload accept=".xlsx" showUploadList={false} beforeUpload={(f) => { void doImport(f); return false }}>
                    <Tooltip title={t('hyc.imp.hint')}><Button icon={<UploadOutlined />} loading={importing}>{t('hyc.add.excel')}</Button></Tooltip>
                  </Upload>
                </Space>
              </Card>
              <DataTable<HyCrewPerson> rowKey="id" loading={people.isFetching} columns={cols} dataSource={people.data ?? []}
                scroll={{ x: 1200, y: 'calc(100vh - 520px)' }} locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('hyc.empty')} /> }}
                pagination={{ pageSize: 100, pageSizeOptions: [50, 100, 200, 500], showSizeChanger: true, showTotal: (n) => t('hyc.found', { count: n }) }} />
            </>
          ),
        },
        {
          key: 'schedule', label: t('hyc.tab.schedule'), children: (
            <>
              <Space wrap style={{ marginBottom: 12 }}>
                <span>{t('hyc.from')}</span>
                <DatePicker value={from} allowClear={false} format="DD/MM/YYYY" onChange={(v) => v && setFrom(v)} />
                <span>{t('hyc.days')}</span>
                <InputNumber min={1} max={62} value={days} onChange={(v) => setDays(Math.min(62, Math.max(1, Number(v) || 14)))} />
              </Space>
              <Table<HyCrewScheduleDay> size="small" rowKey="date" loading={schedule.isFetching} columns={scheduleCols} dataSource={schedule.data ?? []} pagination={false} scroll={{ y: 'calc(100vh - 460px)' }} />
            </>
          ),
        },
      ]} />
      <AppModal open={!!editing} onClose={() => !save.isPending && setEditing(null)} size="sm" icon={<EditOutlined />}
        title={t('hyc.editTitle', { name: editing?.fullName ?? editing?.employeeId ?? '' })} subtitle={editing?.employeeId}
        okText={t('hyc.add.btn')} cancelText={t('hyc.imp.cancel')} okLoading={save.isPending} okDisabled={!eStart || (!!eEnd && !!eStart && eEnd.isBefore(eStart, 'day'))}
        onOk={() => save.mutate()}>
        <Form layout="vertical">
          <Form.Item label={t('hyc.col.crew')} required><Select value={eCrew} onChange={setECrew} options={crewOptions} /></Form.Item>
          <Form.Item label={t('hyc.col.start')} required><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" value={eStart} onChange={setEStart} allowClear={false} /></Form.Item>
          <Form.Item label={t('hyc.col.end')} extra={t('hyc.endHint')}>
            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" value={eEnd} onChange={setEEnd} disabledDate={(d) => !!eStart && d.isBefore(eStart, 'day')} />
          </Form.Item>
          <Form.Item label={t('hyc.col.note')}><Input maxLength={200} value={eNote} onChange={(e) => setENote(e.target.value)} /></Form.Item>
        </Form>
      </AppModal>
    </div>
  )
}
