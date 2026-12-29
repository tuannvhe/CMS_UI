import { useMemo, useState } from 'react'
import { Alert, Avatar, Button, DatePicker, Dropdown, Form, Input, InputNumber, Popconfirm, Select, Space, Switch, Tabs, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { BarChartOutlined, DeleteOutlined, DownloadOutlined, EditOutlined, FormOutlined, PlusOutlined, TeamOutlined, TrophyOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { march, type MarchEvent, type MarchEventInput, type MarchPersonStat } from '../../api/march'
import { AppModal } from '../../components/AppModal'
import { DataTable } from '../../components/DataTable'
import { PageBanner } from '../../components/PageBanner'
import { SearchBox } from '../../components/SearchBox'
import { SqlNotReady } from '../../components/SqlNotReady'
import { StatTiles } from '../../components/StatTiles'
import { useToast } from '../../hooks/useToast'
import { foldText } from '../../utils/search'
import { MarchMembersModal } from './MarchMembersModal'
import { MarchFormModal } from './MarchFormModal'
import { MarchResultsModal } from './MarchResultsModal'
import { dateRange, DAY, isNotReady, marchError } from './marchShared'
import './march.css'

type Open = { kind: 'people' | 'form' | 'results'; id: number } | null

/** Quản lý hành quân: đợt đi (ngày đi, ngày về), người đi, câu hỏi và kết quả form đánh giá, thống kê ai đã đi. */
export default function MarchManagePage() {
  const { t } = useTranslation()
  const events = useQuery({ queryKey: ['march', 'events'], queryFn: march.events, retry: false })
  const banner = <PageBanner avatar={<Avatar size={56} icon={<TrophyOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />} title={t('nav.marchManage')} subtitle={t('nav.marchManageDesc')} />
  if (events.isError) return <div className="page wide">{banner}<SqlNotReady title={isNotReady(events.error) ? t('mc.notReady') : marchError(t, events.error)} onRetry={() => events.refetch()} loading={events.isFetching} /></div>
  return (
    <div className="page wide">
      {banner}
      <Tabs defaultActiveKey="events" items={[
        { key: 'events', label: t('mc.m.tabEvents'), children: <EventsTab rows={events.data ?? []} loading={events.isLoading} /> },
        { key: 'people', label: t('mc.m.tabPeople'), children: <PeopleTab /> },
      ]} />
    </div>
  )
}

function EventsTab({ rows, loading }: { rows: MarchEvent[]; loading: boolean }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const [edit, setEdit] = useState<MarchEvent | 'new' | null>(null)
  const [open, setOpen] = useState<Open>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['march'] })
  const cancel = useMutation({ mutationFn: (v: { id: number; undo: boolean }) => march.cancel(v.id, v.undo), onSuccess: () => { toast.success(t('mc.saved')); refresh() }, onError: (e) => toast.error(marchError(t, e)) })
  const excel = useMutation({ mutationFn: (v: { id: number; roster: boolean }) => (v.roster ? march.exportRoster(v.id) : march.exportEvent(v.id)), onError: (e) => toast.error(marchError(t, e)) })
  const status = (r: MarchEvent) => {
    if (r.status === 'cancelled') return <Tag>{t('mc.m.cancelled')}</Tag>
    const today = dayjs().startOf('day')
    if (today.isBefore(dayjs(r.startDate))) return <Tag color="blue">{t('mc.m.upcoming')}</Tag>
    return today.isAfter(dayjs(r.endDate)) ? <Tag color="green">{t('mc.m.done')}</Tag> : <Tag color="orange">{t('mc.m.running')}</Tag>
  }
  const columns: ColumnsType<MarchEvent> = [
    { title: t('mc.m.title'), dataIndex: 'title', width: 230, render: (v: string, r) => <div style={{ minWidth: 200, maxWidth: 420, whiteSpace: 'normal' }}><a onClick={() => setOpen({ kind: 'people', id: r.id })}><b>{v}</b></a><div className="cell-muted">{[r.roundNo ? t('mc.round', { n: r.roundNo }) : '', r.location].filter(Boolean).join(' · ')}</div></div> },
    { title: t('mc.dates'), width: 185, render: (_: unknown, r) => dateRange(r.startDate, r.endDate) },
    { title: t('mc.m.people'), width: 105, render: (_: unknown, r) => <div><b>{r.members - r.absent}</b>{r.absent > 0 && <div className="cell-muted">{t('mc.m.absentN', { n: r.absent })}</div>}{r.failed > 0 && <div className="mc-bad">{t('mc.m.failedN', { n: r.failed })}</div>}</div> },
    { title: t('mc.m.reviews'), width: 130, render: (_: unknown, r) => !r.surveyOn ? <span className="cell-muted">{t('mc.st.off')}</span> : r.surveyState === 'waiting' ? <span className="cell-muted">{t('mc.st.waiting')}</span> : <Tag color={r.responses >= r.members - r.absent ? 'green' : 'orange'}>{r.responses}/{r.members - r.absent}</Tag> },
    { title: t('mc.m.status'), width: 110, render: (_: unknown, r) => status(r) },
    {
      title: '', key: 'act', width: 270, render: (_: unknown, r) => (
        <Space wrap size={4} style={{ width: 252 }}>
          <Button size="small" type="primary" icon={<TeamOutlined />} onClick={() => setOpen({ kind: 'people', id: r.id })}>{t('mc.m.btnPeople')}</Button>
          <Button size="small" icon={<BarChartOutlined />} onClick={() => setOpen({ kind: 'results', id: r.id })}>{t('mc.m.btnResults')}</Button>
          <Button size="small" icon={<EditOutlined />} title={t('mc.m.edit')} onClick={() => setEdit(r)}>{t('mc.m.btnEdit')}</Button>
          <Button size="small" icon={<FormOutlined />} title={t('mc.m.formEdit')} onClick={() => setOpen({ kind: 'form', id: r.id })}>{t('mc.m.btnForm')}</Button>
          <Dropdown trigger={['click']} menu={{ items: [{ key: 'roster', label: t('mc.m.exportRoster') }, { key: 'results', label: t('mc.m.exportResults') }], onClick: ({ key }) => excel.mutate({ id: r.id, roster: key === 'roster' }) }}>
            <Button size="small" icon={<DownloadOutlined />} loading={excel.isPending && excel.variables?.id === r.id}>Excel</Button>
          </Dropdown>
          {r.status === 'active'
            ? <Popconfirm title={t('mc.m.cancelAsk')} styles={{ root: { maxWidth: 340 } }} okText={t('mc.m.cancel')} cancelText={t('mc.close')} onConfirm={() => cancel.mutate({ id: r.id, undo: false })}><Button size="small" danger icon={<DeleteOutlined />} aria-label={t('mc.m.cancel')} title={t('mc.m.cancel')} /></Popconfirm>
            : <Button size="small" onClick={() => cancel.mutate({ id: r.id, undo: true })}>{t('mc.m.restore')}</Button>}
        </Space>
      ),
    },
  ]
  const current = open ? rows.find((r) => r.id === open.id) : undefined
  return (
    <>
      <DataTable<MarchEvent> rowKey="id" loading={loading} columns={columns} dataSource={rows} pagination={{ pageSize: 15, showSizeChanger: false }}
        toolbar={<Button type="primary" icon={<PlusOutlined />} onClick={() => setEdit('new')}>{t('mc.m.create')}</Button>} />
      {edit && <EventModal event={edit === 'new' ? null : edit} nextRound={Math.max(0, ...rows.map((r) => r.roundNo ?? 0)) + 1} onClose={() => setEdit(null)} onCreated={(id) => setOpen({ kind: 'people', id })} />}
      {current && open?.kind === 'people' && <MarchMembersModal event={current} onClose={() => setOpen(null)} />}
      {current && open?.kind === 'form' && <MarchFormModal event={current} onClose={() => setOpen(null)} />}
      {current && open?.kind === 'results' && <MarchResultsModal event={current} onClose={() => setOpen(null)} />}
    </>
  )
}

interface EventForm { roundNo: number | null; title: string; range: [Dayjs, Dayjs]; location?: string; note?: string; surveyOn: boolean; surveyCloseDate?: Dayjs | null }

function EventModal({ event, nextRound, onClose, onCreated }: { event: MarchEvent | null; nextRound: number; onClose: () => void; onCreated: (id: number) => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const [form] = Form.useForm<EventForm>()
  const surveyOn = Form.useWatch('surveyOn', form) ?? event?.surveyOn ?? true
  const range = Form.useWatch('range', form)
  const save = useMutation({
    mutationFn: async (v: EventForm) => {
      const b: MarchEventInput = {
        roundNo: v.roundNo ?? null, title: v.title.trim(), startDate: v.range[0].format('YYYY-MM-DD'), endDate: v.range[1].format('YYYY-MM-DD'), location: v.location?.trim(), note: v.note?.trim(),
        surveyOn: v.surveyOn, surveyCloseDate: v.surveyOn && v.surveyCloseDate ? v.surveyCloseDate.format('YYYY-MM-DD') : null,
      }
      if (event) { await march.update(event.id, b); return null }
      return (await march.create(b)).id
    },
    onSuccess: async (id) => { toast.success(t('mc.saved')); await qc.invalidateQueries({ queryKey: ['march'] }); onClose(); if (id) onCreated(id) },
    onError: (e) => toast.error(marchError(t, e)),
  })
  const initial: Partial<EventForm> = event
    ? { roundNo: event.roundNo, title: event.title, range: [dayjs(event.startDate), dayjs(event.endDate)], location: event.location ?? '', note: event.note ?? '', surveyOn: event.surveyOn, surveyCloseDate: event.surveyCloseDate ? dayjs(event.surveyCloseDate) : null }
    : { roundNo: nextRound, title: '', location: '', note: '', surveyOn: true, surveyCloseDate: null }
  return (
    <AppModal open onClose={onClose} size="sm" icon={<TrophyOutlined />} title={event ? t('mc.m.edit') : t('mc.m.create')} subtitle={event?.title} okText={t('mc.save')} cancelText={t('mc.close')} okLoading={save.isPending} onOk={() => form.submit()}>
      <Form<EventForm> form={form} layout="vertical" initialValues={initial} onFinish={(v) => save.mutate(v)}>
        <Form.Item name="title" label={t('mc.m.title')} rules={[{ required: true, whitespace: true }]}><Input maxLength={200} placeholder={t('mc.m.titlePh')} /></Form.Item>
        <Form.Item name="range" label={t('mc.dates')} rules={[{ required: true }]}><DatePicker.RangePicker format={DAY} style={{ width: '100%' }} placeholder={[t('mc.from'), t('mc.to')]} /></Form.Item>
        <Space size={12} align="start" style={{ width: '100%' }} styles={{ item: { flex: 1 } }}>
          <Form.Item name="roundNo" label={t('mc.m.roundNo')}><InputNumber min={1} max={9999} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="location" label={t('mc.location')}><Input maxLength={200} /></Form.Item>
        </Space>
        <Form.Item name="surveyOn" label={t('mc.m.surveyOn')} valuePropName="checked" extra={t('mc.m.surveyOnHint')}><Switch /></Form.Item>
        {surveyOn && <Form.Item name="surveyCloseDate" label={t('mc.m.closeDate')} extra={t('mc.m.closeDateHint')}><DatePicker format={DAY} style={{ width: '100%' }} disabledDate={(d) => !!range?.[1] && !d.isAfter(range[1], 'day')} /></Form.Item>}
        <Form.Item name="note" label={t('mc.m.note')}><Input.TextArea rows={2} maxLength={1000} /></Form.Item>
      </Form>
    </AppModal>
  )
}

/** Ai đã đi, đi mấy lần, những đợt nào (không tính người đánh dấu không đi và đợt đã huỷ). */
function PeopleTab() {
  const { t } = useTranslation()
  const toast = useToast()
  const q = useQuery({ queryKey: ['march', 'stats'], queryFn: march.stats, retry: false })
  const events = useQuery({ queryKey: ['march', 'events'], queryFn: march.events, retry: false })
  const [search, setSearch] = useState('')
  const [dept, setDept] = useState<string>()
  const excel = useMutation({ mutationFn: march.exportStats, onError: (e) => toast.error(marchError(t, e)) })
  const all = useMemo(() => q.data ?? [], [q.data])
  const depts = useMemo(() => [...new Set(all.map((p) => p.department).filter((d): d is string => !!d))].sort((a, b) => a.localeCompare(b)), [all])
  const rows = useMemo(() => {
    const k = foldText(search)
    return all.filter((p) => (!dept || p.department === dept) && (!k || foldText(`${p.fullName ?? ''} ${p.personKey} ${p.department ?? ''}`).includes(k)))
  }, [all, search, dept])
  const gone = (events.data ?? []).filter((e) => e.status === 'active' && !dayjs(e.startDate).isAfter(dayjs()))
  const owing = gone.filter((e) => e.surveyState === 'open').reduce((n, e) => n + e.members - e.absent - e.responses, 0)
  const columns: ColumnsType<MarchPersonStat> = [
    { title: t('mc.code'), dataIndex: 'personKey', width: 120 },
    { title: t('mc.name'), dataIndex: 'fullName', width: 220, render: (v: string | null, r) => <span>{v ?? r.personKey} {r.mustRedo && <Tag color="red">{t('mc.m.redo')}</Tag>}</span> },
    { title: t('mc.dept'), dataIndex: 'department', width: 200 },
    { title: t('mc.m.times'), dataIndex: 'times', width: 140, sorter: (a, b) => a.times - b.times, render: (v: number) => <b>{v}</b> },
    { title: t('mc.m.lastDate'), dataIndex: 'lastDate', width: 140, sorter: (a, b) => a.lastDate.localeCompare(b.lastDate), render: (v: string) => dayjs(v).format(DAY) },
    { title: t('mc.m.rounds'), key: 'rounds', render: (_: unknown, r) => <Space wrap size={4}>{r.rounds.map((x) => <Tag key={x}>{x}</Tag>)}</Space> },
  ]
  if (q.isError) return <Alert type="error" showIcon title={marchError(t, q.error)} />
  return (
    <Space orientation="vertical" size={12} style={{ width: '100%' }}>
      <StatTiles items={[{ label: t('mc.m.tileRounds'), value: gone.length, color: '#2563eb' }, { label: t('mc.m.tilePeople'), value: all.length, color: '#16a34a' }, { label: t('mc.m.tileTurns'), value: all.reduce((n, p) => n + p.times, 0), color: '#7c3aed' }, { label: t('mc.m.tileWait'), value: owing, color: '#dc2626' }]} />
      <DataTable<MarchPersonStat> rowKey="personKey" loading={q.isLoading} columns={columns} dataSource={rows} pagination={{ pageSize: 30, showSizeChanger: false }}
        toolbar={(
          <Space wrap>
            <SearchBox allowClear placeholder={t('mc.m.search')} onSearch={setSearch} style={{ width: 280 }} />
            <Select allowClear showSearch placeholder={t('mc.m.allDepts')} value={dept} onChange={setDept} style={{ width: 220 }} options={depts.map((d) => ({ value: d, label: d }))} />
            <Button icon={<DownloadOutlined />} loading={excel.isPending} onClick={() => excel.mutate()}>{t('mc.m.export')}</Button>
          </Space>
        )} />
    </Space>
  )
}
