import { useMemo, useState } from 'react'
import { Alert, Avatar, Button, DatePicker, Form, Input, InputNumber, Modal, Popconfirm, Progress, Select, Space, Switch, Tabs, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, EditOutlined, FormOutlined, PlusOutlined, QrcodeOutlined, SendOutlined, TeamOutlined, UserAddOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import dayjs, { type Dayjs } from 'dayjs'
import { training, type TrainingAttendance, type TrainingPersonCount, type TrainingQuestion, type TrainingReward, type TrainingSession } from '../../api/training'
import { DataTable } from '../../components/DataTable'
import { PageBanner } from '../../components/PageBanner'
import { SearchBox } from '../../components/SearchBox'
import { SqlNotReady } from '../../components/SqlNotReady'
import { StatTiles } from '../../components/StatTiles'
import { useToast } from '../../hooks/useToast'
import { foldText } from '../../utils/search'

const FMT = 'DD/MM/YYYY HH:mm'
const ISO = 'YYYY-MM-DDTHH:mm:ss'
type Toast = ReturnType<typeof useToast>

/** Quản lý buổi đào tạo: tạo buổi + màn chiếu QR, danh sách điểm danh, thống kê người tham gia đủ 3 buổi và đánh dấu đã phát phiếu (bộ đếm về 0). */
export default function TrainingManagePage() {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const sessions = useQuery({ queryKey: ['training', 'sessions'], queryFn: training.sessions, retry: false })
  const errText = (e: unknown) => {
    const d = axios.isAxiosError(e) ? e.response?.data : undefined
    return t(`tr.err.${d?.detail ?? d?.title}`, { defaultValue: t('tr.err.generic') })
  }
  const refresh = () => qc.invalidateQueries({ queryKey: ['training'] })
  const notReady = sessions.isError && axios.isAxiosError(sessions.error) && sessions.error.response?.status === 503
  const banner = <PageBanner avatar={<Avatar size={56} icon={<TeamOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />} title={t('nav.trainingManage')} subtitle={t('nav.trainingManageDesc')} />
  if (notReady) return <div className="page wide">{banner}<SqlNotReady title={t('tr.notReady')} onRetry={() => sessions.refetch()} loading={sessions.isFetching} /></div>
  return (
    <div className="page wide">
      {banner}
      <Tabs defaultActiveKey="sessions" items={[
        { key: 'sessions', label: t('tr.m.tabSessions'), children: <SessionsTab rows={sessions.data ?? []} loading={sessions.isLoading} errText={errText} refresh={refresh} toast={toast} /> },
        { key: 'stats', label: t('tr.m.tabStats'), children: <StatsTab errText={errText} toast={toast} refresh={refresh} /> },
        { key: 'rewards', label: t('tr.m.tabRewards'), children: <RewardsTab errText={errText} toast={toast} refresh={refresh} /> },
      ]} />
    </div>
  )
}

function SessionsTab({ rows, loading, errText, refresh, toast }: { rows: TrainingSession[]; loading: boolean; errText: (e: unknown) => string; refresh: () => void; toast: Toast }) {
  const { t } = useTranslation()
  const nav = useNavigate()
  const [form] = Form.useForm()
  const [edit, setEdit] = useState<TrainingSession | 'new' | null>(null)
  const [view, setView] = useState<TrainingSession | null>(null)
  const [survey, setSurvey] = useState<TrainingSession | null>(null)
  const save = useMutation({
    mutationFn: (v: { title: string; trainer?: string; location?: string; range: [Dayjs, Dayjs]; lateMinutes: number; note?: string }) => {
      const b = { title: v.title, trainer: v.trainer, location: v.location, startAt: v.range[0].format(ISO), endAt: v.range[1].format(ISO), lateMinutes: v.lateMinutes, note: v.note }
      return edit && edit !== 'new' ? training.update(edit.id, b) : training.create(b).then(() => undefined)
    },
    onSuccess: () => { toast.success(t('tr.m.saved')); setEdit(null); refresh() }, onError: (e) => toast.error(errText(e)),
  })
  const cancel = useMutation({ mutationFn: (v: { id: number; undo: boolean }) => training.cancel(v.id, v.undo), onSuccess: refresh, onError: (e) => toast.error(errText(e)) })
  const openForm = (s: TrainingSession | 'new') => {
    setEdit(s)
    if (s === 'new') form.setFieldsValue({ title: '', trainer: '', location: '', range: [dayjs().add(1, 'day').hour(8).minute(0).second(0), dayjs().add(1, 'day').hour(10).minute(0).second(0)], lateMinutes: 15, note: '' })
    else form.setFieldsValue({ title: s.title, trainer: s.trainer ?? '', location: s.location ?? '', range: [dayjs(s.startAt), dayjs(s.endAt)], lateMinutes: s.lateMinutes, note: s.note ?? '' })
  }
  const columns: ColumnsType<TrainingSession> = [
    { title: t('tr.m.title'), dataIndex: 'title', render: (v: string, r) => <div><b>{v}</b>{r.trainer && <div className="cell-muted">{r.trainer}</div>}</div> },
    { title: t('tr.time'), width: 190, render: (_: unknown, r) => `${dayjs(r.startAt).format(FMT)} – ${dayjs(r.endAt).format('HH:mm')}` },
    { title: t('tr.location'), dataIndex: 'location', width: 160 },
    { title: t('tr.m.attendees'), width: 150, render: (_: unknown, r) => <span>{r.completed}/{r.attendees}</span> },
    { title: t('tr.m.surveyCol'), width: 150, render: (_: unknown, r) => r.surveySentAt ? <span><Tag color="green">{t('tr.m.sent')}</Tag>{r.responses}/{r.attendees}</span> : r.survey.length > 0 ? <Tag>{t('tr.m.draft')}</Tag> : '—' },
    { title: t('tr.m.status'), width: 110, render: (_: unknown, r) => r.status === 'cancelled' ? <Tag>{t('tr.m.cancelled')}</Tag> : dayjs().isAfter(dayjs(r.endAt)) ? <Tag>{t('tr.m.done')}</Tag> : dayjs().isAfter(dayjs(r.startAt)) ? <Tag color="green">{t('tr.m.running')}</Tag> : <Tag color="blue">{t('tr.m.upcoming')}</Tag> },
    {
      title: '', width: 420, render: (_: unknown, r) => (
        <Space wrap size={4}>
          <Button size="small" type="primary" icon={<QrcodeOutlined />} disabled={r.status !== 'active'} onClick={() => nav(`/training/manage/display/${r.id}`)}>{t('tr.m.showQr')}</Button>
          <Button size="small" icon={<TeamOutlined />} onClick={() => setView(r)}>{t('tr.m.list')}</Button>
          <Button size="small" icon={<FormOutlined />} onClick={() => setSurvey(r)}>{t('tr.m.survey')}</Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => openForm(r)} />
          {r.status === 'active'
            ? <Popconfirm title={t('tr.m.cancelAsk')} onConfirm={() => cancel.mutate({ id: r.id, undo: false })}><Button size="small" danger icon={<DeleteOutlined />} /></Popconfirm>
            : <Button size="small" onClick={() => cancel.mutate({ id: r.id, undo: true })}>{t('tr.m.restore')}</Button>}
        </Space>
      ),
    },
  ]
  return (
    <>
      <DataTable<TrainingSession> rowKey="id" loading={loading} columns={columns} dataSource={rows} pagination={{ pageSize: 15, showSizeChanger: false }}
        toolbar={<Button type="primary" icon={<PlusOutlined />} onClick={() => openForm('new')}>{t('tr.m.create')}</Button>} />
      <Alert style={{ marginTop: 12 }} type="info" showIcon message={t('tr.m.howItWorks')} />
      <Modal open={!!edit} title={edit === 'new' ? t('tr.m.create') : t('tr.m.edit')} onCancel={() => setEdit(null)} destroyOnClose okText={t('tr.m.save')} cancelText={t('tr.m.close')} confirmLoading={save.isPending} onOk={() => form.submit()}>
        <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)} preserve={false}>
          <Form.Item name="title" label={t('tr.m.title')} rules={[{ required: true, whitespace: true }]}><Input maxLength={200} /></Form.Item>
          <Form.Item name="range" label={t('tr.time')} rules={[{ required: true }]}><DatePicker.RangePicker showTime={{ format: 'HH:mm' }} format={FMT} style={{ width: '100%' }} /></Form.Item>
          <Space style={{ width: '100%' }} align="start" wrap>
            <Form.Item name="trainer" label={t('tr.m.trainer')}><Input maxLength={100} style={{ width: 220 }} /></Form.Item>
            <Form.Item name="location" label={t('tr.location')}><Input maxLength={200} style={{ width: 220 }} /></Form.Item>
          </Space>
          <Form.Item name="lateMinutes" label={t('tr.m.lateMinutes')} extra={t('tr.m.lateHint')}><InputNumber min={0} max={240} /></Form.Item>
          <Form.Item name="note" label={t('tr.m.note')}><Input.TextArea rows={2} maxLength={1000} /></Form.Item>
        </Form>
      </Modal>
      {survey && <SurveyModal session={survey} onClose={() => setSurvey(null)} errText={errText} toast={toast} refresh={refresh} />}
      {view && <AttendeesModal session={view} onClose={() => setView(null)} errText={errText} toast={toast} refresh={refresh} />}
    </>
  )
}

