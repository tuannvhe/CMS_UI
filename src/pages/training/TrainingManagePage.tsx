import { useMemo, useState } from 'react'
import { Alert, Avatar, Button, DatePicker, Form, Input, Popconfirm, Progress, Select, Space, Switch, Tabs, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, DownloadOutlined, EditOutlined, FormOutlined, PlusOutlined, PrinterOutlined, QrcodeOutlined, SendOutlined, TeamOutlined, UserAddOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import dayjs, { type Dayjs } from 'dayjs'
import { training, type TrainingAttendance, type TrainingEvaluationRow, type TrainingIpRange, type TrainingPersonCount, type TrainingQuestion, type TrainingReward, type TrainingSession } from '../../api/training'
import { TrainingPrintModal } from './TrainingPrintModal'
import { useDebouncedValue } from '../../hooks/useDebounce'
import { AppModal } from '../../components/AppModal'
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
        { key: 'eval', label: t('tr.m.tabEval'), children: <EvalTab sessions={sessions.data ?? []} errText={errText} toast={toast} refresh={refresh} /> },
        { key: 'stats', label: t('tr.m.tabStats'), children: <StatsTab errText={errText} toast={toast} refresh={refresh} /> },
        { key: 'net', label: t('tr.m.tabNet'), children: <NetworkTab errText={errText} toast={toast} /> },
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
  const [print, setPrint] = useState<TrainingSession | null>(null)
  const [survey, setSurvey] = useState<TrainingSession | null>(null)
  const save = useMutation({
    mutationFn: (v: { title: string; trainer?: string; location?: string; range: [Dayjs, Dayjs]; note?: string; meetUrl?: string }) => {
      const b = { title: v.title, trainer: v.trainer, location: v.location, startAt: v.range[0].format(ISO), endAt: v.range[1].format(ISO), lateMinutes: edit && edit !== 'new' ? edit.lateMinutes : 15, note: v.note, meetUrl: v.meetUrl?.trim() || undefined }
      return edit && edit !== 'new' ? training.update(edit.id, b) : training.create(b).then(() => undefined)
    },
    onSuccess: () => { toast.success(t('tr.m.saved')); setEdit(null); refresh() }, onError: (e) => toast.error(errText(e)),
  })
  const cancel = useMutation({ mutationFn: (v: { id: number; undo: boolean }) => training.cancel(v.id, v.undo), onSuccess: refresh, onError: (e) => toast.error(errText(e)) })
  const openForm = (s: TrainingSession | 'new') => setEdit(s)
  const initial = edit && edit !== 'new'
    ? { title: edit.title, trainer: edit.trainer ?? '', location: edit.location ?? '', meetUrl: edit.meetUrl ?? '', range: [dayjs(edit.startAt), dayjs(edit.endAt)], note: edit.note ?? '' }
    : { title: '', trainer: '', location: '', meetUrl: '', range: [dayjs().add(1, 'day').hour(8).minute(0).second(0), dayjs().add(1, 'day').hour(10).minute(0).second(0)], note: '' }
  const columns: ColumnsType<TrainingSession> = [
    { title: t('tr.m.title'), dataIndex: 'title', render: (v: string, r) => <div><b>{v}</b>{r.trainer && <div className="cell-muted">{r.trainer}</div>}</div> },
    { title: t('tr.time'), width: 190, render: (_: unknown, r) => `${dayjs(r.startAt).format(FMT)} – ${dayjs(r.endAt).format('HH:mm')}` },
    { title: t('tr.location'), dataIndex: 'location', width: 160 },
    { title: t('tr.m.attendees'), width: 150, render: (_: unknown, r) => <span>{r.completed}/{r.attendees}</span> },
    { title: t('tr.m.surveyCol'), width: 150, render: (_: unknown, r) => r.surveySentAt ? <span><Tag color="green">{t('tr.m.sent')}</Tag>{r.responses}/{r.attendees}</span> : r.survey.length > 0 ? <Tag>{t('tr.m.draft')}</Tag> : '—' },
    { title: t('tr.m.status'), width: 110, render: (_: unknown, r) => r.status === 'cancelled' ? <Tag>{t('tr.m.cancelled')}</Tag> : dayjs().isAfter(dayjs(r.endAt)) ? <Tag>{t('tr.m.done')}</Tag> : dayjs().isAfter(dayjs(r.startAt)) ? <Tag color="green">{t('tr.m.running')}</Tag> : <Tag color="blue">{t('tr.m.upcoming')}</Tag> },
    {
      title: '', width: 480, render: (_: unknown, r) => (
        <Space wrap size={4}>
          <Button size="small" type="primary" icon={<QrcodeOutlined />} disabled={r.status !== 'active'} onClick={() => nav(`/training/manage/display/${r.id}`)}>{t('tr.m.showQr')}</Button>
          <Button size="small" icon={<PrinterOutlined />} disabled={r.status !== 'active'} onClick={() => setPrint(r)}>{t('tr.print.btn')}</Button>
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
      <AppModal open={!!edit} onClose={() => setEdit(null)} size="sm" icon={<TeamOutlined />} title={edit === 'new' ? t('tr.m.create') : t('tr.m.edit')} subtitle={t('nav.trainingManage')} okText={t('tr.m.save')} cancelText={t('tr.m.close')} okLoading={save.isPending} onOk={() => form.submit()}>
        <Form key={edit === 'new' ? 'new' : edit?.id} form={form} layout="vertical" initialValues={initial} onFinish={(v) => save.mutate(v)} preserve={false}>
          <Form.Item name="title" label={t('tr.m.title')} rules={[{ required: true, whitespace: true }]}><Input maxLength={200} /></Form.Item>
          <Form.Item name="range" label={t('tr.time')} rules={[{ required: true }]}><DatePicker.RangePicker showTime={{ format: 'HH:mm' }} format={FMT} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="trainer" label={t('tr.m.trainer')}><TrainerSelect placeholder={t('tr.m.trainerPick')} /></Form.Item>
          <Form.Item name="location" label={t('tr.location')}><Input maxLength={200} /></Form.Item>
          <Form.Item name="meetUrl" label={t('tr.m.meetUrl')} extra={t('tr.m.meetHint')} rules={[{ pattern: /^https:\/\/\S+$/, message: t('tr.m.meetBad') }]}><Input maxLength={500} placeholder="https://meet.google.com/xxx-xxxx-xxx" /></Form.Item>
          <Form.Item name="note" label={t('tr.m.note')}><Input.TextArea rows={2} maxLength={1000} /></Form.Item>
        </Form>
      </AppModal>
      {survey && <SurveyModal session={survey} onClose={() => setSurvey(null)} errText={errText} toast={toast} refresh={refresh} />}
      {print && <TrainingPrintModal session={print} onClose={() => setPrint(null)} />}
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
    { title: t('tr.m.answered'), width: 100, render: (_: unknown, r) => r.answeredAt ? <Tag color="green">{t('tr.m.yes')}</Tag> : '—' },
    {
      title: t('tr.m.flags'), width: 190, render: (_: unknown, r) => (
        <Space size={2} wrap>
          {r.checkInAt && r.checkOutAt ? <Tag color="green">{t('tr.m.counted')}</Tag> : <Tag color="orange">{r.checkInAt ? t('tr.m.noOut') : t('tr.m.noIn')}</Tag>}
          {r.manualBy && <Tag>{t('tr.m.manual')}</Tag>}
          {((r.inDevice && (dupDev.get(r.inDevice) ?? 0) > 1) || (r.outDevice && (dupDev.get(r.outDevice) ?? 0) > 1)) && <Tag color="red">{t('tr.m.sameDevice')}</Tag>}
        </Space>
      ),
    },
    { title: '', width: 150, render: (_: unknown, r) => r.rewardId ? null : <Space size={4}><Popconfirm title={t('tr.m.removeAsk')} onConfirm={() => del.mutate(r.personKey)}><Button size="small" danger icon={<DeleteOutlined />} /></Popconfirm></Space> },
  ]
  return (
    <AppModal open onClose={onClose} size="xl" icon={<TeamOutlined />} title={session.title} subtitle={`${dayjs(session.startAt).format(FMT)} – ${dayjs(session.endAt).format('HH:mm')}${session.location ? ` · ${session.location}` : ''}`}>
      <Space wrap style={{ marginBottom: 12 }}>
        <Input value={emp} onChange={(e) => setEmp(e.target.value)} placeholder={t('tr.m.empCode')} style={{ width: 150 }} />
        <DatePicker showTime={{ format: 'HH:mm' }} format={FMT} value={inAt} onChange={setInAt} placeholder={t('tr.in')} />
        <DatePicker showTime={{ format: 'HH:mm' }} format={FMT} value={outAt} onChange={setOutAt} placeholder={t('tr.out')} />
        <Button type="primary" icon={<UserAddOutlined />} disabled={!emp.trim()} loading={add.isPending} onClick={() => add.mutate()}>{t('tr.m.addManual')}</Button>
      </Space>
      <DataTable<TrainingAttendance> rowKey="id" size="small" loading={q.isLoading} columns={columns} dataSource={q.data ?? []} pagination={{ pageSize: 50, showSizeChanger: false }} toolbar={<span>{t('tr.m.attendeeSummary', { done: (q.data ?? []).filter((a) => a.checkInAt && a.checkOutAt).length, total: q.data?.length ?? 0 })}</span>} />
    </AppModal>
  )
}

const DEFAULT_SURVEY: TrainingQuestion[] = [
  { id: 'q1', type: 'rating', text: '당신의 만족도를 알려주십시오. / Mức độ hài lòng của bạn với bài giảng.', required: true },
  { id: 'q2', type: 'text', text: '기타 의견이 있으시면 작성해 주십시오. / Xin vui lòng viết ý kiến đóng góp khác của bạn.', required: false },
]

/** Phiếu đánh giá do HR tự tạo cho từng buổi: soạn câu hỏi, gửi cho mọi người đã điểm danh (chuông + thông báo đẩy), xem kết quả. */
function SurveyModal({ session, onClose, errText, toast, refresh, tab = 'edit' }: { tab?: string; session: TrainingSession; onClose: () => void; errText: (e: unknown) => string; toast: Toast; refresh: () => void }) {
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
    <AppModal open onClose={onClose} size="lg" icon={<FormOutlined />} title={t('tr.m.survey')} subtitle={session.title}>
      <Tabs defaultActiveKey={tab} items={[{ key: 'edit', label: t('tr.m.surveyEdit'), children: editor }, { key: 'res', label: t('tr.m.surveyResults'), children: resultsView }]} />
    </AppModal>
  )
}

function StatsTab({ errText, toast, refresh }: { errText: (e: unknown) => string; toast: Toast; refresh: () => void }) {
  const { t } = useTranslation()
  const q = useQuery({ queryKey: ['training', 'counts'], queryFn: training.counts, retry: false })
  const [onlyDue, setOnlyDue] = useState(true)
  const [search, setSearch] = useState('')
  const [hist, setHist] = useState<TrainingPersonCount | null>(null)
  const [exporting, setExporting] = useState(false)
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
    { title: t('tr.m.total'), dataIndex: 'total', width: 100, sorter: (a, b) => a.total - b.total, defaultSortOrder: 'descend', render: (v: number) => <b style={{ fontSize: 16 }}>{v}</b> },
    { title: t('tr.m.progress', { n: threshold }), dataIndex: 'pending', width: 230, sorter: (a, b) => a.pending - b.pending, render: (v: number) => {
      const owed = Math.floor(v / threshold)
      const pos = owed > 0 ? threshold : v
      return <Space size={8}><Progress steps={threshold} size={[22, 10]} percent={Math.round((100 * pos) / threshold)} strokeColor={owed > 0 ? '#16a34a' : '#2563eb'} showInfo={false} /><span>{pos}/{threshold}</span>{owed > 0 && <Tag color="red">{t('tr.m.owed', { n: owed })}</Tag>}</Space>
    } },
    { title: t('tr.m.vouchers'), width: 130, render: (_: unknown, r) => <span>{Math.floor((r.total - r.pending) / threshold)}/{Math.floor(r.total / threshold)}</span> },
    { title: t('tr.m.lastAt'), dataIndex: 'lastAt', width: 130, render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '') },
    { title: t('tr.m.lastReward'), dataIndex: 'lastReward', width: 130, render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '') },
    {
      title: '', width: 170, render: (_: unknown, r) => (
        <Popconfirm title={t('tr.m.rewardAsk', { name: r.name ?? r.personKey, n: threshold })} okText={t('tr.m.rewardOk')} cancelText={t('tr.m.close')} onConfirm={() => reward.mutate(r)} disabled={r.pending < threshold}>
          <Button size="small" type="primary" disabled={r.pending < threshold} loading={reward.isPending && reward.variables?.personKey === r.personKey}>{t('tr.m.rewardBtn')}</Button>
        </Popconfirm>
      ),
    },
  ]
  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <StatTiles items={[{ label: t('tr.m.tileDue', { n: threshold }), value: due.length, color: '#dc2626' }, { label: t('tr.m.tilePeople'), value: all.length, color: '#2563eb' }, { label: t('tr.m.tileTotal'), value: all.reduce((n, p) => n + p.total, 0), color: '#16a34a' }]} />
      <Alert type="info" showIcon message={t('tr.m.statsHint', { n: threshold })} />
      <Space wrap>
        <SearchBox allowClear placeholder={t('tr.m.search')} onSearch={setSearch} style={{ width: 280 }} />
        <Switch checked={onlyDue} onChange={setOnlyDue} /> {t('tr.m.onlyDue', { n: threshold })}
        <Button icon={<DownloadOutlined />} loading={exporting} onClick={() => { setExporting(true); training.exportCounts().catch((e) => toast.error(errText(e))).finally(() => setExporting(false)) }}>{t('tr.m.exportExcel')}</Button>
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
  return <AppModal open onClose={onClose} size="md" icon={<TeamOutlined />} title={person.name ?? person.personKey} subtitle={person.employeeId ?? undefined}><DataTable<TrainingAttendance> rowKey="id" size="small" loading={q.isLoading} columns={columns} dataSource={q.data ?? []} pagination={false} /></AppModal>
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

