import { useState } from 'react'
import { Alert, Button, Card, Checkbox, DatePicker, Empty, Form, Input, Modal, Popconfirm, Radio, Select, Space, Switch, Tag, TimePicker } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { BellOutlined, DeleteOutlined, EditOutlined, PlusOutlined, SearchOutlined, SendOutlined, TeamOutlined, UserAddOutlined, UserOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { deptTasks, type DeptContext, type DeptGroup, type DeptGroupInput, type DeptMessage, type DeptMessageInput, type DeptMessageView, type MessageKind } from '../../api/deptTasks'
import { DataTable } from '../../components/DataTable'
import { useToast } from '../../hooks/useToast'
import { useErrText } from './useDeptErrText'

const WORKDAYS = [1, 2, 3, 4, 5, 6]
const WEEK = [...WORKDAYS, 7]

/** Tab "Tin tự động": mỗi nhóm Zalo một khung, trong khung là danh sách tin gửi theo giờ. */
export function GroupsPanel({ ctx }: { ctx: DeptContext }) {
  const { t } = useTranslation()
  const toast = useToast()
  const errText = useErrText()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<DeptGroup | 'new' | 'person'>()
  const q = useQuery({ queryKey: ['dept-tasks', 'messages', ctx.dept], queryFn: () => deptTasks.messages(ctx.dept), retry: false })
  return (
    <>
      {!ctx.zaloConfigured && <Alert type="warning" showIcon title={t('dt.zalo.noToken')} style={{ marginBottom: 16 }} />}
      {q.isError && <Alert type="error" showIcon title={errText(q.error)} style={{ marginBottom: 16 }} />}
      <Space wrap style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>{t('dt.zalo.add')}</Button>
        <Button icon={<UserAddOutlined />} onClick={() => setEditing('person')}>{t('dt.person.add')}</Button>
        <span className="cell-muted">{t('dt.zalo.intro')}</span>
      </Space>
      {ctx.groups.length === 0 && <Card><Empty description={t('dt.zalo.none')} /></Card>}
      {ctx.groups.map((g) => <GroupCard key={g.id} ctx={ctx} group={g} rows={(q.data ?? []).filter((x) => x.message.groupId === g.id)} loading={q.isLoading} onEdit={() => setEditing(g)} />)}
      {editing && <GroupModal ctx={ctx} group={typeof editing === 'string' ? undefined : editing} person={editing === 'person' || (typeof editing === 'object' && editing.isPerson)} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); toast.success(t('dt.saved')); qc.invalidateQueries({ queryKey: ['dept-tasks'] }) }} />}
    </>
  )
}