function AttendeesModal({ session, onClose, errText, toast, refresh }: { session: TrainingSession; onClose: () => void; errText: (e: unknown) => string; toast: Toast; refresh: () => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['training', 'attendees', session.id], queryFn: () => training.attendees(session.id), retry: false, refetchInterval: 15000 })
  const [emp, setEmp] = useState('')
  const [inAt, setInAt] = useState<Dayjs | null>(null)
  const [outAt, setOutAt] = useState<Dayjs | null>(null)
  const reload = () => { qc.invalidateQueries({ queryKey: ['training', 'attendees', session.id] }); refresh() }
  const add = useMutation({
    mutationFn: () => training.manual(session.id, { employeeId: emp.trim(), checkInAt: (inAt ?? dayjs(session.startAt)).format(ISO), checkOutAt: outAt?.format(ISO) }),
    onSuccess: () => { toast.success(t('tr.m.saved')); setEmp(''); setInAt(null); setOutAt(null); reload() }, onError: (e) => toast.error(errText(e)),
  })
  const present = useMutation({ mutationFn: (k: string) => training.present(session.id, k), onSuccess: reload, onError: (e) => toast.error(errText(e)) })
  const del = useMutation({ mutationFn: (k: string) => training.remove(session.id, k), onSuccess: reload, onError: (e) => toast.error(errText(e)) })
  const dupDev = useMemo(() => {
    const c = new Map<string, number>()
    for (const a of q.data ?? []) for (const d of [a.inDevice, a.outDevice]) if (d) c.set(d, (c.get(d) ?? 0) + 1)
    return c
  }, [q.data])
  const columns: ColumnsType<TrainingAttendance> = [
    { title: t('tr.m.name'), dataIndex: 'name', render: (v: string | null, r) => v ?? r.personKey },
    { title: t('tr.m.code'), dataIndex: 'employeeId', width: 100 },
    { title: t('tr.m.dept'), dataIndex: 'department', width: 160 },
    { title: t('tr.in'), dataIndex: 'checkInAt', width: 110, render: (v: string | null) => (v ? dayjs(v).format('HH:mm DD/MM') : '—') },
    { title: t('tr.out'), dataIndex: 'checkOutAt', width: 110, render: (v: string | null) => (v ? dayjs(v).format('HH:mm DD/MM') : '—') },
    { title: t('tr.m.checks'), width: 110, render: (_: unknown, r) => r.checksDue > 0 ? <Tag color={r.checksHit >= r.checksDue ? 'green' : 'red'}>{r.checksHit}/{r.checksDue}</Tag> : '—' },
    { title: t('tr.m.answered'), width: 100, render: (_: unknown, r) => r.answeredAt ? <Tag color="green">{t('tr.m.yes')}</Tag> : '—' },
    {
      title: t('tr.m.flags'), width: 190, render: (_: unknown, r) => (
        <Space size={2} wrap>
          {r.checkInAt && r.checkOutAt && r.checksHit >= r.checksDue ? <Tag color="green">{t('tr.m.counted')}</Tag> : <Tag color="orange">{r.checkInAt ? (r.checkOutAt ? t('tr.m.missedCheck') : t('tr.m.noOut')) : t('tr.m.noIn')}</Tag>}
          {r.checksHit < r.checksDue && !r.checkOutAt && <Tag color="red">{t('tr.m.suspectLeft')}</Tag>}
          {r.checkInAt && dayjs(r.checkInAt).isAfter(dayjs(session.startAt).add(session.lateMinutes, 'minute')) && <Tag color="gold">{t('tr.scan.late')}</Tag>}
          {r.manualBy && <Tag>{t('tr.m.manual')}</Tag>}
          {((r.inDevice && (dupDev.get(r.inDevice) ?? 0) > 1) || (r.outDevice && (dupDev.get(r.outDevice) ?? 0) > 1)) && <Tag color="red">{t('tr.m.sameDevice')}</Tag>}
        </Space>
      ),
    },
    { title: '', width: 150, render: (_: unknown, r) => r.rewardId ? null : <Space size={4}>{r.checksHit < r.checksDue && <Popconfirm title={t('tr.m.presentAsk')} onConfirm={() => present.mutate(r.personKey)}><Button size="small">{t('tr.m.present')}</Button></Popconfirm>}<Popconfirm title={t('tr.m.removeAsk')} onConfirm={() => del.mutate(r.personKey)}><Button size="small" danger icon={<DeleteOutlined />} /></Popconfirm></Space> },
  ]
  return (
    <Modal open width={1000} title={session.title} onCancel={onClose} footer={null} destroyOnClose>
      <Space wrap style={{ marginBottom: 12 }}>
        <Input value={emp} onChange={(e) => setEmp(e.target.value)} placeholder={t('tr.m.empCode')} style={{ width: 150 }} />
        <DatePicker showTime={{ format: 'HH:mm' }} format={FMT} value={inAt} onChange={setInAt} placeholder={t('tr.in')} />
        <DatePicker showTime={{ format: 'HH:mm' }} format={FMT} value={outAt} onChange={setOutAt} placeholder={t('tr.out')} />
        <Button type="primary" icon={<UserAddOutlined />} disabled={!emp.trim()} loading={add.isPending} onClick={() => add.mutate()}>{t('tr.m.addManual')}</Button>
      </Space>
      <DataTable<TrainingAttendance> rowKey="id" size="small" loading={q.isLoading} columns={columns} dataSource={q.data ?? []} pagination={{ pageSize: 50, showSizeChanger: false }} toolbar={<span>{t('tr.m.attendeeSummary', { done: (q.data ?? []).filter((a) => a.checkInAt && a.checkOutAt).length, total: q.data?.length ?? 0 })}</span>} />
    </Modal>
  )
}