function NetworkTab({ errText, toast }: { errText: (e: unknown) => string; toast: Toast }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [form] = Form.useForm<{ name?: string; value: string }>()
  const q = useQuery({ queryKey: ['training', 'ip'], queryFn: training.ipRanges, retry: false })
  const done = () => qc.invalidateQueries({ queryKey: ['training', 'ip'] })
  const add = useMutation({ mutationFn: training.addIpRange, onSuccess: () => { toast.success(t('tr.m.saved')); form.resetFields(); done() }, onError: (e) => toast.error(errText(e)) })
  const del = useMutation({ mutationFn: training.deleteIpRange, onSuccess: () => { toast.success(t('tr.m.saved')); done() }, onError: (e) => toast.error(errText(e)) })
  const rows = q.data?.ranges ?? []
  const columns: ColumnsType<TrainingIpRange> = [
    { title: t('tr.m.netName'), dataIndex: 'name', render: (v: string | null) => v ?? '' },
    { title: t('tr.m.netValue'), dataIndex: 'value', width: 260 },
    { title: t('tr.m.issuedBy'), dataIndex: 'createdBy', width: 120 },
    { title: t('tr.m.issuedAt'), dataIndex: 'createdAt', width: 150, render: (v: string) => dayjs(v).format(FMT) },
    { title: '', width: 90, render: (_: unknown, r) => <Popconfirm title={t('tr.m.netDelAsk')} onConfirm={() => del.mutate(r.id)}><Button size="small" danger icon={<DeleteOutlined />} /></Popconfirm> },
  ]
  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <Alert type={rows.length ? 'success' : 'warning'} showIcon message={rows.length ? t('tr.m.netOn', { n: rows.length }) : t('tr.m.netOff')} description={t('tr.m.netHint')} />
      <Form form={form} layout="inline" onFinish={(v) => add.mutate({ name: v.name, value: v.value })}>
        <Form.Item name="name"><Input placeholder={t('tr.m.netName')} style={{ width: 220 }} maxLength={100} /></Form.Item>
        <Form.Item name="value" rules={[{ required: true, message: t('tr.m.netValue') }]}><Input placeholder="192.168.7.0/24" style={{ width: 280 }} maxLength={64} /></Form.Item>
        <Form.Item><Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={add.isPending}>{t('tr.m.netAdd')}</Button></Form.Item>
        {q.data?.myIp && <Form.Item><Button onClick={() => form.setFieldValue('value', q.data?.myIp)}>{t('tr.m.netMine', { ip: q.data.myIp })}</Button></Form.Item>}
      </Form>
      <DataTable<TrainingIpRange> rowKey="id" loading={q.isLoading} columns={columns} dataSource={rows} pagination={false} />
    </Space>
  )
}

