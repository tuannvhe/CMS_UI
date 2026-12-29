import { useEffect, useRef, useState } from 'react'
import { Alert, AutoComplete, Checkbox, DatePicker, Form, Spin } from 'antd'
import { LoginOutlined, RobotOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import type { FwApi, FwEntry } from '../../api/foreignWorkers'
import { AppModal } from '../../components/AppModal'
import { useToast } from '../../hooks/useToast'
import { useSavedRead } from './AiRead'
import { DATE, day, errorText, FileCard, fmt, GATES, iso } from './fwShared'

interface Values { planDate: Dayjs; planGate: string; planExitDate?: Dayjs | null }

/** Người đã về nước vào lại bằng visa nhiều lần còn hạn. AI đọc visa một lần hay nhiều lần rồi tích sẵn; ảnh nằm ngay bên cạnh để người bấm nhìn lại và đổi được. */
export function ReenterModal({ api, entry, open, onClose, onDone }: { api: FwApi; entry: FwEntry; open: boolean; onClose: () => void; onDone: (id: number) => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [form] = Form.useForm<Values>()
  const [multiple, setMultiple] = useState(false)
  const [busy, setBusy] = useState(false)
  const touched = useRef(false)   // người dùng đã tự tích / bỏ tích: AI đọc xong sau không đè
  const read = useSavedRead(api, entry, 'visa', open)
  const times = read?.fields.entries
  useEffect(() => { if (open) { form.resetFields(); touched.current = false } }, [open, form])
  useEffect(() => { if (open && !touched.current) setMultiple(times === 'multiple') }, [open, times])
  const plan = Form.useWatch('planDate', form)
  const save = async () => {
    const v = await form.validateFields().catch(() => null)
    if (!v) return
    setBusy(true)
    try {
      const id = await api.reenter(entry.id, { planDate: iso(v.planDate)!, planGate: v.planGate, planExitDate: iso(v.planExitDate), multiple })
      toast.success(t('fw.again.done')); onClose(); onDone(id)
    } catch (e) { toast.error(errorText(t, e)) } finally { setBusy(false) }
  }
  return (
    <AppModal open={open} onClose={onClose} icon={<LoginOutlined />} title={t('fw.again.title')} subtitle={`${entry.fullName} · ${entry.passportNo}`} onOk={save} okText={t('fw.again.ok')} cancelText={t('fw.cancel')} okLoading={busy} okDisabled={!multiple}>
      <Form form={form} layout="vertical">
        <div className="fw-grid">
          <Form.Item name="planDate" label={t('fw.planDate')} rules={[{ required: true, message: t('fw.required') }]} extra={t('fw.again.until', { to: fmt(entry.visaTo) })}>
            <DatePicker format={DATE} style={{ width: '100%' }} disabledDate={(d) => d.isAfter(day(entry.visaTo), 'day') || (!!entry.exitDate && d.isBefore(day(entry.exitDate), 'day'))} />
          </Form.Item>
          <Form.Item name="planGate" label={t('fw.planGate')} rules={[{ required: true, whitespace: true, message: t('fw.required') }]}><AutoComplete options={GATES} maxLength={100} /></Form.Item>
          <Form.Item name="planExitDate" label={t('fw.planExit')}><DatePicker format={DATE} style={{ width: '100%' }} disabledDate={(d) => d.isBefore(plan ?? dayjs(), 'day')} /></Form.Item>
        </div>
      </Form>
      <div className="fw-row">
        <FileCard api={api} entry={entry} kind="visa" />
        <div className="fw-desc">
          {times === 'single' ? <Alert type="error" showIcon title={t('fw.again.single')} />
            : read && read.state !== 'off' && (
              <p className="fw-ai" role="status">{read.state === 'reading' ? <Spin size="small" /> : <RobotOutlined />}<span>{t(read.state === 'reading' ? 'fw.again.reading' : times ? 'fw.again.sure' : 'fw.again.unknown')}</span></p>
            )}
          <Checkbox checked={multiple} onChange={(x) => { touched.current = true; setMultiple(x.target.checked) }} style={{ marginTop: 12 }}>{t('fw.again.multiple')}</Checkbox>
          <p className="cell-muted" style={{ marginTop: 8 }}>{t('fw.again.look')}</p>
        </div>
      </div>
    </AppModal>
  )
}
