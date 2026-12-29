import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Alert, App as AntApp, AutoComplete, Button, DatePicker, Descriptions, Form, Input, Popconfirm, Spin, Tag, Timeline, TimePicker } from 'antd'
import { CheckCircleFilled, CheckOutlined, DeleteOutlined, EditOutlined, HistoryOutlined, LoginOutlined, RollbackOutlined } from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { fwHr, type FwApi, type FwArrivalInput, type FwEntry, type FwFileKind } from '../../api/foreignWorkers'
import { apiError } from '../../api/healthLeave'
import { AppModal } from '../../components/AppModal'
import { useToast } from '../../hooks/useToast'
import { EditPersonModal, type PersonHint } from './AddPeopleModal'
import { aiDiffs, AiFill, usePickedRead, useSavedRead, type AiField } from './AiRead'
import { ReenterModal } from './ReenterModal'
import { canReenter, DATE, day, DropBox, DueText, errorText, FileCard, fmt, GATES, isComing, isInside, iso, NextLine, nextOf, PickFile, TripTag, type FwStep } from './fwShared'

type Panel = FwStep | 'log'
/** run(…, next = true): xong thì tự chuyển sang bước tiếp theo. */
interface Ctx { api: FwApi; e: FwEntry; isHr: boolean; run: (f: () => Promise<unknown>, done?: string, next?: boolean) => Promise<boolean>; busy: boolean; residenceDays: number; extendMonths: number; onGo: (id: number) => void; onDelete: () => void }
interface Props { api: FwApi; id: number | null; isHr: boolean; residenceDays: number; extendMonths: number; /** Mở từ tab Tạm trú: vào thẳng bước đó thay vì bước đang cần làm. */ startAt?: FwStep; onClose: () => void; /** Chuyển sang hồ sơ khác (lượt nhập cảnh lại vừa tạo). */ onGo: (id: number) => void }

const stepsOf = (e: FwEntry): { key: FwStep; done: boolean }[] => [
  { key: 'info', done: true },
  ...(e.visaKind === 'DN1' ? [{ key: 'letter' as const, done: e.files.some((f) => f.kind === 'letter') }] : []),
  { key: 'flight', done: !!e.flightDate || !!e.entryDate }, { key: 'arrival', done: !!e.confirmedAt && e.stage !== 'review' }, { key: 'residence', done: !!e.resConfirmedAt && !e.alerts.includes('res_over') }, { key: 'leave', done: e.stage === 'out' },
]