function GroupCard({ ctx, group: g, rows, loading, onEdit }: { ctx: DeptContext; group: DeptGroup; rows: DeptMessageView[]; loading: boolean; onEdit: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const errText = useErrText()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<DeptMessage | 'new'>()
  const refresh = () => qc.invalidateQueries({ queryKey: ['dept-tasks'] })
  const onError = (e: unknown) => toast.error(errText(e))
  const off = !ctx.zaloConfigured
  const test = useMutation({ mutationFn: () => deptTasks.testGroup(ctx.dept, g.id), onSuccess: () => toast.success(t('dt.zalo.sent')), onError, onSettled: refresh })
  const remind = useMutation({ mutationFn: () => deptTasks.remindNow(ctx.dept, g.id), onSuccess: () => toast.success(t('dt.zalo.reminded')), onError, onSettled: refresh })
  const removeGroup = useMutation({ mutationFn: () => deptTasks.removeGroup(ctx.dept, g.id), onSuccess: () => { toast.success(t('dt.zalo.removed')); refresh() }, onError })
  const send = useMutation({ mutationFn: (id: number) => deptTasks.sendMessage(ctx.dept, id), onSuccess: () => toast.success(t('dt.msg.sent')), onError, onSettled: refresh })
  const toggle = useMutation({ mutationFn: (m: DeptMessage) => deptTasks.saveMessage(ctx.dept, m.groupId, m.id, { content: m.content, times: m.times, kind: m.kind, weekdays: m.weekdays, monthDays: m.monthDays, onDate: m.onDate, skipOff: m.skipOff, enabled: !m.enabled }), onError, onSettled: refresh })
  const remove = useMutation({ mutationFn: (id: number) => deptTasks.removeMessage(ctx.dept, id), onSuccess: () => { toast.success(t('dt.msg.removed')); refresh() }, onError })

  const daysText = (m: DeptMessage) => {
    if (m.kind === 'ONCE') return dayjs(m.onDate).format('DD/MM/YYYY')
    if (m.kind === 'MONTH') return t('dt.msg.monthText', { d: m.monthDays.join(', ') })
    if (m.weekdays.length === 7) return t('dt.msg.everyDay')
    if (m.weekdays.join() === WORKDAYS.join()) return t('dt.msg.workdays')
    return m.weekdays.map((d) => t(`dt.msg.wd.${d}`)).join(', ')
  }
  const columns: ColumnsType<DeptMessageView> = [
    { title: t('dt.msg.times'), key: 'times', width: 150, render: (_, { message: m }) => <Space wrap size={4}>{m.times.map((x) => <Tag key={x} color={m.enabled ? 'blue' : 'default'} style={{ marginInlineEnd: 0 }}>{x}</Tag>)}</Space> },
    { title: t('dt.msg.content'), key: 'content', width: 380, render: (_, { message: m }) => <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.content}</div> },
    { title: t('dt.msg.days'), key: 'days', width: 170, render: (_, { message: m }) => daysText(m) },
    {
      title: t('dt.msg.next'), key: 'next', width: 170,
      render: (_, { message: m, nextAt }) => (
        <div>
          {nextAt ? dayjs(nextAt).format('HH:mm DD/MM/YYYY') : <span className="cell-muted">{t(m.enabled ? 'dt.msg.noNext' : 'dt.zalo.off')}</span>}
          {m.lastSentAt && <div className="cell-muted">{t(m.lastOk ? 'dt.msg.lastOk' : 'dt.msg.lastFail', { at: dayjs(m.lastSentAt).format('HH:mm DD/MM') })}</div>}
        </div>
      ),
    },
    { title: t('dt.msg.on'), key: 'on', width: 80, render: (_, { message: m }) => <Switch size="small" checked={m.enabled} aria-label={t('dt.msg.on')} loading={toggle.isPending && toggle.variables?.id === m.id} onChange={() => toggle.mutate(m)} /> },
    {
      title: t('dt.actions'), key: 'act', width: 140,
      render: (_, { message: m }) => (
        <Space>
          <Popconfirm title={t('dt.msg.sendAsk')} okText={t('dt.msg.send')} cancelText={t('dt.cancel')} onConfirm={() => send.mutate(m.id)} disabled={off}><Button size="small" icon={<SendOutlined />} disabled={off} aria-label={t('dt.msg.send')} title={t('dt.msg.send')} loading={send.isPending && send.variables === m.id} /></Popconfirm>
          <Button size="small" icon={<EditOutlined />} aria-label={t('dt.msg.edit')} title={t('dt.msg.edit')} onClick={() => setEditing(m)} />
          <Popconfirm title={t('dt.msg.removeAsk')} okText={t('dt.remove')} cancelText={t('dt.cancel')} onConfirm={() => remove.mutate(m.id)}><Button size="small" danger icon={<DeleteOutlined />} aria-label={t('dt.remove')} title={t('dt.remove')} /></Popconfirm>
        </Space>
      ),
    },
  ]
  return (
    <Card style={{ marginBottom: 16 }}
      title={<Space wrap>{g.isPerson ? <UserOutlined /> : <TeamOutlined />}{g.name}{g.isPerson && <Tag>{t('dt.person.tag')}</Tag>}{g.lastTestOk === true ? <Tag color="green">{t('dt.zalo.connected')}</Tag> : g.lastTestOk === false ? <Tag color="red">{t('dt.zalo.failed')}</Tag> : <Tag color="orange">{t('dt.zalo.notTested')}</Tag>}</Space>}
      extra={
        <Space wrap>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>{t('dt.msg.add')}</Button>
          <Button icon={<SendOutlined />} disabled={off} loading={test.isPending} onClick={() => test.mutate()}>{t('dt.zalo.test')}</Button>
          {g.remindOn && <Popconfirm title={t('dt.zalo.remindAsk')} okText={t('dt.zalo.remindNow')} cancelText={t('dt.cancel')} onConfirm={() => remind.mutate()} disabled={off}><Button icon={<BellOutlined />} disabled={off} loading={remind.isPending}>{t('dt.zalo.remindNow')}</Button></Popconfirm>}
          <Button icon={<EditOutlined />} aria-label={t('dt.zalo.edit')} title={t('dt.zalo.edit')} onClick={onEdit} />
          <Popconfirm title={t('dt.zalo.removeAsk')} okText={t('dt.remove')} cancelText={t('dt.cancel')} onConfirm={() => removeGroup.mutate()}><Button danger icon={<DeleteOutlined />} aria-label={t('dt.zalo.remove')} title={t('dt.zalo.remove')} /></Popconfirm>
        </Space>
      }>
      <DataTable<DeptMessageView> rowKey={(x) => x.message.id} size="small" loading={loading} columns={columns} dataSource={rows} columnFilters={false} scroll={{ x: 1090 }} locale={{ emptyText: t('dt.msg.empty') }} pagination={false} />
      {editing && <MessageModal ctx={ctx} group={g} message={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); toast.success(t('dt.saved')); refresh() }} />}
    </Card>
  )
}

