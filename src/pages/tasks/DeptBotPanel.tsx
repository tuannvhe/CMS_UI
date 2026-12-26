import { useState } from 'react'
import { Alert, Button, Card, Form, Input, Modal, Popconfirm, Select, Space, Switch, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { CloseOutlined, DeleteOutlined, EditOutlined, PlusOutlined, RobotOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { deptTasks, type DeptBotAnswer, type DeptBotAnswerInput, type DeptBotQuestion, type DeptContext } from '../../api/deptTasks'
import { DataTable } from '../../components/DataTable'
import { useToast } from '../../hooks/useToast'
import { useErrText } from './useDeptErrText'

/** Tab "Trả lời tự động": câu trả lời soạn sẵn khi có người tag @bot, và các câu bot chưa trả lời được. */
export function BotPanel({ ctx }: { ctx: DeptContext }) {
  const { t } = useTranslation()
  const toast = useToast()
  const errText = useErrText()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<DeptBotAnswer | DeptBotQuestion | 'new'>()
  const q = useQuery({ queryKey: ['dept-tasks', 'bot', ctx.dept], queryFn: () => deptTasks.bot(ctx.dept), retry: false })
  const refresh = () => qc.invalidateQueries({ queryKey: ['dept-tasks', 'bot', ctx.dept] })
  const onError = (e: unknown) => toast.error(errText(e))
  const toggle = useMutation({ mutationFn: (a: DeptBotAnswer) => deptTasks.saveAnswer(ctx.dept, a.id, { keywords: a.keywords, answer: a.answer, enabled: !a.enabled, questionId: null }), onError, onSettled: refresh })
  const remove = useMutation({ mutationFn: (id: number) => deptTasks.removeAnswer(ctx.dept, id), onSuccess: () => toast.success(t('dt.bot.removed')), onError, onSettled: refresh })
  const dismiss = useMutation({ mutationFn: (id: number) => deptTasks.dismissQuestion(ctx.dept, id), onError, onSettled: refresh })
  const ask = useMutation({ mutationFn: (question: string) => deptTasks.tryBot(ctx.dept, question), onError })

  const answers: ColumnsType<DeptBotAnswer> = [
    { title: t('dt.bot.keywords'), key: 'keywords', width: 280, render: (_, a) => <Space wrap size={4}>{a.keywords.map((k) => <Tag key={k} color={a.enabled ? 'blue' : 'default'} style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}>{k}</Tag>)}</Space> },
    { title: t('dt.bot.answer'), key: 'answer', width: 420, render: (_, a) => <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{a.answer}</div> },
    { title: t('dt.msg.on'), key: 'on', width: 80, render: (_, a) => <Switch size="small" checked={a.enabled} aria-label={t('dt.msg.on')} loading={toggle.isPending && toggle.variables?.id === a.id} onChange={() => toggle.mutate(a)} /> },
    {
      title: t('dt.actions'), key: 'act', width: 110,
      render: (_, a) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} aria-label={t('dt.bot.edit')} title={t('dt.bot.edit')} onClick={() => setEditing(a)} />
          <Popconfirm title={t('dt.bot.removeAsk')} okText={t('dt.remove')} cancelText={t('dt.cancel')} onConfirm={() => remove.mutate(a.id)}><Button size="small" danger icon={<DeleteOutlined />} aria-label={t('dt.remove')} title={t('dt.remove')} /></Popconfirm>
        </Space>
      ),
    },
  ]
  const questions: ColumnsType<DeptBotQuestion> = [
    { title: t('dt.bot.question'), key: 'question', width: 360, render: (_, x) => <div style={{ wordBreak: 'break-word' }}>{x.question}{x.times > 1 && <Tag color="orange" style={{ marginInlineStart: 8 }}>{t('dt.bot.times', { n: x.times })}</Tag>}</div> },
    { title: t('dt.bot.askedBy'), key: 'by', width: 240, render: (_, x) => <div>{x.askedBy}<div className="cell-muted">{[x.groupName, dayjs(x.lastAt).format('HH:mm DD/MM')].filter(Boolean).join(' · ')}</div></div> },
    {
      title: t('dt.actions'), key: 'act', width: 220,
      render: (_, x) => (
        <Space>
          <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setEditing(x)}>{t('dt.bot.write')}</Button>
          <Button size="small" icon={<CloseOutlined />} loading={dismiss.isPending && dismiss.variables === x.id} onClick={() => dismiss.mutate(x.id)}>{t('dt.bot.dismiss')}</Button>
        </Space>
      ),
    },
  ]
  if (q.isError) return <Alert type="error" showIcon title={errText(q.error)} action={<Button size="small" loading={q.isFetching} onClick={() => q.refetch()}>{t('dt.bot.retry')}</Button>} />
  const waiting = q.data?.questions ?? []
  return (
    <>
      {!ctx.zaloConfigured && <Alert type="warning" showIcon title={t('dt.zalo.noToken')} style={{ marginBottom: 16 }} />}
      <Alert type="info" showIcon icon={<RobotOutlined />} title={t('dt.bot.intro')} description={q.data && (q.data.aiModel ? t('dt.bot.aiOn', { model: q.data.aiModel }) : t('dt.bot.aiOff'))} style={{ marginBottom: 16 }} />
      <Card style={{ marginBottom: 16 }} title={t('dt.bot.listTitle')} extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>{t('dt.bot.add')}</Button>}>
        <DataTable<DeptBotAnswer> rowKey="id" size="small" loading={q.isLoading} columns={answers} dataSource={q.data?.answers ?? []} columnFilters={false} scroll={{ x: 890 }} locale={{ emptyText: t('dt.bot.empty') }} pagination={{ defaultPageSize: 20, hideOnSinglePage: true }} />
        <div style={{ marginTop: 16, maxWidth: 640 }}>
          <Input.Search maxLength={1000} enterButton={t('dt.bot.try')} placeholder={t('dt.bot.tryPh')} aria-label={t('dt.bot.tryPh')} loading={ask.isPending} onSearch={(v) => v.trim() && ask.mutate(v.trim())} />
          {ask.data && <Alert type={ask.data.kind === 'NONE' || ask.data.kind === 'AI_FAIL' ? 'warning' : 'success'} style={{ marginTop: 8 }} title={<div style={{ whiteSpace: 'pre-wrap' }}>{ask.data.text}</div>} description={ask.data.error && t('dt.bot.aiErr', { reason: t(`dt.bot.aiErrs.${ask.data.error}`, { defaultValue: ask.data.error }), code: ask.data.error })} />}
        </div>
      </Card>
      <Card title={<Space>{t('dt.bot.waiting')}{waiting.length > 0 && <Tag color="orange">{waiting.length}</Tag>}</Space>}>
        <DataTable<DeptBotQuestion> rowKey="id" size="small" loading={q.isLoading} columns={questions} dataSource={waiting} columnFilters={false} scroll={{ x: 820 }} locale={{ emptyText: t('dt.bot.waitingEmpty') }} pagination={{ defaultPageSize: 20, hideOnSinglePage: true }} />
      </Card>
      {editing && <AnswerModal ctx={ctx} from={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); ask.reset(); toast.success(t('dt.saved')); refresh() }} />}
    </>
  )
}