const DEFAULT_SURVEY: TrainingQuestion[] = [
  { id: 'q1', type: 'rating', text: 'Mức độ hài lòng của bạn với bài giảng', required: true },
  { id: 'q2', type: 'text', text: 'Ý kiến đóng góp khác', required: false },
]

/** Phiếu đánh giá do HR tự tạo cho từng buổi: soạn câu hỏi, gửi cho mọi người đã điểm danh (chuông + thông báo đẩy), xem kết quả. */
function SurveyModal({ session, onClose, errText, toast, refresh }: { session: TrainingSession; onClose: () => void; errText: (e: unknown) => string; toast: Toast; refresh: () => void }) {
  const { t } = useTranslation()
  const [qs, setQs] = useState<TrainingQuestion[]>(session.survey.length > 0 ? session.survey : DEFAULT_SURVEY)
  const [dirty, setDirty] = useState(session.survey.length === 0)
  const [sent, setSent] = useState(!!session.surveySentAt)
  const results = useQuery({ queryKey: ['training', 'results', session.id], queryFn: () => training.surveyResults(session.id), retry: false })
  const upd = (i: number, p: Partial<TrainingQuestion>) => { setQs(qs.map((q, k) => (k === i ? { ...q, ...p } : q))); setDirty(true) }
  const move = (i: number, d: number) => { const a = [...qs]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setQs(a); setDirty(true) }
  const save = useMutation({
    mutationFn: () => training.saveSurvey(session.id, qs.map((q) => ({ ...q, options: q.type === 'choice' ? q.options : null }))),
    onSuccess: (saved) => { setQs(saved); setDirty(false); toast.success(t('tr.m.saved')); refresh() }, onError: (e) => toast.error(errText(e)),
  })
  const send = useMutation({
    mutationFn: async () => { if (dirty) await save.mutateAsync(); return training.sendSurvey(session.id) },
    onSuccess: (r) => { setSent(true); toast.success(t('tr.m.surveySent', { n: r.recipients })); refresh(); results.refetch() }, onError: (e) => toast.error(errText(e)),
  })
  const editor = (
    <Space direction="vertical" size={10} style={{ width: '100%' }}>
      <Alert type="info" showIcon message={t('tr.m.surveyHint')} />
      {qs.map((q, i) => (
        <div key={i} style={{ border: '1px solid var(--ant-color-border-secondary, #e5e7eb)', borderRadius: 8, padding: 10 }}>
          <Space wrap style={{ width: '100%' }} align="start">
            <b>{i + 1}.</b>
            <Input style={{ width: 360, maxWidth: '100%' }} maxLength={300} value={q.text} placeholder={t('tr.m.qText')} onChange={(e) => upd(i, { text: e.target.value })} />
            <Select style={{ width: 170 }} value={q.type} onChange={(v) => upd(i, { type: v, options: v === 'choice' ? (q.options?.length ? q.options : ['', '']) : null })}
              options={[{ value: 'rating', label: t('tr.m.typeRating') }, { value: 'choice', label: t('tr.m.typeChoice') }, { value: 'text', label: t('tr.m.typeText') }]} />
            <span><Switch size="small" checked={q.required} onChange={(v) => upd(i, { required: v })} /> {t('tr.m.required')}</span>
            <Button size="small" icon={<ArrowUpOutlined />} disabled={i === 0} onClick={() => move(i, -1)} />
            <Button size="small" icon={<ArrowDownOutlined />} disabled={i === qs.length - 1} onClick={() => move(i, 1)} />
            <Button size="small" danger icon={<DeleteOutlined />} onClick={() => { setQs(qs.filter((_, k) => k !== i)); setDirty(true) }} />
          </Space>
          {q.type === 'choice' && <Input.TextArea style={{ marginTop: 8 }} rows={3} placeholder={t('tr.m.optionsHint')} value={(q.options ?? []).join('\n')} onChange={(e) => upd(i, { options: e.target.value.split('\n') })} />}
        </div>
      ))}
      <Space wrap>
        <Button icon={<PlusOutlined />} disabled={qs.length >= 30} onClick={() => { setQs([...qs, { id: '', type: 'rating', text: '', required: true }]); setDirty(true) }}>{t('tr.m.addQuestion')}</Button>
        <Button type="primary" disabled={!dirty || qs.length === 0} loading={save.isPending} onClick={() => save.mutate()}>{t('tr.m.save')}</Button>
        <Popconfirm title={sent ? t('tr.m.remindAsk') : t('tr.m.sendAsk', { n: session.attendees })} onConfirm={() => send.mutate()} disabled={qs.length === 0}>
          <Button icon={<SendOutlined />} loading={send.isPending} disabled={qs.length === 0}>{sent ? t('tr.m.remind') : t('tr.m.sendSurvey')}</Button>
        </Popconfirm>
      </Space>
    </Space>
  )
  const res = results.data
  const resultsView = (
    <Space direction="vertical" size={14} style={{ width: '100%' }}>
      {!res || res.questions.length === 0 ? <Alert type="info" showIcon message={t('tr.m.noResults')} /> : <div>{t('tr.m.responded', { n: res.responses, total: res.attendees })}</div>}
      {res?.questions.map((q, i) => (
        <div key={q.question.id}>
          <b>{i + 1}. {q.question.text}</b> <span className="cell-muted">({q.answers})</span>
          {q.question.type === 'rating' && <div>{t('tr.m.average')}: <b>{q.average?.toFixed(2) ?? '—'}</b>/5{[5, 4, 3, 2, 1].map((v) => <div key={v}>{t(`tr.rate.lv.${v}`)}: <Progress percent={q.answers ? Math.round(100 * (q.counts[String(v)] ?? 0) / q.answers) : 0} size="small" format={() => q.counts[String(v)] ?? 0} style={{ maxWidth: 360 }} /></div>)}</div>}
          {q.question.type === 'choice' && (q.question.options ?? []).map((o) => <div key={o}>{o}: <Progress percent={q.answers ? Math.round(100 * (q.counts[o] ?? 0) / q.answers) : 0} size="small" format={() => q.counts[o] ?? 0} style={{ maxWidth: 360 }} /></div>)}
          {q.question.type === 'text' && q.texts.map((x, k) => <div key={k} style={{ padding: '4px 0', borderBottom: '1px dashed var(--ant-color-border-secondary, #e5e7eb)' }}>{x.text}<div className="cell-muted">{x.name ?? ''}{x.department ? ` · ${x.department}` : ''} · {dayjs(x.at).format('HH:mm DD/MM')}</div></div>)}
        </div>
      ))}
    </Space>
  )
  return (
    <Modal open width={900} title={`${t('tr.m.survey')} · ${session.title}`} onCancel={onClose} footer={null} destroyOnClose>
      <Tabs items={[{ key: 'edit', label: t('tr.m.surveyEdit'), children: editor }, { key: 'res', label: t('tr.m.surveyResults'), children: resultsView }]} />
    </Modal>
  )
}