interface MessageForm { content: string; times: string[]; kind: MessageKind; weekdays?: number[]; monthDays?: number[]; onDate?: Dayjs; skipOff?: boolean }

const HALF_HOURS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)
/** "14", "14h", "14h30", "8:5" → "14:00", "14:00", "14:30", "08:05"; không phải giờ thì giữ nguyên để báo lỗi. */
const toTime = (v: string) => {
  const m = /^(\d{1,2})(?:\s*[h:g.]\s*(\d{1,2})?)?$/i.exec(v.trim())
  return m && +m[1] < 24 && +(m[2] ?? 0) < 60 ? `${m[1].padStart(2, '0')}:${(m[2] ?? '0').padStart(2, '0')}` : v.trim()
}

function MessageModal({ ctx, group, message: m, onClose, onSaved }: { ctx: DeptContext; group: DeptGroup; message?: DeptMessage; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const errText = useErrText()
  const [form] = Form.useForm<MessageForm>()
  const kind = Form.useWatch('kind', form) ?? m?.kind ?? 'WEEK'
  const save = useMutation({
    mutationFn: (v: MessageForm) => {
      const b: DeptMessageInput = { content: v.content.trim(), times: v.times, kind: v.kind, weekdays: v.kind === 'WEEK' ? v.weekdays ?? [] : [], monthDays: v.kind === 'MONTH' ? v.monthDays ?? [] : [], onDate: v.kind === 'ONCE' && v.onDate ? v.onDate.format('YYYY-MM-DD') : null, skipOff: v.skipOff ?? m?.skipOff ?? true, enabled: m?.enabled ?? true }
      return deptTasks.saveMessage(ctx.dept, group.id, m?.id, b)
    },
    onSuccess: onSaved, onError: (e) => toast.error(errText(e)),
  })
  const needDays = [{ required: true, message: t('dt.err.invalid_days') }]
  return (
    <Modal open title={`${t(m ? 'dt.msg.edit' : 'dt.msg.add')} · ${group.name}`} okText={t('dt.save')} cancelText={t('dt.cancel')} confirmLoading={save.isPending} onCancel={onClose} onOk={() => form.submit()}>
      <Form<MessageForm> form={form} layout="vertical" onFinish={(v) => save.mutate(v)}
        initialValues={{ content: m?.content, times: m?.times ?? [], kind: m?.kind ?? 'WEEK', weekdays: m?.weekdays.length ? m.weekdays : WORKDAYS, monthDays: m?.monthDays ?? [], onDate: m?.onDate ? dayjs(m.onDate) : undefined, skipOff: m?.skipOff ?? true }}>
        <Form.Item name="content" label={t('dt.msg.content')} extra={t('dt.msg.contentHint')} rules={[{ required: true, whitespace: true, message: t('dt.err.invalid_content') }]}><Input.TextArea rows={4} maxLength={1500} showCount autoFocus placeholder={t('dt.msg.contentPh')} /></Form.Item>
        <Form.Item name="times" label={t('dt.msg.times')} extra={t('dt.msg.timesHint')} normalize={(v: string[]) => [...new Set(v.map(toTime))].sort()}
          rules={[{ required: true, message: t('dt.err.invalid_times') }, { validator: (_, v: string[]) => (v.length <= 12 && v.every((x) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x)) ? Promise.resolve() : Promise.reject(new Error(t('dt.err.invalid_times')))) }]}>
          <Select mode="tags" tokenSeparators={[',', ' ', ';']} placeholder={t('dt.msg.timesPh')} options={HALF_HOURS.map((x) => ({ value: x, label: x }))} />
        </Form.Item>
        <Form.Item name="kind" label={t('dt.msg.days')}><Radio.Group optionType="button" options={(['WEEK', 'MONTH', 'ONCE'] as const).map((k) => ({ value: k, label: t(`dt.msg.kind.${k}`) }))} /></Form.Item>
        {kind === 'WEEK' && <Form.Item name="weekdays" rules={needDays}><Checkbox.Group options={WEEK.map((d) => ({ value: d, label: t(`dt.msg.wd.${d}`) }))} /></Form.Item>}
        {kind === 'MONTH' && <Form.Item name="monthDays" extra={t('dt.msg.monthHint')} rules={needDays}><Select mode="multiple" placeholder={t('dt.msg.monthPh')} options={Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} /></Form.Item>}
        {kind === 'ONCE' && <Form.Item name="onDate" rules={needDays}><DatePicker format="DD/MM/YYYY" minDate={dayjs().startOf('day')} /></Form.Item>}
        {kind !== 'ONCE' && <Form.Item name="skipOff" valuePropName="checked" extra={kind === 'MONTH' ? t('dt.msg.skipMonth') : undefined}><Checkbox>{t('dt.msg.skip')}</Checkbox></Form.Item>}
      </Form>
    </Modal>
  )
}