/** Hồ sơ một người, mỗi lần chỉ hiện một bước và tự mở đúng bước đang cần làm. Nhà thầu và nhân sự dùng chung; máy chủ kiểm lại quyền của từng nút. */
export function EntryModal({ api, id, isHr, residenceDays, extendMonths, startAt, onClose, onGo }: Props) {
  const { t } = useTranslation()
  const toast = useToast()
  const { modal } = AntApp.useApp()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [picked, setPicked] = useState<{ id: number; panel: Panel } | null>(null)   // null = theo bước đang cần làm
  const role = isHr ? 'hr' : 'contractor'
  const q = useQuery({ queryKey: ['fw', role, 'entry', id], queryFn: () => api.get(id!), enabled: id !== null, staleTime: 0 })
  const e = q.data?.entry
  const run: Ctx['run'] = async (f, done = 'fw.saved', next = false) => {
    setBusy(true)
    try { await f(); toast.success(t(done)); await qc.invalidateQueries({ queryKey: ['fw', role] }); if (next) setPicked(null); return true } catch (x) { toast.error(errorText(t, x)); void qc.invalidateQueries({ queryKey: ['fw', role] }); return false } finally { setBusy(false) }
  }
  const close = () => { setPicked(null); onClose() }
  const onDelete = () => e && void modal.confirm({
    title: t('fw.del.title', { name: e.fullName }), content: t(isHr ? 'fw.del.textHr' : 'fw.del.text'), okText: t('fw.del.ok'), cancelText: t('fw.close'), okButtonProps: { danger: true }, autoFocusButton: 'cancel',
    onOk: async () => {
      try { await api.remove(e.id); toast.success(t('fw.del.done')); close(); qc.removeQueries({ queryKey: ['fw', role, 'entry', e.id] }) } catch (x) { toast.error(errorText(t, x)) }
      void qc.invalidateQueries({ queryKey: ['fw', role] })
    },
  })
  const ctx = e && { api, e, isHr, run, busy, residenceDays, extendMonths, onGo, onDelete }
  const next = e && nextOf(e, isHr)
  const panel: Panel = picked && picked.id === id ? picked.panel : startAt ?? next?.step ?? 'info'
  const open = (p: Panel) => setPicked({ id: id!, panel: p })
  const rail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Sang bước khác: về đầu hồ sơ và kéo thanh bước tới bước đang mở (điện thoại không hiện đủ các bước)
    const now = rail.current?.querySelector<HTMLElement>('[aria-current]')
    if (now) rail.current!.scrollLeft = now.offsetLeft - rail.current!.offsetLeft - (rail.current!.clientWidth - now.offsetWidth) / 2
    rail.current?.closest('.am-body')?.scrollTo({ top: 0 })
  }, [panel, id, ctx === undefined])   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AppModal open={id !== null} onClose={close} size="xl" title={e ? <>{e.fullName}<TripTag entry={e} /></> : '…'} subtitle={e && [e.passportNo, isHr ? e.contractorName : null, t(`fw.kind.${e.visaKind}`)].filter(Boolean).join(' · ')}>
      {q.isError ? <Alert type="error" showIcon title={errorText(t, q.error)} /> : !ctx || !next ? <Spin /> : (
        <div key={ctx.e.id}>
          <div className="fw-head">
            <button type="button" className={`fw-banner ${next.tone}`} onClick={() => open(next.step)}><NextLine entry={ctx.e} isHr={isHr} /></button>
            {ctx.e.dueDate && <span>{t('fw.due')}: <DueText entry={ctx.e} /></span>}
          </div>
          <nav className="fw-steps" aria-label={t('fw.steps')} ref={rail}>
            {stepsOf(ctx.e).map((s, i) => (
              <button type="button" key={s.key} aria-current={panel === s.key ? 'step' : undefined} className={s.done ? 'done' : next.step === s.key && next.tone !== 'ok' ? 'now' : ''} onClick={() => open(s.key)}>
                <span className="fw-no">{s.done ? <CheckOutlined /> : i + 1}</span>{t(`fw.step.${s.key}`)}
              </button>
            ))}
            <button type="button" className="log" aria-current={panel === 'log' ? 'step' : undefined} onClick={() => open('log')}><HistoryOutlined />{t('fw.step.log')}</button>
          </nav>
          {ctx.e.returnNote && <Alert type="warning" showIcon title={t('fw.returned', { note: ctx.e.returnNote })} style={{ marginBottom: 14 }} />}
          <div className="fw-panel">
            {panel === 'info' ? <Info {...ctx} /> : panel === 'letter' ? <Letter {...ctx} /> : panel === 'flight' ? <Flight {...ctx} /> : panel === 'residence' ? <Residence {...ctx} /> : panel === 'leave' ? <Leave {...ctx} />
              : panel === 'arrival' ? <Arrival key={`${ctx.e.entryDate}|${ctx.e.visaTo}|${ctx.e.permittedTo}`} {...ctx} />
                : <Timeline items={q.data!.logs.map((l) => ({ key: l.id, content: <div><b>{t(`fw.log.${l.action}`)}</b>{l.detail && <> · {l.action === 'file' ? t(`fw.file.${l.detail}`) : l.detail}</>}<div className="cell-muted">{dayjs(l.at).format('DD/MM/YYYY HH:mm')} · {l.actor.replace(/^ctr:/, '')}</div></div> }))} />}
          </div>
        </div>
      )}
    </AppModal>
  )
}

function Info({ api, e, isHr, run, busy, onDelete }: Ctx) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const qc = useQueryClient()
  const [suggest, setSuggest] = useState<PersonHint>({})
  const canEdit = e.isOpen && (isHr || e.stage !== 'active')
  const read = useSavedRead(api, e, 'passport', canEdit)
  // Hồ sơ đã khai: AI chỉ nêu chỗ khác với ảnh; bấm "Dùng" mở ô sửa điền sẵn để người dùng xem rồi mới lưu
  const ai = (from: keyof PersonHint, label: string, show?: (v: string) => string): AiField => ({ from, label: t(label), get: () => (show ? iso(day(e[from])) : e[from]), set: (v) => { setSuggest({ [from]: v }); setEditing(true) }, show })
  return (
    <div className="fw-row">
      <FileCard api={api} entry={e} kind="passport" busy={busy} onUpload={canEdit ? (f) => void run(() => api.upload(e.id, 'passport', f)) : undefined} />
      <div className="fw-desc">
        <Descriptions size="small" column={1} items={[
          { key: 'n0', label: t('fw.name'), children: <b>{e.fullName}</b> }, { key: 'p', label: t('fw.passportNo'), children: <b>{e.passportNo}</b> }, { key: 'd', label: t('fw.dob'), children: fmt(e.dob) },
          { key: 'x', label: t('fw.passportExpiry'), children: fmt(e.passportExpiry) || '–' }, { key: 'n', label: t('fw.nationality'), children: e.nationality ?? '–' },
          { key: 'e', label: t('fw.planDate'), children: [fmt(e.planDate), e.planGate].filter(Boolean).join(', ') || '–' }, { key: 'o', label: t('fw.planExit'), children: fmt(e.planExitDate) || '–' },
        ]} />
        {canEdit && <AiFill read={read} fields={[ai('fullName', 'fw.name'), ai('passportNo', 'fw.passportNo'), ai('dob', 'fw.dob', fmt), ai('passportExpiry', 'fw.passportExpiry', fmt)]} />}
        <div className="fw-act">
          {canEdit && <Button icon={<EditOutlined />} onClick={() => { setSuggest({}); setEditing(true) }}>{t('fw.edit')}</Button>}
          {isComing(e) && (isHr || !e.canDelete) && <Popconfirm title={t('fw.cancelAsk')} okText={t('fw.yes')} cancelText={t('fw.close')} onConfirm={() => run(() => api.cancel(e.id), 'fw.saved', true)}><Button danger type="text" disabled={busy}>{t('fw.cancelEntry')}</Button></Popconfirm>}
          {e.canDelete && <Button danger type="text" icon={<DeleteOutlined />} disabled={busy} onClick={onDelete}>{t('fw.del.btn')}</Button>}
        </div>
      </div>
      <EditPersonModal api={api} entry={e} suggest={suggest} open={editing} onClose={() => setEditing(false)} onDone={() => void qc.invalidateQueries({ queryKey: ['fw', isHr ? 'hr' : 'contractor'] })} />
    </div>
  )
}

