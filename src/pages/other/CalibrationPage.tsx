import { useMemo, useState } from 'react'
import { Alert, Avatar, Button, DatePicker, Form, Input, Popconfirm, Select, Switch, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { DeleteOutlined, EditOutlined, ExperimentOutlined, MailOutlined, PlusOutlined, SendOutlined, UploadOutlined, SafetyCertificateOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { calibration, type CalibCommitResult, type CalibDevice, type CalibImportRow, type CalibInput, type CalibLevel, type CalibPreview, type CalibRecipient } from '../../api/calibration'
import { apiError } from '../../api/healthLeave'
import { AppModal } from '../../components/AppModal'
import { DataTable, MiniTable } from '../../components/DataTable'
import { ImportWizard, IssueList } from '../../components/ImportWizard'
import { PageBanner } from '../../components/PageBanner'
import { SearchBox } from '../../components/SearchBox'
import { StatTiles } from '../../components/StatTiles'
import { useToast } from '../../hooks/useToast'
import { foldText } from '../../utils/search'

const LEVEL_COLOR: Record<CalibLevel, string> = { expired: '#D92D20', urgent: '#F79009', warn: '#EAB308', ok: '#2E9E4F', none: '#98A2B3', off: '#98A2B3' }
const fmt = (v?: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '')
interface FormValues extends Omit<CalibInput, 'calibDate' | 'expireDate' | 'nextPlan'> { calibDate?: Dayjs | null; expireDate?: Dayjs | null; nextPlan?: Dayjs | null }

/**
 * Quản lý thiết bị hiệu chuẩn (Measurement control list): nhập từ Excel hoặc thêm / sửa tay, chọn nhiều dòng để xóa hoặc ghi nhận hiệu chuẩn mới,
 * dòng tự đổi màu theo số ngày còn lại tới hạn (tính theo ngày hôm nay), mail cảnh báo tự gửi tới danh sách "Người nhận mail".
 */
export default function CalibrationPage() {
  const { t } = useTranslation()
  const message = useToast()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [level, setLevel] = useState<CalibLevel>()
  const [factory, setFactory] = useState<string>()
  const [dept, setDept] = useState<string>()
  const [picked, setPicked] = useState<number[]>([])
  const [editing, setEditing] = useState<CalibDevice | 'new' | null>(null)
  const [calibrating, setCalibrating] = useState(false)
  const [importing, setImporting] = useState(false)
  const [mailing, setMailing] = useState(false)
  const [form] = Form.useForm<FormValues>()
  const [calForm] = Form.useForm<{ calibDate: Dayjs; certNo?: string; certBody?: string; calibType?: string }>()

  const list = useQuery({ queryKey: ['calibration'], queryFn: calibration.list })
  const all = useMemo(() => list.data?.rows ?? [], [list.data])
  const refresh = () => qc.invalidateQueries({ queryKey: ['calibration'] })
  const errText = (e: unknown) => {
    const { code, detail } = apiError(e)
    return t(`cb.err.${code}`, { defaultValue: t(`cb.err.${detail}`, { defaultValue: t('cb.err.generic') }) })
  }
  const count = (l: CalibLevel) => all.filter((d) => d.level === l).length
  const opts = (f: (d: CalibDevice) => string | null) => [...new Set(all.map(f).map((x) => x?.trim()).filter(Boolean) as string[])].sort().map((v) => ({ value: v, label: v }))
  const rows = useMemo(() => {
    const q = foldText(search.trim())
    return all.filter((d) => (!level || d.level === level) && (!factory || d.factory?.trim() === factory) && (!dept || d.dept?.trim() === dept)
      && (!q || foldText([d.assetNo, d.nameEn, d.nameVn, d.model, d.serialNo, d.location, d.pic, d.certNo].join(' ')).includes(q)))
  }, [all, search, level, factory, dept])

  const save = useMutation({
    mutationFn: (v: FormValues) => {
      const b: CalibInput = { ...v, assetNo: v.assetNo.trim(), calibDate: v.calibDate?.format('YYYY-MM-DD') ?? null, expireDate: v.expireDate?.format('YYYY-MM-DD') ?? null, nextPlan: v.nextPlan?.format('YYYY-MM-DD') ?? null }
      return editing && editing !== 'new' ? calibration.update(editing.id, b) : calibration.create(b)
    },
    onSuccess: () => { message.success(t('cb.saved')); setEditing(null); refresh() },
    onError: (e) => message.error(errText(e)),
  })
  const remove = useMutation({
    mutationFn: (ids: number[]) => calibration.remove(ids),
    onSuccess: (r) => { message.success(t('cb.deleted', { n: r.deleted })); setPicked([]); refresh() },
    onError: (e) => message.error(errText(e)),
  })
  const calibrate = useMutation({
    mutationFn: (v: { calibDate: Dayjs; certNo?: string; certBody?: string; calibType?: string }) =>
      calibration.calibrate({ ids: picked, calibDate: v.calibDate.format('YYYY-MM-DD'), certNo: v.certNo?.trim() || undefined, certBody: v.certBody?.trim() || undefined, calibType: v.calibType?.trim() || undefined }),
    onSuccess: (r) => { message.success(t('cb.calibrated', { n: r.updated })); setCalibrating(false); setPicked([]); refresh() },
    onError: (e) => message.error(errText(e)),
  })

  const openEdit = (d: CalibDevice | 'new') => {
    setEditing(d)
    form.resetFields()
    if (d === 'new') form.setFieldsValue({ status: 'Running', factory: factory })
    else form.setFieldsValue({ ...d, calibDate: d.calibDate ? dayjs(d.calibDate) : null, expireDate: d.expireDate ? dayjs(d.expireDate) : null, nextPlan: d.nextPlan ? dayjs(d.nextPlan) : null })
  }
  // Chọn / đổi ngày hiệu chuẩn → tự gợi ý ngày hết hạn = +chu kỳ (sửa lại được)
  const onCalibChange = (d: Dayjs | null) => { if (d) { const e = d.add(list.data?.cycleDays ?? 365, 'day'); form.setFieldsValue({ expireDate: e, nextPlan: e.subtract(1, 'day') }) } }

  const columns: ColumnsType<CalibDevice> = [
    { title: t('cb.assetNo'), dataIndex: 'assetNo', width: 150, fixed: 'left', render: (v: string) => <b>{v}</b>, sorter: (a, b) => a.assetNo.localeCompare(b.assetNo) },
    { title: t('cb.name'), key: 'name', width: 240, render: (_: unknown, d) => <div><div>{d.nameEn}</div><div className="cell-muted">{d.nameVn}</div></div> },
    { title: t('cb.expireDate'), dataIndex: 'expireDate', width: 110, render: (v: string | null) => <b>{fmt(v)}</b>, sorter: (a, b) => (a.expireDate ?? '9999').localeCompare(b.expireDate ?? '9999'), defaultSortOrder: 'ascend' },
    {
      title: t('cb.remain'), dataIndex: 'remainDays', width: 130, sorter: (a, b) => (a.remainDays ?? 99999) - (b.remainDays ?? 99999),
      render: (v: number | null, d) => (d.level === 'off' ? <Tag>{t(`cb.status.${d.status}`, { defaultValue: d.status })}</Tag> : v == null ? <span className="cell-muted">—</span>
        : <Tag color={LEVEL_COLOR[d.level]} variant="solid">{v < 0 ? t('cb.overdue', { n: -v }) : t('cb.daysLeft', { n: v })}</Tag>),
    },
    { title: t('cb.model'), dataIndex: 'model', width: 130 },
    { title: t('cb.serial'), dataIndex: 'serialNo', width: 140 },
    { title: t('cb.location'), dataIndex: 'location', width: 150 },
    { title: t('cb.dept'), dataIndex: 'dept', width: 110 },
    { title: t('cb.factory'), dataIndex: 'factory', width: 110 },
    { title: t('cb.pic'), dataIndex: 'pic', width: 110 },
    { title: t('cb.calibDate'), dataIndex: 'calibDate', width: 110, render: fmt, sorter: (a, b) => (a.calibDate ?? '').localeCompare(b.calibDate ?? '') },
    { title: t('cb.status.label'), dataIndex: 'status', width: 100, render: (v: string) => t(`cb.status.${v}`, { defaultValue: v }) },
    { title: t('cb.calibType'), dataIndex: 'calibType', width: 120 },
    { title: t('cb.certNo'), dataIndex: 'certNo', width: 140 },
    { title: t('cb.certBody'), dataIndex: 'certBody', width: 130 },
    { title: t('cb.remark'), dataIndex: 'remark', width: 160, ellipsis: true },
    { title: '', key: 'act', width: 70, fixed: 'right', render: (_: unknown, d) => <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(d)} /> },
  ]

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<ExperimentOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.calibration')} subtitle={t('nav.calibrationDesc')} />
      <StatTiles items={[
        { label: t('cb.tileTotal'), value: all.length, color: '#2563eb' },
        { label: t('cb.level.expired'), value: count('expired'), color: LEVEL_COLOR.expired },
        { label: t('cb.level.urgent', { n: list.data?.urgentDays ?? 7 }), value: count('urgent'), color: LEVEL_COLOR.urgent },
        { label: t('cb.level.warn', { n: list.data?.warnDays ?? 30 }), value: count('warn'), color: LEVEL_COLOR.warn },
        { label: t('cb.level.ok'), value: count('ok'), color: LEVEL_COLOR.ok },
      ]} />
      {list.isError && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={errText(list.error)} />}
      <DataTable<CalibDevice>
        rowKey="id" loading={list.isLoading} columns={columns} dataSource={rows} size="small" scroll={{ x: 2300 }} pagination={{ pageSize: 50, showSizeChanger: true, pageSizeOptions: [20, 50, 100, 200] }}
        rowClassName={(d) => `calib-row calib-${d.level}`}
        rowSelection={{ selectedRowKeys: picked, onChange: (k) => setPicked(k as number[]), preserveSelectedRowKeys: true }}
        toolbar={(
          <div className="dt-row">
            <SearchBox allowClear style={{ width: 240 }} placeholder={t('cb.search')} onSearch={setSearch} />
            <Select allowClear style={{ width: 170 }} placeholder={t('cb.allLevels')} value={level} onChange={setLevel}
              options={(['expired', 'urgent', 'warn', 'ok', 'none', 'off'] as CalibLevel[]).map((l) => ({ value: l, label: t(`cb.level.${l}`, { n: l === 'urgent' ? list.data?.urgentDays : list.data?.warnDays }) }))} />
            <Select allowClear style={{ width: 140 }} placeholder={t('cb.factory')} value={factory} onChange={setFactory} options={opts((d) => d.factory)} />
            <Select allowClear showSearch style={{ width: 150 }} placeholder={t('cb.dept')} value={dept} onChange={setDept} options={opts((d) => d.dept)} />
            <Button type="primary" icon={<PlusOutlined />} onClick={() => openEdit('new')}>{t('cb.add')}</Button>
            <Button icon={<UploadOutlined />} onClick={() => setImporting(true)}>{t('cb.import')}</Button>
            <Button icon={<SafetyCertificateOutlined />} disabled={picked.length === 0} onClick={() => { calForm.resetFields(); calForm.setFieldsValue({ calibDate: dayjs() }); setCalibrating(true) }}>{t('cb.calibrateN', { n: picked.length })}</Button>
            <Popconfirm title={t('cb.deleteAsk', { n: picked.length })} okText={t('req.delete')} cancelText={t('req.cancel')} disabled={picked.length === 0} onConfirm={() => remove.mutate(picked)}>
              <Button danger icon={<DeleteOutlined />} disabled={picked.length === 0} loading={remove.isPending}>{t('cb.deleteN', { n: picked.length })}</Button>
            </Popconfirm>
            <Button icon={<MailOutlined />} onClick={() => setMailing(true)}>{t('cb.recipients')}</Button>
            <Typography.Text type="secondary">{rows.length}/{all.length}</Typography.Text>
          </div>
        )}
      />

      <AppModal open={editing !== null} onClose={() => setEditing(null)} size="lg" icon={<ExperimentOutlined />} title={editing === 'new' ? t('cb.add') : t('cb.edit')}
        onOk={() => form.validateFields().then((v) => save.mutate(v))} okText={t('cb.save')} okLoading={save.isPending}>
        <Form form={form} layout="vertical" className="calib-form">
          <div className="calib-grid">
            <Form.Item name="assetNo" label={t('cb.assetNo')} rules={[{ required: true, whitespace: true, max: 100 }]}><Input maxLength={100} /></Form.Item>
            <Form.Item name="serialNo" label={t('cb.serial')}><Input maxLength={200} /></Form.Item>
            <Form.Item name="nameEn" label={t('cb.nameEn')}><Input maxLength={300} /></Form.Item>
            <Form.Item name="nameVn" label={t('cb.nameVn')}><Input maxLength={300} /></Form.Item>
            <Form.Item name="model" label={t('cb.model')}><Input maxLength={200} /></Form.Item>
            <Form.Item name="maker" label={t('cb.maker')}><Input maxLength={200} /></Form.Item>
            <Form.Item name="spec" label={t('cb.spec')}><Input maxLength={1000} /></Form.Item>
            <Form.Item name="status" label={t('cb.status.label')}>
              <Select options={['Running', 'Keep', 'Scrap'].map((s) => ({ value: s, label: t(`cb.status.${s}`) }))} />
            </Form.Item>
            <Form.Item name="location" label={t('cb.location')}><Input maxLength={200} /></Form.Item>
            <Form.Item name="dept" label={t('cb.dept')}><Input maxLength={100} /></Form.Item>
            <Form.Item name="factory" label={t('cb.factory')}><Input maxLength={100} /></Form.Item>
            <Form.Item name="pic" label={t('cb.pic')}><Input maxLength={100} /></Form.Item>
            <Form.Item name="calibDate" label={t('cb.calibDate')}><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} onChange={onCalibChange} /></Form.Item>
            <Form.Item name="expireDate" label={t('cb.expireDate')} extra={t('cb.expireHint', { n: list.data?.cycleDays ?? 365 })}><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="calibType" label={t('cb.calibType')}><Input maxLength={50} /></Form.Item>
            <Form.Item name="nextPlan" label={t('cb.nextPlan')}><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="certNo" label={t('cb.certNo')}><Input maxLength={100} /></Form.Item>
            <Form.Item name="certBody" label={t('cb.certBody')}><Input maxLength={200} /></Form.Item>
          </div>
          <Form.Item name="remark" label={t('cb.remark')}><Input.TextArea rows={2} maxLength={500} /></Form.Item>
        </Form>
      </AppModal>

      <AppModal open={calibrating} onClose={() => setCalibrating(false)} size="sm" icon={<SafetyCertificateOutlined />} title={t('cb.calibrateTitle', { n: picked.length })}
        onOk={() => calForm.validateFields().then((v) => calibrate.mutate(v))} okText={t('cb.calibrateOk')} okLoading={calibrate.isPending}>
        <Alert type="info" showIcon style={{ marginBottom: 12 }} title={t('cb.calibrateNote', { n: list.data?.cycleDays ?? 365 })} />
        <Form form={calForm} layout="vertical">
          <Form.Item name="calibDate" label={t('cb.calibDate')} rules={[{ required: true }]}><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="calibType" label={t('cb.calibType')}><Input maxLength={50} /></Form.Item>
          <Form.Item name="certNo" label={t('cb.certNo')} extra={t('cb.keepBlank')}><Input maxLength={100} /></Form.Item>
          <Form.Item name="certBody" label={t('cb.certBody')}><Input maxLength={200} /></Form.Item>
        </Form>
      </AppModal>

      <AppModal open={importing} onClose={() => setImporting(false)} size="xl" icon={<UploadOutlined />} title={t('cb.import')}>
        <ImportCalibration onDone={refresh} />
      </AppModal>

      <RecipientsModal open={mailing} onClose={() => setMailing(false)} factories={opts((d) => d.factory).map((o) => o.value)} warnDays={list.data?.warnDays ?? 30} />
    </div>
  )
}