interface GroupForm { name: string; zaloGroupId: string; zaloLink?: string; remindOn: boolean; remindAt: Dayjs }

/** Thêm / sửa nơi nhận tin: nhóm Zalo, hoặc chat riêng với một người (person). */
function GroupModal({ ctx, group, person, onClose, onSaved }: { ctx: DeptContext; group?: DeptGroup; person: boolean; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const errText = useErrText()
  const k = person ? 'dt.person' : 'dt.zalo'
  const [form] = Form.useForm<GroupForm>()
  const remindOn = Form.useWatch('remindOn', form)
  const onError = (e: unknown) => toast.error(errText(e))
  const save = useMutation({
    mutationFn: (v: GroupForm) => {
      const b: DeptGroupInput = { name: v.name.trim(), zaloGroupId: v.zaloGroupId.trim(), zaloLink: v.zaloLink?.trim() ?? '', remindOn: v.remindOn, remindAt: v.remindAt.format('HH:mm') }
      return deptTasks.saveGroup(ctx.dept, group?.id, b)
    },
    onSuccess: onSaved, onError,
  })
  const detect = useMutation({
    mutationFn: () => deptTasks.detectGroup(person), onError,
    onSuccess: (r) => {
      if (!r.found || !r.group) { toast.warning(t(`${k}.notFound`)); return }
      form.setFieldValue('zaloGroupId', r.group.groupId)
      if (person && r.group.from && !form.getFieldValue('name')) form.setFieldValue('name', r.group.from)
      toast.success(t(`${k}.found`, { from: r.group.from ?? '?' }))
    },
  })
  return (
    <Modal open title={t(group ? `${k}.edit` : `${k}.add`)} okText={t('dt.save')} cancelText={t('dt.cancel')} confirmLoading={save.isPending} onCancel={onClose} onOk={() => form.submit()}>
      <Alert type="info" showIcon title={t(`${k}.steps`)} style={{ marginBottom: 16 }} />
      <Form<GroupForm> form={form} layout="vertical" onFinish={(v) => save.mutate(v)}
        initialValues={{ name: group?.name, zaloGroupId: group?.zaloGroupId, zaloLink: group?.zaloLink ?? undefined, remindOn: group?.remindOn ?? false, remindAt: dayjs(group?.remindAt ?? '08:00', 'HH:mm') }}>
        <Form.Item name="name" label={t(`${k}.name`)} extra={t(`${k}.nameHint`)} rules={[{ required: true, whitespace: true, message: t(person ? 'dt.person.needName' : 'dt.err.invalid_group_name') }]}><Input maxLength={100} autoFocus /></Form.Item>
        <Form.Item label={t(`${k}.groupId`)} required>
          <Space align="start">
            <Form.Item name="zaloGroupId" noStyle rules={[{ required: true, whitespace: true, message: t(person ? 'dt.person.needId' : 'dt.err.no_group_id') }]}><Input maxLength={100} placeholder={person ? undefined : 'zgr-…'} style={{ width: 280 }} aria-label={t(`${k}.groupId`)} /></Form.Item>
            <Button icon={<SearchOutlined />} disabled={!ctx.zaloConfigured} loading={detect.isPending} onClick={() => detect.mutate()}>{t(`${k}.detect`)}</Button>
          </Space>
        </Form.Item>
        {!person && <Form.Item name="zaloLink" label={t('dt.zalo.link')}><Input maxLength={300} placeholder="https://zalo.me/g/…" /></Form.Item>}
        <Form.Item label={t('dt.zalo.remind')} extra={t('dt.zalo.remindHint')}>
          <Space>
            <Form.Item name="remindOn" valuePropName="checked" noStyle><Switch aria-label={t('dt.zalo.remind')} /></Form.Item>
            <Form.Item name="remindAt" noStyle><TimePicker format="HH:mm" minuteStep={5} needConfirm={false} allowClear={false} showNow={false} disabled={!remindOn} aria-label={t('dt.zalo.remindAt')} /></Form.Item>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  )
}