function Letter({ api, e, isHr, run, busy }: Ctx) {
  const { t } = useTranslation()
  const has = e.files.some((f) => f.kind === 'letter')
  return (
    <div className="fw-row">
      <FileCard api={api} entry={e} kind="letter" busy={busy} onUpload={isHr && e.isOpen ? (f) => void run(() => api.upload(e.id, 'letter', f), 'fw.sent', !has) : undefined} />
      <p className="fw-desc">{t(has ? 'fw.letterReady' : 'fw.letterWait')}</p>
    </div>
  )
}

function Flight({ api, e, run, busy, isHr }: Ctx) {
  const { t } = useTranslation()
  const [form] = Form.useForm<{ flightDate: Dayjs; flightNo?: string; flightTime?: Dayjs | null; flightGate?: string }>()
  const open = isComing(e)
  const canFile = e.isOpen && (isHr || e.stage !== 'active')
  const read = useSavedRead(api, e, 'ticket', open)
  Form.useWatch([], form)   // vẽ lại khi gõ để dòng AI so đúng giá trị đang có
  const clock = (v?: string | null) => (v ? dayjs(`2026-01-01T${v}`) : null)
  const ai: AiField[] = [
    { from: 'date', label: t('fw.flightDate'), get: () => iso(form.getFieldValue('flightDate')), set: (v) => form.setFieldValue('flightDate', day(v)), show: fmt, auto: true, soft: () => !e.flightDate && !form.isFieldTouched('flightDate') },
    { from: 'time', label: t('fw.flightTime'), get: () => form.getFieldValue('flightTime')?.format('HH:mm'), set: (v) => form.setFieldValue('flightTime', clock(v)), auto: true },
    { from: 'flightNo', label: t('fw.flightNo'), get: () => form.getFieldValue('flightNo'), set: (v) => form.setFieldValue('flightNo', v), auto: true },
    { from: 'gate', label: t('fw.gate'), get: () => form.getFieldValue('flightGate'), set: (v) => form.setFieldValue('flightGate', v), auto: true },
  ]
  const save = async () => {
    const v = await form.validateFields().catch(() => null)
    if (v) await run(() => api.flight(e.id, { flightDate: iso(v.flightDate)!, flightNo: v.flightNo, flightTime: v.flightTime?.format('HH:mm') ?? null, flightGate: v.flightGate }), 'fw.saved', true)
  }
  return (
    <div className="fw-row">
      <FileCard api={api} entry={e} kind="ticket" busy={busy} onUpload={canFile ? (f) => void run(() => api.upload(e.id, 'ticket', f)) : undefined} />
      {!open ? <p className="fw-desc"><b>{[fmt(e.flightDate), e.flightTime, e.flightNo, e.flightGate].filter(Boolean).join(' · ') || '–'}</b></p> : (
        <Form form={form} layout="vertical" className="fw-desc" initialValues={{ flightDate: day(e.flightDate ?? e.planDate) ?? undefined, flightNo: e.flightNo ?? undefined, flightTime: clock(e.flightTime), flightGate: e.flightGate ?? e.planGate ?? undefined }}>
          <p className="cell-muted">{t('fw.flightHint')}</p>
          <AiFill read={read} fields={ai} />
          <div className="fw-grid">
            <Form.Item name="flightDate" label={t('fw.flightDate')} rules={[{ required: true, message: t('fw.required') }]}><DatePicker format={DATE} style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="flightTime" label={t('fw.flightTime')}><TimePicker format="HH:mm" needConfirm={false} style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="flightNo" label={t('fw.flightNo')}><Input maxLength={50} style={{ textTransform: 'uppercase' }} /></Form.Item>
            <Form.Item name="flightGate" label={t('fw.gate')}><AutoComplete options={GATES} maxLength={100} /></Form.Item>
          </div>
          <div className="fw-act"><Button type={e.stage === 'flight' ? 'default' : 'primary'} size="large" loading={busy} onClick={save}>{t('fw.saveFlight')}</Button></div>
        </Form>
      )}
    </div>
  )
}