/** Chọn giảng viên trong danh sách người dùng CMS: gõ từ 2 ký tự (tên, tài khoản hoặc mã NV). Giá trị lưu là "Họ tên (mã NV)". */
function TrainerSelect({ value, onChange, placeholder }: { value?: string; onChange?: (v: string) => void; placeholder?: string }) {
  const [text, setText] = useState('')
  const d = useDebouncedValue(text)
  const q = useQuery({ queryKey: ['training', 'users', d], queryFn: () => training.users(d), enabled: d.trim().length >= 2, staleTime: 30_000 })
  const label = (u: { name: string; employeeId: string | null; userId: string }) => `${u.name} (${u.employeeId || u.userId})`
  const opts = (q.data ?? []).map((u) => ({ value: label(u), label: `${label(u)}${u.department ? ` · ${u.department}` : ''}` }))
  if (value && !opts.some((o) => o.value === value)) opts.unshift({ value, label: value })
  return <Select showSearch allowClear filterOption={false} value={value || undefined} onChange={(v) => onChange?.(v ?? '')} onSearch={setText} loading={q.isFetching} notFoundContent={null} placeholder={placeholder} options={opts} style={{ width: '100%' }} />
}

/** Tổng hợp đánh giá của mọi buổi đào tạo đã gửi phiếu: điểm hài lòng TB, tỉ lệ trả lời, phân bố 5→1, số ý kiến; bấm một buổi để xem chi tiết từng câu và ý kiến. */
function EvalTab({ sessions, errText, toast, refresh }: { sessions: TrainingSession[]; errText: (e: unknown) => string; toast: Toast; refresh: () => void }) {
  const { t } = useTranslation()
  const q = useQuery({ queryKey: ['training', 'evaluations'], queryFn: training.evaluations, retry: false })
  const [open, setOpen] = useState<TrainingSession | null>(null)
  const d = q.data
  const color = (v: number | null) => (v === null ? 'default' : v >= 4 ? 'green' : v >= 3 ? 'gold' : 'red')
  const columns: ColumnsType<TrainingEvaluationRow> = [
    { title: t('tr.m.title'), dataIndex: 'title', render: (v: string, r) => <div><b>{v}</b>{r.trainer && <div className="cell-muted">{r.trainer}</div>}</div> },
    { title: t('tr.m.date'), dataIndex: 'startAt', width: 120, sorter: (a, b) => a.startAt.localeCompare(b.startAt), defaultSortOrder: 'descend', render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: t('tr.m.evalAvg'), dataIndex: 'average', width: 130, sorter: (a, b) => (a.average ?? 0) - (b.average ?? 0), render: (v: number | null) => <Tag color={color(v)}>{v === null ? '—' : `${v.toFixed(2)} / 5`}</Tag> },
    { title: t('tr.m.evalRate'), width: 190, render: (_: unknown, r) => <div><Progress size="small" percent={r.attendees ? Math.round((100 * r.responses) / r.attendees) : 0} format={() => `${r.responses}/${r.attendees}`} /></div> },
    { title: t('tr.m.evalDist'), width: 190, render: (_: unknown, r) => <span style={{ whiteSpace: 'nowrap' }}>{[5, 4, 3, 2, 1].map((lv) => <Tag key={lv}>{lv}★ {r.distribution[lv - 1]}</Tag>)}</span> },
    { title: t('tr.m.evalComments'), dataIndex: 'comments', width: 90 },
    { title: '', width: 100, render: (_: unknown, r) => <Button size="small" onClick={() => setOpen(sessions.find((s) => s.id === r.sessionId) ?? null)}>{t('tr.m.evalView')}</Button> },
  ]
  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <StatTiles items={[{ label: t('tr.m.evalAvgAll'), value: d?.average === null || d?.average === undefined ? '—' : d.average.toFixed(2), color: '#16a34a' }, { label: t('tr.m.evalSessions'), value: d?.sessions ?? 0, color: '#2563eb' }, { label: t('tr.m.evalResponses'), value: d?.responses ?? 0, color: '#d97706' }]} />
      <Alert type="info" showIcon message={t('tr.m.evalHint')} />
      <DataTable<TrainingEvaluationRow> rowKey="sessionId" loading={q.isLoading} columns={columns} dataSource={d?.rows ?? []} pagination={{ pageSize: 20, showSizeChanger: false }} />
      {open && <SurveyModal session={open} tab="res" onClose={() => setOpen(null)} errText={errText} toast={toast} refresh={() => { refresh(); q.refetch() }} />}
    </Space>
  )
}
