import { useState } from 'react'
import { Alert, Button, Card, Form, Input, Select, Space, Switch, Tag, Typography, Upload } from 'antd'
import { DownloadOutlined, EyeOutlined, UploadOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { onbAdmin, onbError, type OnbFormDef, type OnbTemplateMeta, type OnbTemplateUploaded } from '../../api/onboarding'
import { AppModal } from '../../components/AppModal'
import { DataTable } from '../../components/DataTable'
import { useToast } from '../../hooks/useToast'
import { OnbHtmlPreview } from './OnboardingShared'
import { onbErrorText, onbMessage } from './onboardingUtil'

/** Tab Mẫu form (chỉ admin): tải mẫu .docx / .xlsx có thẻ {{...}}, bật / tắt, xem thử với dữ liệu mẫu, danh sách thẻ hợp lệ. */
export function OnboardingTemplatesTab({ formDefs }: { formDefs: OnbFormDef[] }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const list = useQuery({ queryKey: ['onb', 'templates'], queryFn: onbAdmin.templates, retry: false })
  const tags = useQuery({ queryKey: ['onb', 'placeholders'], queryFn: onbAdmin.placeholders, retry: false, staleTime: 300_000 })
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm<{ formCode: string; name: string; appliesTo: string; note: string; file: { originFileObj?: File; file?: File }[] }>()
  const [file, setFile] = useState<File | null>(null)
  const [errLines, setErrLines] = useState<string>('')
  const [uploaded, setUploaded] = useState<OnbTemplateUploaded | null>(null)
  const [prev, setPrev] = useState<OnbTemplateMeta | null>(null)

  const refresh = () => { void qc.invalidateQueries({ queryKey: ['onb', 'templates'] }); void qc.invalidateQueries({ queryKey: ['onb', 'config'] }) }
  const toggle = useMutation({
    mutationFn: (v: { id: number; active: boolean }) => onbAdmin.setActive(v.id, v.active),
    onSuccess: () => { toast.success(t('onb.saved')); refresh() },
    onError: async (e) => toast.error((await onbErrorText(t, e)).text),
  })
  const up = useMutation({
    mutationFn: (v: { formCode: string; name: string; appliesTo: string; note: string }) => onbAdmin.upload({ ...v, file: file! }),
    onSuccess: (r) => { setUploaded(r); setErrLines(''); setOpen(false); form.resetFields(); setFile(null); refresh() },
    onError: async (e) => {
      const { code, detail } = await onbError(e)
      setErrLines(code === 'template_invalid' ? detail : onbMessage(t, code, detail))
    },
  })

  const ext = (code: string) => formDefs.find((f) => f.code === code)?.kind ?? ''
  const chosen: string | undefined = Form.useWatch('formCode', form)

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <Button type="primary" icon={<UploadOutlined />} onClick={() => { setOpen(true); setErrLines('') }}>{t('onb.tpl.upload')}</Button>
      </Space>
      {uploaded && (
        <Alert type={uploaded.report.warnings.length ? 'warning' : 'success'} showIcon closable onClose={() => setUploaded(null)} style={{ marginBottom: 12 }}
          message={t('onb.tpl.uploaded', { v: uploaded.version })}
          description={<div><div>{t('onb.tpl.offHint')}</div>{uploaded.report.warnings.map((w, i) => <div key={i}>{w}</div>)}</div>} />
      )}
      {list.isError && <Alert type="error" showIcon message={t('onb.loadFail')} action={<Button size="small" onClick={() => list.refetch()}>{t('onb.retry')}</Button>} style={{ marginBottom: 12 }} />}
      <DataTable<OnbTemplateMeta> rowKey="id" loading={list.isLoading} dataSource={list.data ?? []} pagination={{ pageSize: 20, showSizeChanger: false }} scroll={{ x: 'max-content' }} locale={{ emptyText: t('onb.none') }}
        columns={[
          { title: t('onb.col.form'), dataIndex: 'formCode', render: (v: string) => t(`onb.form.${v}`, { defaultValue: v }) },
          { title: t('onb.col.version'), dataIndex: 'version', render: (v: number) => `v${v}` },
          { title: t('onb.tpl.name'), dataIndex: 'name' },
          { title: t('onb.tpl.appliesTo'), dataIndex: 'appliesTo', render: (v: string) => <Tag>{t(`onb.applies.${v}`)}</Tag> },
          { title: t('onb.tpl.active'), dataIndex: 'isActive', render: (v: boolean, r: OnbTemplateMeta) => <Switch checked={v} loading={toggle.isPending && toggle.variables?.id === r.id} onChange={(c) => toggle.mutate({ id: r.id, active: c })} /> },
          { title: t('onb.tpl.uploadedAt'), render: (_: unknown, r: OnbTemplateMeta) => `${dayjs(r.uploadedAt).format('DD/MM/YYYY HH:mm')} · ${r.uploadedBy}` },
          { title: 'SHA-256', dataIndex: 'sha256', render: (v: string) => <Typography.Text code copyable={{ text: v }}>{v.slice(0, 10)}…</Typography.Text> },
          { title: '', render: (_: unknown, r: OnbTemplateMeta) => (
            <Space>
              <Button size="small" icon={<EyeOutlined />} onClick={() => setPrev(r)}>{t('onb.tpl.preview')}</Button>
              <Button size="small" icon={<DownloadOutlined />} onClick={() => void onbAdmin.download(r.id).catch(async (e) => toast.error((await onbErrorText(t, e)).text))}>{t('onb.tpl.download')}</Button>
            </Space>
          ) },
        ]} />

      <Card size="small" title={t('onb.tpl.tags')} style={{ marginTop: 18 }}>
        {tags.isLoading ? t('onb.loading') : (
          <Space size={[6, 6]} wrap>{(tags.data?.tags ?? []).map((g) => <Tag key={g} color={g === tags.data?.signatureTag ? 'blue' : undefined}>{`{{${g}}}`}</Tag>)}</Space>
        )}
        <div className="cell-muted" style={{ marginTop: 8 }}>{t('onb.tpl.tagsHint', { tag: '{{ChuKy}}' })}</div>
      </Card>

      <AppModal open={open} onClose={() => setOpen(false)} title={t('onb.tpl.upload')} size="md" okText={t('onb.tpl.uploadBtn')} okLoading={up.isPending} okDisabled={!file || !chosen}
        onOk={() => form.validateFields().then((v) => up.mutate({ formCode: v.formCode, name: v.name.trim(), appliesTo: v.appliesTo, note: (v.note ?? '').trim() })).catch(() => undefined)}>
        <Form form={form} layout="vertical" initialValues={{ appliesTo: 'all' }}>
          <Form.Item name="formCode" label={t('onb.col.form')} rules={[{ required: true }]}>
            <Select options={formDefs.map((f) => ({ value: f.code, label: `${t(`onb.form.${f.code}`, { defaultValue: f.name })} (.${f.kind})` }))} />
          </Form.Item>
          <Form.Item name="name" label={t('onb.tpl.name')} rules={[{ required: true, whitespace: true }]}><Input maxLength={100} /></Form.Item>
          <Form.Item name="appliesTo" label={t('onb.tpl.appliesTo')}>
            <Select options={['all', 'staff', 'worker'].map((v) => ({ value: v, label: t(`onb.applies.${v}`) }))} />
          </Form.Item>
          <Form.Item name="note" label={t('onb.note')}><Input.TextArea rows={2} maxLength={300} /></Form.Item>
          <Form.Item label={t('onb.tpl.file')} required>
            <Upload maxCount={1} accept={chosen ? `.${ext(chosen)}` : '.docx,.xlsx'} beforeUpload={(f) => { setFile(f); return false }} onRemove={() => setFile(null)}>
              <Button icon={<UploadOutlined />}>{t('onb.tpl.pick')}</Button>
            </Upload>
          </Form.Item>
          {errLines && <Alert type="error" showIcon message={t('onb.err.template_invalid')} description={<div style={{ whiteSpace: 'pre-wrap', maxHeight: 220, overflow: 'auto' }}>{errLines}</div>} />}
        </Form>
      </AppModal>

      <OnbHtmlPreview open={!!prev} title={prev ? `${t(`onb.form.${prev.formCode}`, { defaultValue: prev.name })} v${prev.version}` : ''} onClose={() => setPrev(null)} load={() => onbAdmin.preview(prev!.id)} note={t('onb.tpl.sampleNote')} />
    </div>
  )
}
