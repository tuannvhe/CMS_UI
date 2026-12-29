import { useEffect, useState } from 'react'
import { AutoComplete, DatePicker, Form, Input, TimePicker } from 'antd'
import { RocketOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import type { FwApi, FwEntry } from '../../api/foreignWorkers'
import { AppModal } from '../../components/AppModal'
import { useToast } from '../../hooks/useToast'
import { AiFill, usePickedRead } from './AiRead'
import { DATE, day, DropBox, errorText, fmt, GATES, iso } from './fwShared'

interface Values { flightDate: Dayjs; flightTime?: Dayjs | null; flightNo?: string; flightGate?: string }
const clock = (v: string) => { const d = dayjs(`2000-01-01T${v}`); return d.isValid() ? d : null }
/** Giá trị chung của cả đoàn, khác nhau thì để trống cho người khai chọn. */
const common = (people: FwEntry[], f: (e: FwEntry) => string | null) => { const s = new Set(people.map(f)); return s.size === 1 ? [...s][0] : null }

/** Cả đoàn đi chung một chuyến: nhập một lần, kèm một ảnh vé dùng chung cho mọi người. */
export function GroupFlightModal({ api, people, open, onClose, onDone }: { api: FwApi; people: FwEntry[]; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [form] = Form.useForm<Values>()
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const read = usePickedRead(api, 'ticket', open ? file : null)
  Form.useWatch([], form)   // vẽ lại khi ô được điền để dòng AI so đúng giá trị đang có
  useEffect(() => {
    if (!open) return
    form.resetFields()
    form.setFieldsValue({ flightDate: day(common(people, (e) => e.flightDate ?? e.planDate)) ?? undefined, flightGate: common(people, (e) => e.flightGate ?? e.planGate) ?? undefined })
  }, [open])   // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { setFile(null); onClose() }
  const save = async () => {
    const v = await form.validateFields().catch(() => null)
    if (!v) return
    setBusy(true)
    try {
      await api.flights(people.map((p) => p.id), { flightDate: iso(v.flightDate)!, flightTime: v.flightTime?.format('HH:mm') ?? null, flightNo: v.flightNo, flightGate: v.flightGate }, file)
      toast.success(t('fw.saved')); close(); onDone()
    } catch (e) { toast.error(errorText(t, e)) } finally { setBusy(false) }
  }
  return (
    <AppModal open={open} onClose={close} icon={<RocketOutlined />} title={t('fw.group.title', { n: people.length })} onOk={save} okText={t('fw.saveFlight')} cancelText={t('fw.cancel')} okLoading={busy}>
      <p className="cell-muted">{t('fw.group.hint')}</p>
      <DropBox onPick={([f]) => setFile(f)} label={file ? <b>{file.name}</b> : <><b>{t('fw.group.ticket')}</b><br />{t('fw.drop')}</>} />
      <AiFill read={read} fields={[
        { from: 'date', label: t('fw.flightDate'), get: () => iso(form.getFieldValue('flightDate')), set: (v) => form.setFieldValue('flightDate', day(v)), show: fmt, auto: true, soft: () => !form.isFieldTouched('flightDate') },
        { from: 'time', label: t('fw.flightTime'), get: () => form.getFieldValue('flightTime')?.format('HH:mm'), set: (v) => form.setFieldValue('flightTime', clock(v)), auto: true },
        { from: 'flightNo', label: t('fw.flightNo'), get: () => form.getFieldValue('flightNo'), set: (v) => form.setFieldValue('flightNo', v), auto: true },
        { from: 'gate', label: t('fw.gate'), get: () => form.getFieldValue('flightGate'), set: (v) => form.setFieldValue('flightGate', v), auto: true },
      ]} />
      <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
        <div className="fw-grid">
          <Form.Item name="flightDate" label={t('fw.flightDate')} rules={[{ required: true, message: t('fw.required') }]}><DatePicker format={DATE} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="flightTime" label={t('fw.flightTime')}><TimePicker format="HH:mm" needConfirm={false} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="flightNo" label={t('fw.flightNo')}><Input maxLength={50} style={{ textTransform: 'uppercase' }} /></Form.Item>
          <Form.Item name="flightGate" label={t('fw.gate')}><AutoComplete options={GATES} maxLength={100} /></Form.Item>
        </div>
      </Form>
      <ul className="fw-names">{people.map((p) => <li key={p.id}>{p.fullName} <span className="cell-muted">{[p.passportNo, p.flightDate && `${t('fw.group.had')} ${fmt(p.flightDate)} ${p.flightNo ?? ''}`].filter(Boolean).join(' · ')}</span></li>)}</ul>
    </AppModal>
  )
}
