import { useState } from 'react'
import { Alert, Avatar, Button, Checkbox, Collapse, DatePicker, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Tabs, Tag, TimePicker } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { BellOutlined, CarryOutOutlined, DeleteOutlined, EditOutlined, ClockCircleOutlined, MessageOutlined, PlusOutlined, RetweetOutlined, RobotOutlined, SendOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import dayjs, { type Dayjs } from 'dayjs'
import { DEPT_TASK_STATUSES, EVERYONE, deptTasks, type DeptContext, type DeptTask, type DeptTaskInput, type DeptTaskStatus, type RepeatUnit } from '../../api/deptTasks'
import { DataTable } from '../../components/DataTable'
import { PageBanner } from '../../components/PageBanner'
import { SearchBox } from '../../components/SearchBox'
import { SqlNotReady } from '../../components/SqlNotReady'
import { StatTiles } from '../../components/StatTiles'
import { useToast } from '../../hooks/useToast'
import { BotPanel } from './DeptBotPanel'
import { GroupsPanel } from './DeptGroupsPanel'
import { useErrText } from './useDeptErrText'
import { foldFilter, foldText } from '../../utils/search'

const PRI_COLOR: Record<number, string> = { 0: 'default', 1: 'blue', 2: 'red' }
const isOverdue = (x: DeptTask) => x.status !== 'DONE' && !!x.dueAt && dayjs(x.dueAt).isBefore(dayjs())

/** Trung tâm việc bộ phận: danh sách việc + kết nối nhóm Zalo. Quản trị chọn được bộ phận; người được cấp quyền chỉ thấy bộ phận của mình. */
export default function DeptTasksPage() {
  const { t } = useTranslation()
  const errText = useErrText()
  const [picked, setPicked] = useState<string>()
  const ctx = useQuery({ queryKey: ['dept-tasks', 'context', picked], queryFn: () => deptTasks.context(picked), retry: false, placeholderData: (p) => p })
  const c = ctx.data
  const notReady = ctx.isError && axios.isAxiosError(ctx.error) && ctx.error.response?.status === 503

  const banner = (
    <PageBanner
      avatar={<Avatar size={56} icon={<CarryOutOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
      title={t('nav.deptTasks')} subtitle={t('nav.deptTasksDesc')}
      extra={c && c.departments.length > 1
        ? <Select showSearch filterOption={foldFilter()} value={c.dept} onChange={setPicked} loading={ctx.isFetching} style={{ width: 240 }} aria-label={t('dt.dept')} options={c.departments.map((d) => ({ value: d, label: d }))} />
        : c && <Tag>{c.dept}</Tag>}
    />
  )
  if (notReady) return <div className="page wide">{banner}<SqlNotReady title={t('dt.notReady')} onRetry={() => ctx.refetch()} loading={ctx.isFetching} /></div>
  return (
    <div className="page wide">
      {banner}
      {ctx.isError && <Alert type="error" showIcon title={errText(ctx.error)} style={{ marginBottom: 16 }} />}
      {c && (
        <Tabs items={[
          { key: 'auto', label: t('dt.msg.tab'), icon: <MessageOutlined />, children: <GroupsPanel key={c.dept} ctx={c} /> },
          { key: 'bot', label: t('dt.bot.tab'), icon: <RobotOutlined />, children: <BotPanel key={c.dept} ctx={c} /> },
          { key: 'tasks', label: t('dt.taskTab'), icon: <CarryOutOutlined />, children: <TasksCard key={c.dept} ctx={c} /> },
        ]} />
      )}
    </div>
  )
}

/** Lặp mỗi 1 kỳ có tên riêng ("Hằng tuần"), nhiều hơn thì "Mỗi 2 tuần". */
const everyKey = (unit: string, every: number) => `dt.${every === 1 ? 'everyOne' : 'every'}.${unit}`

function TasksCard({ ctx }: { ctx: DeptContext }) {
  const { t } = useTranslation()
  const toast = useToast()
  const errText = useErrText()
  const qc = useQueryClient()
  const [all, setAll] = useState(false)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<DeptTask | 'new'>()
  const q = useQuery({ queryKey: ['dept-tasks', 'list', ctx.dept, all], queryFn: () => deptTasks.tasks(ctx.dept, all), retry: false })
  const refresh = () => qc.invalidateQueries({ queryKey: ['dept-tasks', 'list', ctx.dept] })
  const onError = (e: unknown) => toast.error(errText(e))
  const status = useMutation({ mutationFn: (x: { id: number; status: DeptTaskStatus }) => deptTasks.setStatus(ctx.dept, x.id, x.status), onSuccess: (r) => { if (r.nextDue) toast.success(t('dt.nextMade', { d: dayjs(r.nextDue).format('HH:mm DD/MM/YYYY') })); refresh() }, onError })
  const remove = useMutation({ mutationFn: (id: number) => deptTasks.remove(ctx.dept, id), onSuccess: () => { toast.success(t('dt.removed')); refresh() }, onError })

  const remind = useMutation({ mutationFn: (id: number) => deptTasks.remindTask(ctx.dept, id), onSuccess: () => toast.success(t('dt.zalo.reminded')), onError, onSettled: () => qc.invalidateQueries({ queryKey: ['dept-tasks', 'context'] }) })
  const canRemind = ctx.zaloConfigured && ctx.groups.length > 0
  const groupName = (r: DeptTask) => (ctx.groups.length > 1 ? (r.groupId ? ctx.groups.find((g) => g.id === r.groupId) : ctx.groups[0])?.name : undefined)
  const who = (r: DeptTask) => (r.assigneeId === EVERYONE ? t('dt.everyone') : r.assigneeName)

  const rows = q.data ?? []
  const key = foldText(search)
  const shown = key ? rows.filter((r) => foldText(`${r.title} ${who(r) ?? ''} ${r.assigneeId ?? ''}`).includes(key)) : rows
  const open = rows.filter((r) => r.status !== 'DONE')

  const columns: ColumnsType<DeptTask> = [
    { title: t('dt.title'), dataIndex: 'title', width: 320, render: (_, r) => <div><b>{r.title}</b>{r.detail && <div className="cell-muted" style={{ whiteSpace: 'pre-wrap' }}>{r.detail}</div>}{(r.repeatUnit || r.remindAt || groupName(r)) && <div style={{ marginTop: 4 }}>{groupName(r) && <Tag icon={<SendOutlined />} color="cyan">{groupName(r)}</Tag>}{r.repeatUnit && <Tag icon={<RetweetOutlined />} color="geekblue">{t(everyKey(r.repeatUnit, r.repeatEvery ?? 1), { count: r.repeatEvery ?? 1 })}{r.autoNext && ` · ${t('dt.autoShort')}`}</Tag>}{r.remindAt && <Tag icon={<ClockCircleOutlined />}>{t('dt.atTag', { at: r.remindAt })}</Tag>}</div>}</div> },
    { title: t('dt.who'), dataIndex: 'assigneeName', width: 180, render: (_, r) => who(r) ?? <span className="cell-muted">{t('dt.whoNone')}</span> },
    { title: t('dt.due'), dataIndex: 'dueAt', width: 170, sorter: (a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'), render: (_, r) => r.dueAt && <Space size={6}>{dayjs(r.dueAt).format('DD/MM/YYYY HH:mm')}{isOverdue(r) && <Tag color="red">{t('dt.overdue')}</Tag>}</Space> },
    { title: t('dt.priority'), dataIndex: 'priority', width: 110, sorter: (a, b) => a.priority - b.priority, render: (_, r) => <Tag color={PRI_COLOR[r.priority]}>{t(`dt.pri.${r.priority}`)}</Tag> },
    {
      title: t('dt.status'), dataIndex: 'status', width: 150,
      render: (_, r) => <Select size="small" value={r.status} style={{ width: 130 }} aria-label={t('dt.status')} loading={status.isPending && status.variables?.id === r.id} onChange={(s) => status.mutate({ id: r.id, status: s })} options={DEPT_TASK_STATUSES.map((s) => ({ value: s, label: t(`dt.st.${s}`) }))} />,
    },
    {
      title: t('dt.actions'), key: 'act', width: 150,
      render: (_, r) => (
        <Space>
          <Popconfirm title={t('dt.remindOneAsk')} okText={t('dt.msg.send')} cancelText={t('dt.cancel')} onConfirm={() => remind.mutate(r.id)} disabled={!canRemind}><Button size="small" icon={<BellOutlined />} aria-label={t('dt.remindOne')} title={t(canRemind ? 'dt.remindOne' : 'dt.err.no_group')} disabled={!canRemind} loading={remind.isPending && remind.variables === r.id} /></Popconfirm>
          <Button size="small" icon={<EditOutlined />} aria-label={t('dt.edit')} onClick={() => setEditing(r)} />
          <Popconfirm title={t('dt.removeAsk')} okText={t('dt.remove')} cancelText={t('dt.cancel')} onConfirm={() => remove.mutate(r.id)}><Button size="small" danger icon={<DeleteOutlined />} aria-label={t('dt.remove')} /></Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <>
      <StatTiles items={[
        { label: t('dt.open'), value: open.length, color: 'var(--c-primary)' },
        { label: t('dt.overdue'), value: open.filter(isOverdue).length, color: '#dc2626' },
        { label: t('dt.today'), value: open.filter((r) => r.dueAt && dayjs(r.dueAt).isSame(dayjs(), 'day')).length, color: '#d97706' },
        { label: t('dt.done'), value: rows.length - open.length, color: '#16a34a' },
      ]} />
      {q.isError && <Alert type="error" showIcon title={errText(q.error)} style={{ marginBottom: 16 }} />}
      <div className="list-table" style={{ marginBottom: 16 }}>
        <Space wrap style={{ marginBottom: 12 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>{t('dt.add')}</Button>
          <SearchBox allowClear style={{ width: 280 }} placeholder={t('dt.searchPh')} onSearch={setSearch} />
          <Checkbox checked={all} onChange={(e) => setAll(e.target.checked)}>{t('dt.showAll')}</Checkbox>
        </Space>
        <DataTable<DeptTask> rowKey="id" size="small" loading={q.isLoading} columns={columns} dataSource={shown} columnFilters={false} scroll={{ x: 1080 }} locale={{ emptyText: t('dt.empty') }} pagination={{ defaultPageSize: 20, showSizeChanger: true }} />
      </div>
      {editing && <TaskModal ctx={ctx} task={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); toast.success(t('dt.saved')); refresh() }} />}
    </>
  )
}

interface TaskForm { title: string; detail?: string; priority: number; dueAt?: Dayjs | null; assigneeId?: string; remindDays: string[]; remindAt?: Dayjs | null; groupId?: number; repeat: string; every?: number; unit?: RepeatUnit; autoNext?: boolean }

/** Mốc nhắc mặc định, trùng DeptTaskReminder.DefaultDays ở backend. */
const DEFAULT_REMIND = [2, 1]
const REMIND_DAYS = [1, 2, 3, 5, 7, 10, 15, 30]
/** Ô mốc nhắc cho chọn sẵn hoặc tự gõ ("10", "10 ngày", "10,5"): chỉ giữ số, bỏ trùng, xếp từ xa đến gần. */
const cleanDays = (v: string[]) => [...new Set(v.flatMap((x) => x.match(/\d+/g) ?? []).map(Number))].sort((a, b) => b - a).map(String)
/** Kiểu lặp có sẵn dạng "đơn vị-số"; "custom" thì nhập số và đơn vị riêng. */
const REPEATS = ['DAY-1', 'WEEK-1', 'MONTH-1', 'MONTH-3']

function TaskModal({ ctx, task, onClose, onSaved }: { ctx: DeptContext; task?: DeptTask; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const errText = useErrText()
  const [form] = Form.useForm<TaskForm>()
  const repeat = Form.useWatch('repeat', form) ?? 'none'
  const dueAt = Form.useWatch('dueAt', form)
  const days = (Form.useWatch('remindDays', form) ?? []).map(Number)
  const remindAt = Form.useWatch('remindAt', form)
  const [every, unit] = [Form.useWatch('every', form) ?? 1, Form.useWatch('unit', form) ?? 'DAY']
  // trùng DeptTaskReminder.IsMilestone: mốc dài hơn một kỳ lặp thì bỏ qua
  const [pUnit, pEvery] = repeat === 'custom' ? [unit, every] : [repeat.split('-')[0], Number(repeat.split('-')[1])]
  const period = pUnit === 'DAY' ? pEvery : pUnit === 'WEEK' ? pEvery * 7 : Infinity
  const remindOnDates = dueAt ? [...days.filter((d) => d < period), 0].map((d) => dueAt.subtract(d, 'day')).filter((d) => !d.isBefore(dayjs(), 'day')).map((d) => d.format('DD/MM')) : []
  const groupId = Form.useWatch('groupId', form)
  const target = ctx.groups.find((g) => g.id === groupId)
  const preset = task?.repeatUnit ? `${task.repeatUnit}-${task.repeatEvery ?? 1}` : 'none'
  const save = useMutation({
    mutationFn: async (v: TaskForm) => {
      const [unit, every] = v.repeat === 'none' ? [null, null] : v.repeat === 'custom' ? [v.unit ?? 'DAY', v.every ?? 1] : [v.repeat.split('-')[0] as RepeatUnit, Number(v.repeat.split('-')[1])]
      const b: DeptTaskInput = { title: v.title.trim(), detail: v.detail?.trim(), priority: v.priority, dueAt: v.dueAt ? v.dueAt.format('YYYY-MM-DDTHH:mm:00') : null, assigneeId: v.assigneeId ?? null, remindDays: v.remindDays.map(Number), remindAt: v.remindAt ? v.remindAt.format('HH:mm') : null, groupId: v.groupId ?? null, repeatUnit: unit, repeatEvery: every, autoNext: !!unit && !!v.autoNext }
      if (task) await deptTasks.update(ctx.dept, task.id, b)
      else await deptTasks.add(ctx.dept, b)
    },
    onSuccess: onSaved, onError: (e) => toast.error(errText(e)),
  })
  return (
    <Modal open title={t(task ? 'dt.edit' : 'dt.add')} okText={t('dt.save')} cancelText={t('dt.cancel')} confirmLoading={save.isPending} onCancel={onClose} onOk={() => form.submit()}>
      <Form<TaskForm> form={form} layout="vertical" onFinish={(v) => save.mutate(v)}
        initialValues={{ title: task?.title, detail: task?.detail ?? undefined, priority: task?.priority ?? 1, dueAt: task?.dueAt ? dayjs(task.dueAt) : undefined, assigneeId: task?.assigneeId ?? undefined,
          remindDays: (task?.remindDays ?? DEFAULT_REMIND).map(String), remindAt: task?.remindAt ? dayjs(task.remindAt, 'HH:mm') : undefined, groupId: task?.groupId ?? (task || ctx.groups.length === 1 ? ctx.groups[0]?.id : undefined), repeat: preset === 'none' || REPEATS.includes(preset) ? preset : 'custom', every: task?.repeatEvery ?? 2, unit: task?.repeatUnit ?? 'DAY', autoNext: task?.autoNext ?? false }}>
        <Form.Item name="title" label={t('dt.title')} rules={[{ required: true, whitespace: true, message: t('dt.needTitle') }]}><Input maxLength={200} autoFocus /></Form.Item>
        <Form.Item name="detail" label={t('dt.detail')}><Input.TextArea rows={3} maxLength={2000} /></Form.Item>
        {ctx.groups.length > 0 && (
          <Form.Item name="groupId" label={t('dt.kind')} rules={[{ required: true, message: t('dt.err.choose_group') }]}>
            <Select showSearch filterOption={foldFilter()} placeholder={t('dt.kindPh')} options={ctx.groups.map((g) => ({ value: g.id, label: g.name }))} />
          </Form.Item>
        )}
        <Form.Item name="assigneeId" label={t('dt.who')}>
          <Select allowClear showSearch filterOption={foldFilter()} placeholder={t('dt.whoNone')} options={[{ value: EVERYONE, label: t('dt.everyone') }, ...ctx.people.map((p) => ({ value: p.id, label: `${p.name} (${p.id})${p.position ? ` · ${p.position}` : ''}` }))]} />
        </Form.Item>
        <Space wrap size={16}>
          <Form.Item name="dueAt" label={t('dt.due')} dependencies={['repeat', 'remindAt']} rules={[{ required: repeat !== 'none' || !!remindAt, message: t(repeat !== 'none' ? 'dt.err.repeat_needs_due' : 'dt.err.remind_at_needs_due') }]}><DatePicker showTime={{ format: 'HH:mm', defaultValue: dayjs('17:00', 'HH:mm') }} format="DD/MM/YYYY HH:mm" /></Form.Item>
          <Form.Item name="priority" label={t('dt.priority')}><Select style={{ width: 140 }} options={[0, 1, 2].map((p) => ({ value: p, label: t(`dt.pri.${p}`) }))} /></Form.Item>
        </Space>
        <Form.Item name="remindDays" label={t('dt.before')} normalize={cleanDays} extra={remindOnDates.length ? t('dt.remindPreview', { d: remindOnDates.join(', ') }) : t('dt.beforeHint')}
          rules={[{ validator: (_, v: string[]) => (v.length <= 8 && v.every((d) => +d >= 1 && +d <= 90) ? Promise.resolve() : Promise.reject(new Error(t('dt.err.invalid_remind')))) }]}>
          <Select mode="tags" tokenSeparators={[',', ' ', ';']} placeholder={t('dt.beforeNone')} options={[...new Set([...REMIND_DAYS, ...days])].sort((x, y) => x - y).map((d) => ({ value: String(d), label: t('dt.beforeDays', { count: d }) }))} />
        </Form.Item>
        <Collapse ghost defaultActiveKey={task?.repeatUnit || task?.remindAt ? ['more'] : []} items={[{ key: 'more', label: t('dt.more'), forceRender: true, children: (
          <>
            <Form.Item name="remindAt" label={t('dt.ownTime')} extra={t(target && !target.remindOn ? 'dt.ownTimeHintOff' : 'dt.ownTimeHint', { at: target?.remindAt ?? '08:00' })}><TimePicker format="HH:mm" minuteStep={5} needConfirm={false} showNow={false} placeholder={t('dt.ownTimePh')} style={{ width: 200 }} /></Form.Item>
            <Space wrap size={16} align="start">
              <Form.Item name="repeat" label={t('dt.repeat')}><Select style={{ width: 200 }} options={[{ value: 'none', label: t('dt.repeatNone') }, ...REPEATS.map((r) => ({ value: r, label: t(everyKey(r.split('-')[0], Number(r.split('-')[1])), { count: Number(r.split('-')[1]) }) })), { value: 'custom', label: t('dt.repeatCustom') }]} /></Form.Item>
            </Space>
            {repeat === 'custom' && (
              <Form.Item label={t('dt.everyLabel')}>
                <Space>
                  <Form.Item name="every" noStyle rules={[{ required: true, message: t('dt.err.invalid_repeat') }]}><InputNumber min={1} max={90} precision={0} aria-label={t('dt.everyLabel')} /></Form.Item>
                  <Form.Item name="unit" noStyle><Select style={{ width: 120 }} aria-label={t('dt.repeat')} options={(['DAY', 'WEEK', 'MONTH'] as const).map((u) => ({ value: u, label: t(`dt.unit.${u}`) }))} /></Form.Item>
                </Space>
              </Form.Item>
            )}
            {repeat !== 'none' && <Form.Item name="autoNext" valuePropName="checked" extra={t('dt.autoHint')}><Checkbox>{t('dt.auto')}</Checkbox></Form.Item>}
          </>
        ) }]} />
      </Form>
    </Modal>
  )
}