interface ArrivalForm { visaNo?: string; visaType?: string; visaFrom?: Dayjs | null; visaTo: Dayjs; entryDate: Dayjs; permittedTo?: Dayjs | null; planExitDate?: Dayjs | null }

function Arrival({ api, e, isHr, run, busy }: Ctx) {
  const { t } = useTranslation()
  const { modal } = AntApp.useApp()
  const toast = useToast()
  const [form] = Form.useForm<ArrivalForm>()
  const [returning, setReturning] = useState(false)
  const [note, setNote] = useState('')
  const canEdit = e.isOpen && (isHr || e.stage !== 'active')
  const up = (kind: FwFileKind) => (canEdit ? (f: File) => void run(() => api.upload(e.id, kind, f)) : undefined)
  const has = (k: FwFileKind) => e.files.some((f) => f.kind === k)
  const visaRead = useSavedRead(api, e, 'visa', canEdit)
  const stampRead = useSavedRead(api, e, 'stamp', canEdit)
  Form.useWatch([], form)
  // Chỉ tự điền lúc nhà thầu đang khai; hồ sơ đã gửi thì AI chỉ nêu chỗ khác để người xem quyết định
  const auto = isComing(e)
  const renewed = has('extension')   // đã gia hạn: hạn trên ảnh visa gốc không còn đúng, đừng đem ra so
  const aiDay = (from: string, name: 'visaTo' | 'visaFrom' | 'entryDate' | 'permittedTo'): AiField => ({ from, label: t(`fw.${name}`), get: () => iso(form.getFieldValue(name)), set: (v) => form.setFieldValue(name, day(v)), show: fmt, auto })
  const aiText = (name: 'visaType' | 'visaNo'): AiField => ({ from: name, label: t(`fw.${name}`), get: () => form.getFieldValue(name), set: (v) => form.setFieldValue(name, v), auto })

  // Nhân sự xác nhận SỐ LIỆU ĐÃ LƯU: so số đó (không phải ô đang gõ) với ảnh, lệch thì hỏi lại chứ không chặn vì AI có thể đọc sai
  const passRead = useSavedRead(api, e, 'passport', isHr && e.stage === 'review')
  const saved = (from: 'visaFrom' | 'visaTo' | 'visaType' | 'visaNo' | 'entryDate' | 'permittedTo' | 'fullName' | 'passportNo' | 'dob' | 'passportExpiry', label: string, isDay = true): AiField => ({ from, label: t(label), get: () => (isDay ? iso(day(e[from])) : e[from]), set: () => {}, show: isDay ? fmt : undefined })
  const wrong = !isHr || e.stage !== 'review' ? [] : ([
    [passRead, [saved('fullName', 'fw.name', false), saved('passportNo', 'fw.passportNo', false), saved('dob', 'fw.dob'), saved('passportExpiry', 'fw.passportExpiry')]],
    [visaRead, [saved('visaFrom', 'fw.visaFrom'), ...(renewed ? [] : [saved('visaTo', 'fw.visaTo')]), saved('visaType', 'fw.visaType', false), saved('visaNo', 'fw.visaNo', false)]],
    [stampRead, [saved('entryDate', 'fw.entryDate'), saved('permittedTo', 'fw.permittedTo')]],
  ] as const).flatMap(([read, fields]) => aiDiffs(read, [...fields]).map((f) => {
    const show = (v: string) => f.show?.(v) ?? v
    return { label: f.label, text: t('fw.ai.versus', { said: show(f.get()!), seen: show(read!.fields[f.from]!) }) }
  }))
  const askAgain = wrong.length > 0 || (isHr && !!e.stampIsVisa)
  const confirmHr = () => run(() => fwHr.confirm(e.id), 'fw.saved', true)
  const ask = () => modal.confirm({
    title: t('fw.ai.askTitle'), okText: t('fw.ai.askOk'), cancelText: t('fw.ai.askBack'), autoFocusButton: 'cancel', onOk: confirmHr,
    content: <><ul style={{ paddingLeft: 18, margin: '8px 0 12px' }}>{wrong.map((w) => <li key={w.label}>{w.label}: <b>{w.text}</b></li>)}{e.stampIsVisa && <li>{t('fw.stampIsVisa')}</li>}</ul>{t('fw.confirmAsk')}</>,
  })

  const submit = async () => {
    const v = await form.validateFields().catch(() => null)
    if (!v) return
    const b: FwArrivalInput = { visaNo: v.visaNo, visaType: v.visaType, visaFrom: iso(v.visaFrom), visaTo: iso(v.visaTo)!, entryDate: iso(v.entryDate)!, permittedTo: iso(v.permittedTo), planExitDate: iso(v.planExitDate), fixDate: false }
    // Ngày khác ngày đã khai: hỏi lại, đồng ý thì sửa ngày đã khai theo dấu nhập cảnh
    if (e.flightDate && fmt(e.flightDate) !== fmt(b.entryDate)) {
      modal.confirm({ title: t('fw.mismatchTitle'), content: t('fw.mismatch', { said: fmt(e.flightDate), real: fmt(b.entryDate) }), okText: t('fw.fix'), cancelText: t('fw.cancel'), onOk: () => run(() => api.arrival(e.id, { ...b, fixDate: true }), 'fw.sent', true) })
      return
    }
    await run(() => api.arrival(e.id, b).catch((x) => { if (apiError(x).code === 'date_mismatch') toast.warning(t('fw.mismatchTitle')); throw x }), 'fw.sent', true)
  }

  const seen = e.ocrCheck?.split(',').filter(Boolean) ?? []
  const missing = (['passport', 'name', 'dob'] as const).filter((k) => !seen.includes(k))
  return (
    <>
      {canEdit && isComing(e) && <p className="cell-muted">{t('fw.arrivalHint')}</p>}
      <div className="fw-facts"><span>{t('fw.perPassport')}</span><b>{e.fullName}</b><b>{e.passportNo}</b><b>{fmt(e.dob)}</b></div>
      <Form form={form} layout="vertical" disabled={!canEdit} initialValues={{
        visaNo: e.visaNo ?? undefined, visaType: e.visaType ?? (e.visaKind === 'DN1' ? 'DN1' : undefined), visaFrom: day(e.visaFrom), visaTo: day(e.visaTo) ?? undefined, entryDate: day(e.entryDate) ?? undefined, permittedTo: day(e.permittedTo), planExitDate: day(e.planExitDate),
      }}>
        {/* Mỗi ô nhập nằm ngay dưới giấy tờ có in thông tin đó: nhìn ảnh rồi gõ, không phải đảo mắt */}
        <div className="fw-two">
          <section className="fw-sec">
            <FileCard api={api} entry={e} kind="visa" busy={busy} onUpload={up('visa')} />
            {has('visa') && e.ocrCheck !== null && (
              <p className="fw-ocr">
                {seen.length === 0 ? <span className="fw-warn">{t('fw.ocrNone')}</span> : <>{t('fw.ocrFound')} {seen.map((k) => <Tag key={k} color="green" icon={<CheckCircleFilled />}>{t(`fw.ocr.${k}`)}</Tag>)}
                  {missing.length > 0 && <span className="fw-warn">{t('fw.ocrMissing', { list: missing.map((k) => t(`fw.ocr.${k}`)).join(', ') })}</span>}</>}
              </p>
            )}
            <h4>{t('fw.perVisa')}</h4>
            {canEdit && <AiFill read={visaRead} fields={[aiDay('visaFrom', 'visaFrom'), ...(renewed ? [] : [aiDay('visaTo', 'visaTo')]), aiText('visaType'), aiText('visaNo')]} />}
            <div className="fw-grid">
              <Form.Item name="visaFrom" label={t('fw.visaFrom')}><DatePicker format={DATE} style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="visaTo" label={t('fw.visaTo')} rules={[{ required: true, message: t('fw.required') }]}><DatePicker format={DATE} style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="visaType" label={t('fw.visaType')}><Input maxLength={30} style={{ textTransform: 'uppercase' }} /></Form.Item>
              <Form.Item name="visaNo" label={t('fw.visaNo')}><Input maxLength={50} style={{ textTransform: 'uppercase' }} /></Form.Item>
            </div>
          </section>
          <section className="fw-sec">
            <FileCard api={api} entry={e} kind="stamp" busy={busy} onUpload={up('stamp')} />
            {e.stampIsVisa && <Alert type="warning" showIcon title={t('fw.stampIsVisa')} style={{ marginTop: 8 }} />}
            <h4>{t('fw.perStamp')}</h4>
            {/* Ngày viết tay mà AI đọc hai lần không giống nhau: chỉ gợi ý, không tự điền */}
            {canEdit && <AiFill read={stampRead} fields={[aiDay('entryDate', 'entryDate'), { ...aiDay('permittedTo', 'permittedTo'), auto: auto && !stampRead?.unsure?.includes('permittedTo') }]} />}
            <div className="fw-grid">
              <Form.Item name="entryDate" label={t('fw.entryDate')} rules={[{ required: true, message: t('fw.required') }]}><DatePicker format={DATE} style={{ width: '100%' }} disabledDate={(d) => d.isAfter(dayjs())} /></Form.Item>
              <Form.Item name="permittedTo" label={t('fw.permittedTo')} extra={t('fw.permittedHint')}><DatePicker format={DATE} style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="planExitDate" label={t('fw.planExit')}><DatePicker format={DATE} style={{ width: '100%' }} /></Form.Item>
            </div>
          </section>
        </div>
      </Form>
      {e.stage === 'review' && !isHr && !e.returnNote && <p className="cell-muted">{t('fw.waitHr')}</p>}
      {e.confirmedAt && <p className="cell-muted"><CheckCircleFilled style={{ color: '#2E9E4F' }} /> {t('fw.confirmedBy', { at: dayjs(e.confirmedAt).format('DD/MM/YYYY HH:mm') })}</p>}
      {canEdit && !(has('visa') && has('stamp')) && <p className="fw-warn">{t('fw.needBoth')}</p>}
      <div className="fw-act fw-bottom">
        {canEdit && <Button size="large" type={isComing(e) || e.returnNote ? 'primary' : 'default'} loading={busy} disabled={!has('visa') || !has('stamp')} onClick={submit}>{t(isComing(e) || (e.returnNote && !isHr) ? 'fw.submitArrival' : 'fw.updateArrival')}</Button>}
        {isHr && e.stage === 'review' && (
          <Popconfirm title={t('fw.confirmAsk')} okText={t('fw.confirm')} cancelText={t('fw.cancel')} disabled={askAgain} onConfirm={confirmHr}><Button size="large" type="primary" icon={<CheckOutlined />} loading={busy} onClick={askAgain ? ask : undefined}>{t('fw.confirm')}</Button></Popconfirm>
        )}
        {isHr && ['review', 'active'].includes(e.stage) && <Button size="large" icon={<RollbackOutlined />} onClick={() => { setNote(''); setReturning(true) }}>{t('fw.sendBack')}</Button>}
      </div>
      <AppModal open={returning} onClose={() => setReturning(false)} size="sm" title={t('fw.sendBack')} subtitle={e.fullName} okText={t('fw.send')} cancelText={t('fw.cancel')} okDisabled={!note.trim()} okLoading={busy}
        onOk={async () => { if (await run(() => fwHr.sendBack(e.id, note.trim()), 'fw.sent')) setReturning(false) }}>
        <Input.TextArea rows={3} maxLength={500} value={note} onChange={(x) => setNote(x.target.value)} placeholder={t('fw.sendBackNote')} aria-label={t('fw.sendBackNote')} />
      </AppModal>
    </>
  )
}