/** Thêm câu trả lời (từ đầu hoặc từ một câu chưa trả lời được) hay sửa câu đã có. */
function AnswerModal({ ctx, from, onClose, onSaved }: { ctx: DeptContext; from?: DeptBotAnswer | DeptBotQuestion; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const errText = useErrText()
  const [form] = Form.useForm<{ keywords: string[]; answer: string }>()
  const old = from && 'keywords' in from ? from : undefined
  const question = from && 'question' in from ? from : undefined
  const save = useMutation({
    mutationFn: (v: { keywords: string[]; answer: string }) => {
      const b: DeptBotAnswerInput = { keywords: v.keywords, answer: v.answer.trim(), enabled: old?.enabled ?? true, questionId: question?.id ?? null }
      return deptTasks.saveAnswer(ctx.dept, old?.id, b)
    },
    onSuccess: onSaved, onError: (e) => toast.error(errText(e)),
  })
  return (
    <Modal open title={t(old ? 'dt.bot.edit' : 'dt.bot.add')} okText={t('dt.save')} cancelText={t('dt.cancel')} confirmLoading={save.isPending} onCancel={onClose} onOk={() => form.submit()}>
      {question && <Alert type="info" title={`${t('dt.bot.question')}: ${question.question}`} style={{ marginBottom: 16 }} />}
      <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)} initialValues={{ keywords: old?.keywords ?? [], answer: old?.answer }}>
        <Form.Item name="keywords" label={t('dt.bot.keywords')} extra={t('dt.bot.keywordsHint')} normalize={(v: string[]) => [...new Set(v.map((x) => x.trim()).filter(Boolean))]}
          rules={[{ required: true, message: t('dt.err.invalid_keywords') }, { validator: (_, v: string[]) => (v.length <= 20 && v.every((x) => x.length <= 100) ? Promise.resolve() : Promise.reject(new Error(t('dt.err.invalid_keywords')))) }]}>
          <Select mode="tags" open={false} suffixIcon={null} tokenSeparators={[',', ';', '\n']} placeholder={t('dt.bot.keywordsPh')} />
        </Form.Item>
        <Form.Item name="answer" label={t('dt.bot.answer')} extra={t('dt.bot.answerHint')} rules={[{ required: true, whitespace: true, message: t('dt.err.invalid_answer') }]}><Input.TextArea rows={5} maxLength={1500} /></Form.Item>
      </Form>
    </Modal>
  )
}