function ImportCalibration({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation()
  const cols: ColumnsType<CalibImportRow> = [
    { title: t('cb.row'), dataIndex: 'excelRow', width: 60 },
    { title: t('cb.assetNo'), width: 140, render: (_: unknown, r) => r.input.assetNo },
    { title: t('cb.nameEn'), width: 200, render: (_: unknown, r) => r.input.nameEn },
    { title: t('cb.serial'), width: 130, render: (_: unknown, r) => r.input.serialNo },
    { title: t('cb.dept'), width: 100, render: (_: unknown, r) => r.input.dept },
    { title: t('cb.pic'), width: 100, render: (_: unknown, r) => r.input.pic },
    { title: t('cb.calibDate'), width: 100, render: (_: unknown, r) => fmt(r.input.calibDate) },
    { title: t('cb.expireDate'), width: 100, render: (_: unknown, r) => fmt(r.input.expireDate) },
  ]
  return (
    <ImportWizard<CalibPreview, CalibCommitResult>
      noteTitle={t('cb.noteTitle')} note={t('cb.note')} dropText={t('cb.drop')}
      preview={calibration.preview} commit={calibration.commit} template={calibration.template}
      confirmLabel={(p) => t('cb.confirm', { n: p.totalRows })} doneTitle={t('cb.doneTitle')} doneText={(r) => t('cb.doneText', { created: r.created, updated: r.updated })}
      onDone={onDone}
      renderPreview={(p) => (
        <>
          <StatTiles items={[
            { label: t('cb.rows'), value: p.totalRows },
            { label: t('cb.willCreate'), value: p.willCreate, color: '#2E9E4F' },
            { label: t('cb.willUpdate'), value: p.willUpdate, color: '#D48806' },
            { label: t('cb.errorsN'), value: p.errors.length, color: p.errors.length ? '#D92D20' : '#98A2B3' },
          ]} />
          {p.totalRows === 0 && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={t('cb.empty')} />}
          <IssueList title={t('cb.errors')} type="error" items={p.errors} issueKey="cb.issue" />
          <IssueList title={t('cb.warnings')} type="warning" items={p.warnings} issueKey="cb.issue" />
          {p.totalRows > 0 && (
            <MiniTable<CalibImportRow> rowKey="excelRow" size="small" pagination={false} columns={cols} dataSource={p.sample} scroll={{ x: 900, y: 320 }} style={{ marginTop: 8 }} />
          )}
        </>
      )} />
  )
}

/** Modal "Người nhận mail": dán nhiều email cùng lúc, bật / tắt từng người, chọn nhiều để xóa, gửi thử / gửi ngay. */
function RecipientsModal({ open, onClose, factories, warnDays }: { open: boolean; onClose: () => void; factories: string[]; warnDays: number }) {
  const { t } = useTranslation()
  const message = useToast()
  const qc = useQueryClient()
  const [emails, setEmails] = useState('')
  const [name, setName] = useState('')
  const [fac, setFac] = useState<string>()
  const [picked, setPicked] = useState<number[]>([])
  const q = useQuery({ queryKey: ['calibration', 'recipients'], queryFn: calibration.recipients, enabled: open })
  const refresh = () => qc.invalidateQueries({ queryKey: ['calibration', 'recipients'] })
  const errText = (e: unknown) => { const { code } = apiError(e); return t(`cb.err.${code}`, { defaultValue: t('cb.err.generic') }) }

  const add = useMutation({
    mutationFn: () => calibration.addRecipients({ emails, fullName: name.trim() || undefined, factory: fac }),
    onSuccess: (r) => {
      if (r.added) message.success(t('cb.rcAdded', { n: r.added }))
      if (r.duplicate) message.warning(t('cb.rcDup', { n: r.duplicate }))
      if (r.invalid.length) message.error(t('cb.rcInvalid', { list: r.invalid.join(', ') }))
      if (r.invalid.length === 0) { setEmails(''); setName('') } else setEmails(r.invalid.join('\n'))
      refresh()
    },
    onError: (e) => message.error(errText(e)),
  })
  const toggle = useMutation({ mutationFn: (v: { id: number; active: boolean }) => calibration.setRecipientActive(v.id, v.active), onSuccess: refresh, onError: (e) => message.error(errText(e)) })
  const del = useMutation({
    mutationFn: () => calibration.removeRecipients(picked),
    onSuccess: (r) => { message.success(t('cb.rcDeleted', { n: r.deleted })); setPicked([]); refresh() },
    onError: (e) => message.error(errText(e)),
  })
  const send = useMutation({
    mutationFn: (to?: string) => calibration.send(to),
    onSuccess: (r) => (r.devices === 0 ? message.info(t('cb.sendNone', { n: warnDays })) : message.success(t('cb.sendOk', { sent: r.sent, devices: r.devices })) ),
    onError: (e) => message.error(errText(e)),
  })

  const cols: ColumnsType<CalibRecipient> = [
    { title: 'Email', dataIndex: 'email' },
    { title: t('cb.rcName'), dataIndex: 'fullName', width: 150 },
    { title: t('cb.factory'), dataIndex: 'factory', width: 120, render: (v: string | null) => v || <span className="cell-muted">{t('cb.rcAllFactories')}</span> },
    { title: t('cb.rcActive'), dataIndex: 'active', width: 90, render: (v: boolean, r) => <Switch size="small" checked={v} onChange={(c) => toggle.mutate({ id: r.id, active: c })} /> },
    { title: '', width: 125, render: (_: unknown, r) => <Button size="small" icon={<SendOutlined />} loading={send.isPending && send.variables === r.email} onClick={() => send.mutate(r.email)}>{t('cb.rcTest')}</Button> },
  ]
  return (
    <AppModal open={open} onClose={onClose} size="lg" icon={<MailOutlined />} title={t('cb.recipients')} subtitle={t('cb.rcSub', { n: warnDays })}
      footer={(
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, width: '100%' }}>
          <Popconfirm title={t('cb.sendAsk')} okText={t('cb.sendNow')} cancelText={t('req.cancel')} onConfirm={() => send.mutate(undefined)}>
            <Button icon={<SendOutlined />} loading={send.isPending && send.variables === undefined}>{t('cb.sendNow')}</Button>
          </Popconfirm>
          <Button onClick={onClose}>{t('cb.close')}</Button>
        </div>
      )}>
      <Alert type="info" showIcon style={{ marginBottom: 12 }} title={t('cb.rcNote', { n: warnDays })} />
      <div className="calib-rc-add">
        <Input.TextArea rows={2} value={emails} onChange={(e) => setEmails(e.target.value)} placeholder={t('cb.rcPh')} />
        <Input style={{ width: 160 }} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('cb.rcName')} maxLength={100} />
        <Select allowClear style={{ width: 150 }} value={fac} onChange={setFac} placeholder={t('cb.rcAllFactories')} options={factories.map((f) => ({ value: f, label: f }))} />
        <Button type="primary" icon={<PlusOutlined />} disabled={!emails.trim()} loading={add.isPending} onClick={() => add.mutate()}>{t('cb.rcAdd')}</Button>
      </div>
      <div style={{ margin: '12px 0 8px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <Popconfirm title={t('cb.rcDeleteAsk', { n: picked.length })} okText={t('req.delete')} cancelText={t('req.cancel')} disabled={picked.length === 0} onConfirm={() => del.mutate()}>
          <Button danger icon={<DeleteOutlined />} disabled={picked.length === 0} loading={del.isPending}>{t('cb.deleteN', { n: picked.length })}</Button>
        </Popconfirm>
        <Typography.Text type="secondary">{t('cb.rcCount', { n: q.data?.length ?? 0, a: (q.data ?? []).filter((r) => r.active).length })}</Typography.Text>
      </div>
      <MiniTable<CalibRecipient> rowKey="id" size="small" loading={q.isLoading} columns={cols} dataSource={q.data ?? []} pagination={false} scroll={{ y: 320 }}
        rowSelection={{ selectedRowKeys: picked, onChange: (k) => setPicked(k as number[]) }} locale={{ emptyText: t('cb.rcEmpty') }} />
    </AppModal>
  )
}