function Residence({ api, e, isHr, run, busy, residenceDays }: Ctx) {
  const { t } = useTranslation()
  const [address, setAddress] = useState(e.resAddress ?? '')
  const [to, setTo] = useState<Dayjs | null>(day(e.resTo))
  const [file, setFile] = useState<File | null>(null)
  useEffect(() => { setAddress(e.resAddress ?? ''); setTo(day(e.resTo)) }, [e.resAddress, e.resTo])
  const canEdit = e.isOpen && !isComing(e) && (isHr || !e.resConfirmedAt)
  const savedRead = useSavedRead(api, e, 'residence', canEdit && !file)
  const pickedRead = usePickedRead(api, 'residence', file)
  if (isComing(e) || e.stage === 'cancelled') return <p className="cell-muted">{t('fw.resBefore')}</p>
  const saved = e.files.some((f) => f.kind === 'residence')
  const same = !file && address.trim() === e.resAddress && iso(to) === iso(day(e.resTo))
  return (
    <>
      {e.resConfirmedAt ? <p><CheckCircleFilled style={{ color: '#2E9E4F' }} /> {t('fw.resOk')}</p> : <p className="cell-muted">{t(e.resAt ? 'fw.resSent' : 'fw.resHint', { n: residenceDays })}</p>}
      <div className="fw-row">
        {file || (!saved && canEdit) ? (
          <div className="fw-file"><div className="fw-file-name">{t('fw.file.residence')}</div><DropBox busy={busy} onPick={([f]) => setFile(f)} label={file ? <b>{file.name}</b> : t('fw.drop')} /></div>
        ) : <FileCard api={api} entry={e} kind="residence" busy={busy} onUpload={canEdit ? setFile : undefined} />}
        <div className="fw-desc">
          <Labeled id="fw-res" label={t('fw.resAddress')}><Input.TextArea id="fw-res" rows={3} maxLength={500} disabled={!canEdit} value={address} onChange={(x) => setAddress(x.target.value)} /></Labeled>
          <Labeled id="fw-res-to" label={t('fw.resTo')}><DatePicker id="fw-res-to" format={DATE} disabled={!canEdit} value={to} onChange={setTo} style={{ width: '100%' }} disabledDate={(d) => !!e.entryDate && d.isBefore(day(e.entryDate), 'day')} /></Labeled>
          <ResNote e={e} to={canEdit ? to : null} />
          {canEdit && <AiFill read={file ? pickedRead : savedRead} fields={[
            { from: 'address', label: t('fw.resAddress'), get: () => address, set: setAddress, auto: !!file || !e.resAt },
            { from: 'resTo', label: t('fw.resTo'), get: () => iso(to), set: (v) => setTo(day(v)), show: fmt, auto: !!file || !e.resAt },
          ]} />}
          <div className="fw-act">
            {canEdit && <Button size="large" type={e.resAt && !file ? 'default' : 'primary'} loading={busy} disabled={!address.trim() || !to || (!file && !saved) || same} onClick={async () => { if (await run(() => api.residence(e.id, address.trim(), iso(to)!, file), 'fw.sent', !isHr)) setFile(null) }}>{t(e.resAt ? 'fw.save' : 'fw.resSave')}</Button>}
            {isHr && e.isOpen && e.resAt && (e.resConfirmedAt ? <Button size="large" loading={busy} onClick={() => run(() => fwHr.confirmResidence(e.id, false))}>{t('fw.resUndo')}</Button>
              : <Button size="large" type="primary" icon={<CheckOutlined />} loading={busy} onClick={() => run(() => fwHr.confirmResidence(e.id, true), 'fw.saved', true)}>{t('fw.resConfirm')}</Button>)}
          </div>
        </div>
      </div>
      {isInside(e) && e.resConfirmedAt && <ExtendResidence key={e.resTo} api={api} e={e} isHr={isHr} run={run} busy={busy} />}
    </>
  )
}

