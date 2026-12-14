import { useState } from 'react'
import { Alert, Button, Input, Modal, Popconfirm, Select, Space, Switch, Table, Tag } from 'antd'
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { ojtOpRules, type OjtOpRule } from '../../api/ojtOpRules'
import { adminError } from '../../api/userAdmin'
import { useToast } from '../../hooks/useToast'

/** Admin: cho OP của một bộ phận (hoặc một vị trí trong bộ phận) lập và viết nhật ký OJT. */
export function OjtOpRulesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const [dept, setDept] = useState<string | undefined>()
  const [part, setPart] = useState<string>('')
  const [pos, setPos] = useState<string>('')
  const [note, setNote] = useState('')
  const q = useQuery({ queryKey: ['ojt-op-rules'], queryFn: ojtOpRules.list, enabled: open, retry: false })
  const err = (e: unknown) => { const { code } = adminError(e); toast.error(t(`ojt.opr.err.${code}`, { defaultValue: t('ojt.opr.err.generic') })) }
  const done = (msgKey: string) => (data: Awaited<ReturnType<typeof ojtOpRules.list>>) => { qc.setQueryData(['ojt-op-rules'], data); toast.success(t(msgKey)) }
  const save = useMutation({ mutationFn: ojtOpRules.save, onSuccess: (d) => { done('ojt.opr.saved')(d); setPart(''); setPos(''); setNote('') }, onError: err })
  const toggle = useMutation({ mutationFn: ojtOpRules.save, onSuccess: done('ojt.opr.saved'), onError: err })
  const remove = useMutation({ mutationFn: (r: OjtOpRule) => ojtOpRules.remove(r.department, r.part, r.position), onSuccess: done('ojt.opr.removed'), onError: err })

  const ready = q.data?.ready !== false
  const options = q.data?.options ?? []
  const parts = dept ? (options.find((o) => o.department === dept)?.parts ?? []) : [...new Set(options.flatMap((o) => o.parts))].sort()
  const positions = q.data?.positions ?? []

  return (
    <Modal open={open} onCancel={onClose} footer={null} width={900} centered destroyOnHidden title={t('ojt.opr.title')}>
      <Alert type="info" showIcon style={{ marginBottom: 12 }} message={t('ojt.opr.intro')} />
      {!ready && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message={t('ojt.opr.notReady')} />}
      <Space wrap style={{ width: '100%', marginBottom: 14 }}>
        <Select style={{ width: 210 }} showSearch allowClear placeholder={t('ojt.opr.pickDept')} value={dept} disabled={!ready}
          onChange={(v) => { setDept(v); setPart('') }} optionFilterProp="label"
          options={options.map((o) => ({ value: o.department, label: `${o.department} (${o.workers})` }))} />
        <Select style={{ width: 210 }} showSearch allowClear placeholder={t('ojt.opr.pickPart')} value={part || undefined} disabled={!ready}
          onChange={(v) => setPart(v ?? '')} optionFilterProp="label" options={parts.map((p) => ({ value: p, label: p }))} />
        <Select style={{ width: 190 }} showSearch allowClear placeholder={t('ojt.opr.pickPos')} value={pos || undefined} disabled={!ready}
          onChange={(v) => setPos(v ?? '')} optionFilterProp="label" options={positions.map((p) => ({ value: p, label: p }))} />
        <Input style={{ width: 160 }} maxLength={200} placeholder={t('ojt.opr.note')} value={note} onChange={(e) => setNote(e.target.value)} disabled={!ready} />
        <Button type="primary" icon={<PlusOutlined />} disabled={!ready} loading={save.isPending}
          onClick={() => ((dept || part || pos) ? save.mutate({ department: dept ?? '', part, position: pos, active: true, note }) : toast.error(t('ojt.opr.need')))}>{t('ojt.opr.add')}</Button>
      </Space>
      <Table<OjtOpRule> size="small" rowKey={(r) => `${r.department}|${r.part}|${r.position}`} loading={q.isLoading} pagination={false} dataSource={q.data?.rules ?? []}
        locale={{ emptyText: t('ojt.opr.empty') }}
        columns={[
          { title: t('ojt.opr.dept'), dataIndex: 'department', render: (v: string) => (v ? <b>{v}</b> : <Tag>{t('ojt.opr.anyDept')}</Tag>) },
          { title: t('ojt.opr.part'), dataIndex: 'part', render: (v: string) => (v ? v : <Tag>{t('ojt.opr.allPart')}</Tag>) },
          { title: t('ojt.opr.position'), dataIndex: 'position', render: (v: string) => (v ? v : <Tag>{t('ojt.opr.anyPos')}</Tag>) },
          { title: t('ojt.opr.note'), dataIndex: 'note', render: (v: string | null, r) => <span title={r.updatedBy ? t('ojt.opr.changedBy', { by: r.updatedBy, at: r.updatedAt ? dayjs(r.updatedAt).format('HH:mm DD/MM/YYYY') : '' }) : undefined}>{v ?? ''}</span> },
          { title: t('ojt.opr.active'), dataIndex: 'active', width: 90, render: (v: boolean, r) => <Switch checked={v} loading={toggle.isPending && toggle.variables?.department === r.department && toggle.variables?.part === r.part && toggle.variables?.position === r.position}
              onChange={(a) => toggle.mutate({ department: r.department, part: r.part, position: r.position, active: a })} /> },
          { title: '', width: 60, render: (_: unknown, r) => <Popconfirm title={t('ojt.opr.del')} onConfirm={() => remove.mutate(r)}><Button type="text" danger icon={<DeleteOutlined />} /></Popconfirm> },
        ]} />
    </Modal>
  )
}