function StatsTab({ errText, toast, refresh }: { errText: (e: unknown) => string; toast: Toast; refresh: () => void }) {
  const { t } = useTranslation()
  const q = useQuery({ queryKey: ['training', 'counts'], queryFn: training.counts, retry: false })
  const [onlyDue, setOnlyDue] = useState(true)
  const [search, setSearch] = useState('')
  const [hist, setHist] = useState<TrainingPersonCount | null>(null)
  const threshold = q.data?.threshold ?? 3
  const reward = useMutation({
    mutationFn: (p: TrainingPersonCount) => training.reward(p.personKey),
    onSuccess: (r, p) => { toast.success(t('tr.m.rewardDone', { name: p.name ?? p.personKey, n: r.sessions })); refresh() }, onError: (e) => toast.error(errText(e)),
  })
  const all = q.data?.people ?? []
  const due = all.filter((p) => p.pending >= threshold)
  const rows = useMemo(() => {
    const k = foldText(search)
    return all.filter((p) => (!onlyDue || p.pending >= threshold) && (!k || foldText(`${p.name ?? ''} ${p.employeeId ?? ''} ${p.department ?? ''}`).includes(k)))
  }, [all, onlyDue, search, threshold])
  const columns: ColumnsType<TrainingPersonCount> = [
    { title: t('tr.m.name'), dataIndex: 'name', render: (v: string | null, r) => <a onClick={() => setHist(r)}>{v ?? r.personKey}</a> },
    { title: t('tr.m.code'), dataIndex: 'employeeId', width: 100 },
    { title: t('tr.m.dept'), dataIndex: 'department', width: 200 },
    { title: t('tr.m.pending'), dataIndex: 'pending', width: 130, sorter: (a, b) => a.pending - b.pending, defaultSortOrder: 'descend', render: (v: number) => <Tag color={v >= threshold ? 'red' : v > 0 ? 'blue' : 'default'}>{v}/{threshold}</Tag> },
    { title: t('tr.m.total'), dataIndex: 'total', width: 110, sorter: (a, b) => a.total - b.total },
    { title: t('tr.m.lastAt'), dataIndex: 'lastAt', width: 130, render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '') },
    { title: t('tr.m.lastReward'), dataIndex: 'lastReward', width: 130, render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '') },
    {
      title: '', width: 170, render: (_: unknown, r) => (
        <Popconfirm title={t('tr.m.rewardAsk', { name: r.name ?? r.personKey, n: r.pending })} okText={t('tr.m.rewardOk')} cancelText={t('tr.m.close')} onConfirm={() => reward.mutate(r)} disabled={r.pending < threshold}>
          <Button size="small" type="primary" disabled={r.pending < threshold} loading={reward.isPending && reward.variables?.personKey === r.personKey}>{t('tr.m.rewardBtn')}</Button>
        </Popconfirm>
      ),
    },
  ]
  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <StatTiles items={[{ label: t('tr.m.tileDue', { n: threshold }), value: due.length, color: '#dc2626' }, { label: t('tr.m.tilePeople'), value: all.length, color: '#2563eb' }]} />
      <Alert type="info" showIcon message={t('tr.m.statsHint', { n: threshold })} />
      <Space wrap>
        <SearchBox allowClear placeholder={t('tr.m.search')} onSearch={setSearch} style={{ width: 280 }} />
        <Switch checked={onlyDue} onChange={setOnlyDue} /> {t('tr.m.onlyDue', { n: threshold })}
      </Space>
      <DataTable<TrainingPersonCount> rowKey="personKey" loading={q.isLoading} columns={columns} dataSource={rows} pagination={{ pageSize: 30, showSizeChanger: false }} />
      {hist && <HistoryModal person={hist} onClose={() => setHist(null)} />}
    </Space>
  )
}