/** Tạm trú không đăng ký dài hơn hạn được ở: chỉ nhắc xem lại, không chặn, vì ngày phải nhập đúng như trên giấy. */
function ResNote({ e, to }: { e: FwEntry; to: Dayjs | null }) {
  const { t } = useTranslation()
  return to && e.dueDate && to.isAfter(day(e.dueDate), 'day') ? <p className="fw-warn">{t('fw.resPast', { due: fmt(e.dueDate) })}</p> : null
}

function ExtendResidence({ api, e, isHr, run, busy }: Omit<Ctx, 'residenceDays' | 'extendMonths' | 'onGo' | 'onDelete'>) {
  const { t } = useTranslation()
  const [to, setTo] = useState<Dayjs | null>(null)
  const [address, setAddress] = useState(e.resAddress ?? '')
  const [file, setFile] = useState<File | null>(null)
  const read = usePickedRead(api, 'residence', file)
  const old = day(e.resTo ?? e.entryDate)
  const found = read?.fields.resTo
  return (
    <section className="fw-sec" style={{ marginTop: 18 }}>
      <h3>{t('fw.resExtend')}</h3>
      <p className="cell-muted">{e.resTo && <>{t('fw.resTo')}: <DueText entry={e} kind="res" />. </>}{t(isHr ? 'fw.resExtendHr' : 'fw.resExtendHint')}</p>
      <div className="fw-row">
        <div className="fw-file"><div className="fw-file-name">{t('fw.resNewFile')}</div><DropBox busy={busy} onPick={([f]) => setFile(f)} label={file ? <b>{file.name}</b> : t('fw.drop')} /></div>
        <div className="fw-desc">
          <Labeled id="fw-res-new" label={t('fw.resNewTo')}><DatePicker id="fw-res-new" format={DATE} value={to} onChange={setTo} style={{ width: '100%' }} disabledDate={(d) => !!old && !d.isAfter(old, 'day')} /></Labeled>
          <ResNote e={e} to={to} />
          <Labeled id="fw-res-addr" label={t('fw.resAddress')}><Input.TextArea id="fw-res-addr" rows={2} maxLength={500} value={address} onChange={(x) => setAddress(x.target.value)} /></Labeled>
          <AiFill read={read} fields={[
            { from: 'resTo', label: t('fw.resNewTo'), get: () => iso(to), set: (v) => setTo(day(v)), show: fmt, auto: !!found && dayjs(found).isAfter(old, 'day') },
            { from: 'address', label: t('fw.resAddress'), get: () => address, set: setAddress },
          ]} />
          <div className="fw-act"><Button size="large" type="primary" loading={busy} disabled={!to || !address.trim() || (!file && !isHr)} onClick={() => run(() => api.extendResidence(e.id, address.trim(), iso(to)!, file), isHr ? 'fw.saved' : 'fw.sent', !isHr)}>{t('fw.resExtend')}</Button></div>
        </div>
      </div>
    </section>
  )
}

function Labeled({ id, label, children }: { id: string; label: ReactNode; children: ReactNode }) {
  return <div className="fw-field"><label htmlFor={id}>{label}</label>{children}</div>
}

function Leave({ api, e, isHr, run, busy, extendMonths, onGo }: Ctx) {
  const { t } = useTranslation()
  const [again, setAgain] = useState(false)
  const qc = useQueryClient()
  const [to, setTo] = useState<Dayjs | null>(null)
  const [visa, setVisa] = useState<File | null>(null)
  const [exit, setExit] = useState<Dayjs | null>(null)
  const [gate, setGate] = useState('')
  const active = e.stage === 'active'
  const canOut = active || (isHr && e.stage === 'review')
  const extRead = usePickedRead(api, 'extension', visa)
  const hasStamp = e.files.some((f) => f.kind === 'exit_stamp')
  const exitRead = useSavedRead(api, e, hasStamp ? 'exit_stamp' : 'exit_ticket', canOut)   // có dấu xuất cảnh thì theo dấu, chưa có thì theo vé
  if (!canOut && e.stage !== 'out') return <p className="cell-muted">{t('fw.onlyActive')}</p>
  const due = day(e.dueDate)
  const max = due?.add(extendMonths, 'month')
  const up = (kind: FwFileKind) => (canOut || (isHr && e.stage === 'out') ? (f: File) => void run(() => api.upload(e.id, kind, f)) : undefined)
  const newTo = extRead?.fields.visaTo
  const left = exitRead?.fields.date
  const badExit = (d: Dayjs) => d.isAfter(dayjs().add(1, 'day'), 'day') || (!!e.entryDate && d.isBefore(day(e.entryDate), 'day'))
  const hasTicket = e.files.some((f) => f.kind === 'exit_ticket' || f.kind === 'exit_stamp')
  return (
    <div className="fw-two">
      {active && due && max && (
        <section className="fw-sec">
          <h3>{t('fw.extend')}</h3>
          <p className="cell-muted">{t('fw.due')}: <DueText entry={e} />. {t('fw.extendHint', { n: extendMonths, max: max.format(DATE) })} {e.extendCount > 0 && t('fw.extended', { n: e.extendCount })}</p>
          <Labeled id="fw-ext" label={t('fw.extendTo')}><DatePicker id="fw-ext" format={DATE} value={to} onChange={setTo} style={{ width: '100%' }} disabledDate={(d) => !d.isAfter(due, 'day') || d.isAfter(max, 'day')} /></Labeled>
          <div className="fw-field"><span>{t('fw.file.extension')}</span><PickFile block onPick={([f]) => setVisa(f)}>{visa ? visa.name : t('fw.choose')}</PickFile></div>
          <AiFill read={extRead} fields={[{ from: 'visaTo', label: t('fw.extendTo'), get: () => iso(to), set: (v) => setTo(day(v)), show: fmt, auto: !!newTo && dayjs(newTo).isAfter(due, 'day') && !dayjs(newTo).isAfter(max, 'day') }]} />
          {e.files.some((f) => f.kind === 'extension') && <FileCard api={api} entry={e} kind="extension" />}
          <div className="fw-act"><Button size="large" type="primary" loading={busy} disabled={!to} onClick={async () => { if (await run(() => api.extend(e.id, iso(to)!, visa))) { setTo(null); setVisa(null) } }}>{t('fw.extend')}</Button></div>
        </section>
      )}
      <section className="fw-sec">
        <h3>{t('fw.checkout')}</h3>
        {canOut ? (
          <>
            <p className="cell-muted">{t('fw.checkoutHint')}</p>
            <div className="fw-grid">
              <Labeled id="fw-exit" label={t('fw.exitDate')}><DatePicker id="fw-exit" format={DATE} value={exit} onChange={setExit} style={{ width: '100%' }} disabledDate={badExit} /></Labeled>
              <Labeled id="fw-gate" label={t('fw.exitGate')}><AutoComplete id="fw-gate" options={GATES} value={gate} onChange={setGate} style={{ width: '100%' }} maxLength={100} /></Labeled>
            </div>
          </>
        ) : <p><b>{fmt(e.exitDate)}</b> {e.exitGate}</p>}
        <div className="fw-files"><FileCard api={api} entry={e} kind="exit_ticket" busy={busy} onUpload={up('exit_ticket')} /><FileCard api={api} entry={e} kind="exit_stamp" busy={busy} onUpload={up('exit_stamp')} /></div>
        {canOut && <AiFill read={exitRead} fields={[
          { from: 'date', label: t('fw.exitDate'), get: () => iso(exit), set: (v) => setExit(day(v)), show: fmt, auto: !!left && !badExit(dayjs(left)) },
          { from: 'gate', label: t('fw.exitGate'), get: () => gate, set: setGate, auto: true },
        ]} />}
        {canOut && (
          <div className="fw-act">
            <Popconfirm title={t('fw.checkoutAsk')} okText={t('fw.yes')} cancelText={t('fw.cancel')} disabled={!exit || (!isHr && !hasTicket)} onConfirm={() => run(() => api.checkout(e.id, { exitDate: iso(exit)!, exitGate: gate || null }, null), 'fw.saved', true)}>
              <Button size="large" danger loading={busy} disabled={!exit || (!isHr && !hasTicket)}>{t('fw.checkout')}</Button>
            </Popconfirm>
          </div>
        )}
      </section>
      {canReenter(e) && (
        <section className="fw-sec">
          <h3>{t('fw.again.title')}</h3>
          <p className="cell-muted">{t(e.visaKind === 'DN1' ? 'fw.again.hintDn1' : 'fw.again.hint')}</p>
          <div className="fw-act"><Button size="large" type="primary" icon={<LoginOutlined />} onClick={() => setAgain(true)}>{t('fw.again.title')}</Button></div>
          <ReenterModal api={api} entry={e} open={again} onClose={() => setAgain(false)} onDone={(next) => { void qc.invalidateQueries({ queryKey: ['fw', isHr ? 'hr' : 'contractor'] }); onGo(next) }} />
        </section>
      )}
    </div>
  )
}