function HistoryModal({ person, onClose }: { person: TrainingPersonCount; onClose: () => void }) {
  const { t } = useTranslation()
  const q = useQuery({ queryKey: ['training', 'history', person.personKey], queryFn: () => training.history(person.personKey), retry: false })
  const sessions = useQuery({ queryKey: ['training', 'sessions'], queryFn: training.sessions, retry: false })
  const title = (id: number) => sessions.data?.find((s) => s.id === id)?.title ?? `#${id}`
  const columns: ColumnsType<TrainingAttendance> = [
    { title: t('tr.m.title'), dataIndex: 'sessionId', render: (v: number) => title(v) },
    { title: t('tr.in'), dataIndex: 'checkInAt', width: 130, render: (v: string | null) => (v ? dayjs(v).format('HH:mm DD/MM/YYYY') : '—') },
    { title: t('tr.out'), dataIndex: 'checkOutAt', width: 130, render: (v: string | null) => (v ? dayjs(v).format('HH:mm DD/MM/YYYY') : '—') },
    { title: t('tr.m.flags'), width: 150, render: (_: unknown, r) => r.rewardId ? <Tag color="green">{t('tr.m.issued')}</Tag> : r.checkInAt && r.checkOutAt ? <Tag color="blue">{t('tr.m.counting')}</Tag> : <Tag color="orange">{t('tr.m.notCounted')}</Tag> },
  ]
  return <Modal open width={760} title={`${person.name ?? person.personKey} · ${person.employeeId ?? ''}`} onCancel={onClose} footer={null} destroyOnClose><DataTable<TrainingAttendance> rowKey="id" size="small" loading={q.isLoading} columns={columns} dataSource={q.data ?? []} pagination={false} /></Modal>
}

function RewardsTab({ errText, toast, refresh }: { errText: (e: unknown) => string; toast: Toast; refresh: () => void }) {
  const { t } = useTranslation()
  const q = useQuery({ queryKey: ['training', 'rewards'], queryFn: training.rewards, retry: false })
  const cancel = useMutation({ mutationFn: training.cancelReward, onSuccess: () => { toast.success(t('tr.m.saved')); refresh() }, onError: (e) => toast.error(errText(e)) })
  const columns: ColumnsType<TrainingReward> = [
    { title: t('tr.m.name'), dataIndex: 'name', render: (v: string | null, r) => v ?? r.personKey },
    { title: t('tr.m.code'), dataIndex: 'personKey', width: 110 },
    { title: t('tr.m.dept'), dataIndex: 'department', width: 200 },
    { title: t('tr.m.sessions'), dataIndex: 'sessionCount', width: 100 },
    { title: t('tr.m.issuedAt'), dataIndex: 'issuedAt', width: 150, render: (v: string) => dayjs(v).format(FMT) },
    { title: t('tr.m.issuedBy'), dataIndex: 'issuedBy', width: 120 },
    { title: '', width: 150, render: (_: unknown, r) => r.cancelledAt ? <Tag>{t('tr.m.cancelled')}</Tag> : <Popconfirm title={t('tr.m.undoAsk')} onConfirm={() => cancel.mutate(r.id)}><Button size="small" danger>{t('tr.m.undo')}</Button></Popconfirm> },
  ]
  return <DataTable<TrainingReward> rowKey="id" loading={q.isLoading} columns={columns} dataSource={q.data ?? []} pagination={{ pageSize: 30, showSizeChanger: false }} />
}
