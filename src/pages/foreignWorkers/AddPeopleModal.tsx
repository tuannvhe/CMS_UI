import { useEffect, useRef, useState } from 'react'
import { Alert, AutoComplete, Button, DatePicker, Form, Image, Input, Segmented, Select, Spin, type FormInstance } from 'antd'
import { DeleteOutlined, DownloadOutlined, FileExcelOutlined, FilePdfOutlined, UserAddOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import type { FwApi, FwContractor, FwEntry, FwMrz, FwRequestInput, FwVisaKind } from '../../api/foreignWorkers'
import { AppModal } from '../../components/AppModal'
import { useToast } from '../../hooks/useToast'
import { DATE, day, DropBox, errorText, fmt, GATES, iso, PickFile } from './fwShared'

interface Person { fullName: string; passportNo: string; dob: Dayjs; passportExpiry?: Dayjs | null; nationality?: string; sex?: string }
interface Trip { contractorId?: number; visaKind: FwVisaKind; planDate: Dayjs; planGate: string; planExitDate?: Dayjs | null }

const toInput = (p: Person, trip: Trip): FwRequestInput => ({
  contractorId: trip.contractorId, visaKind: trip.visaKind, fullName: p.fullName, passportNo: p.passportNo, dob: iso(p.dob)!, passportExpiry: iso(p.passportExpiry), nationality: p.nationality, sex: p.sex,
  planDate: iso(trip.planDate), planGate: trip.planGate, planExitDate: iso(trip.planExitDate),
})

/** scope: khoá của người đó khi nhiều người dùng chung một form. */
function PersonFields({ scope }: { scope?: string }) {
  const { t } = useTranslation()
  const at = (f: keyof Person) => (scope ? [scope, f] : f)
  const req = { required: true, message: t('fw.required') }
  return (
    <div className="fw-grid">
      <Form.Item name={at('fullName')} label={t('fw.fullName')} rules={[req, { pattern: /^[A-Za-z][A-Za-z .'-]+$/, message: t('fw.nameRule') }]}><Input maxLength={200} style={{ textTransform: 'uppercase' }} /></Form.Item>
      <Form.Item name={at('passportNo')} label={t('fw.passportNo')} rules={[req]}><Input maxLength={20} style={{ textTransform: 'uppercase' }} /></Form.Item>
      <Form.Item name={at('dob')} label={t('fw.dob')} rules={[req]}><DatePicker format={DATE} style={{ width: '100%' }} disabledDate={(d) => d.isAfter(dayjs())} /></Form.Item>
      <Form.Item name={at('passportExpiry')} label={t('fw.passportExpiry')}><DatePicker format={DATE} style={{ width: '100%' }} /></Form.Item>
      <Form.Item name={at('nationality')} label={t('fw.nationality')}><Input maxLength={10} /></Form.Item>
      <Form.Item name={at('sex')} label={t('fw.sex')}><Select allowClear options={[{ value: 'M', label: t('fw.male') }, { value: 'F', label: t('fw.female') }]} /></Form.Item>
    </div>
  )
}

function ContractorField({ contractors }: { contractors: FwContractor[] }) {
  const { t } = useTranslation()
  return <Form.Item name="contractorId" label={t('fw.contractor')} rules={[{ required: true, message: t('fw.required') }]}><Select showSearch={{ optionFilterProp: 'label' }} options={contractors.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }))} /></Form.Item>
}

function TripFields({ scope }: { scope?: string }) {
  const { t } = useTranslation()
  const at = (f: keyof Trip) => (scope ? [scope, f] : f)
  const req = { required: true, message: t('fw.required') }
  return (
    <div className="fw-grid">
      <Form.Item name={at('visaKind')} className="fw-wide" label={t('fw.visaKind')} rules={[req]}><Segmented block options={(['DN1', 'EVISA', 'OTHER'] as const).map((v) => ({ value: v, label: t(`fw.kind.${v}`) }))} /></Form.Item>
      <Form.Item name={at('planDate')} label={t('fw.planDate')} rules={[req]}><DatePicker format={DATE} style={{ width: '100%' }} /></Form.Item>
      <Form.Item name={at('planGate')} label={t('fw.planGate')} rules={[{ ...req, whitespace: true }]}><AutoComplete options={GATES} maxLength={100} /></Form.Item>
      <Form.Item name={at('planExitDate')} label={t('fw.planExit')}><DatePicker format={DATE} style={{ width: '100%' }} /></Form.Item>
    </div>
  )
}

type Row = Person & Partial<Trip>
interface Draft { key: number; excel: boolean; file: File | null; url: string; state: 'wait' | 'reading' | 'ai' | 'ok' | 'check' | 'no'; differ?: string[]; error?: string }
const plain = (v?: string | null) => (v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')

function Photo({ file, url }: { file: File; url: string }) {
  return file.type === 'application/pdf' ? <FilePdfOutlined style={{ fontSize: 32 }} /> : <Image src={url} alt={file.name} />
}

/** Một người lấy từ Excel: gọn một dòng, bấm Sửa mới mở các ô. Ô vẫn nằm trong form khi thu gọn để kiểm được chỗ thiếu. */
function ExcelRow({ d, form, open, onToggle, onPhoto, onDrop }: { d: Draft; form: FormInstance<Record<string, Row>>; open: boolean; onToggle: () => void; onPhoto: (f: File) => void; onDrop: () => void }) {
  const { t } = useTranslation()
  const v = Form.useWatch(String(d.key), { form, preserve: true }) as Partial<Row> | undefined
  const show = (x?: Dayjs | null) => x?.format(DATE)
  return (
    <div className="fw-xrow">
      <div className="fw-xrow-head">
        <div className="fw-xrow-photo">{d.file ? <Photo file={d.file} url={d.url} /> : <PickFile size="small" onPick={([f]) => onPhoto(f)}>{t('fw.xls.photo')}</PickFile>}</div>
        <div className="fw-xrow-text">
          <b>{v?.fullName || t('fw.xls.noName')}</b>
          <span className="cell-muted">{[v?.passportNo, show(v?.dob), v?.visaKind && t(`fw.kind.${v.visaKind}`)].filter(Boolean).join(' · ')}</span>
          <span className="cell-muted">{[t('fw.arrive'), show(v?.planDate), v?.planGate].filter(Boolean).join(' · ')}</span>
          {!d.file ? <span className="fw-warn">{t('fw.xls.noPhoto')}</span>
            : d.state === 'reading' ? <span role="status"><Spin size="small" /> {t('fw.reading')}</span>
              : d.differ?.length ? <span className="fw-warn">{t('fw.xls.differ', { list: d.differ.join(', ') })}</span>
                : <span className="cell-muted">{t(d.state === 'ok' ? 'fw.xls.same' : 'fw.xls.look')}</span>}
        </div>
        <Button onClick={onToggle} aria-expanded={open}>{t(open ? 'fw.xls.fold' : 'fw.edit')}</Button>
        <Button type="text" danger icon={<DeleteOutlined />} aria-label={t('fw.remove')} onClick={onDrop} />
      </div>
      {d.error && <Alert type="error" showIcon title={d.error} style={{ marginTop: 8 }} />}
      <div className="fw-xrow-form" hidden={!open}><PersonFields scope={String(d.key)} /><TripFields scope={String(d.key)} />
        {d.file && <PickFile size="small" onPick={([f]) => onPhoto(f)}>{t('fw.xls.other')}</PickFile>}</div>
    </div>
  )
}

/**
 * Khai nhiều người một lần. Hai cách, dùng chung được: mỗi ảnh hộ chiếu là một người (máy đọc sẵn hai dòng mã), hoặc nhập Excel danh sách rồi thả cả loạt ảnh,
 * máy tự ghép ảnh vào đúng người theo số hộ chiếu. Người lỗi được giữ lại để sửa.
 */
export function AddPeopleModal({ api, open, canRead, canAi, contractors, onClose, onDone }: { api: FwApi; open: boolean; canRead: boolean; canAi: boolean; contractors?: FwContractor[]; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [shown, setShown] = useState<number[]>([])   // người từ Excel đang mở ô sửa
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(false)
  const [trip] = Form.useForm<Trip>()
  const [people] = Form.useForm<Record<string, Row>>()
  const seq = useRef(0)
  const live = useRef<Draft[]>([])   // bản mới nhất cho các việc chạy nền (đọc ảnh lần lượt)
  const change = (f: (l: Draft[]) => Draft[]) => { live.current = f(live.current); setDrafts(live.current) }
  const patch = (key: number, p: Partial<Draft>) => change((l) => l.map((d) => (d.key === key ? { ...d, ...p } : d)))
  const alive = (key: number) => live.current.some((d) => d.key === key)
  const valueOf = (key: number) => (people.getFieldValue(String(key)) ?? {}) as Partial<Row>

  useEffect(() => { if (!open) { live.current.forEach((d) => d.url && URL.revokeObjectURL(d.url)); live.current = []; setDrafts([]); setShown([]) } }, [open])

  // Chỉ điền ô còn trống: người khai có thể đã gõ trong lúc máy đọc
  const fill = (key: number, r: Partial<Record<keyof FwMrz, unknown>>) => {
    const old = valueOf(key)
    const s = (k: keyof FwMrz) => (r[k] as string | undefined) || undefined
    people.setFieldValue(String(key), {
      ...old, fullName: old.fullName || s('fullName'), passportNo: old.passportNo || s('passportNo'), dob: old.dob ?? day(s('dob')) ?? undefined,
      passportExpiry: old.passportExpiry ?? day(s('passportExpiry')), nationality: old.nationality || s('nationality'), sex: old.sex ?? s('sex'),
    })
  }
  /** Người trong Excel còn thiếu ảnh và có số hộ chiếu này. */
  const waiting = (no?: string | null) => (plain(no).length < 5 ? undefined : live.current.find((d) => d.excel && !d.file && plain(valueOf(d.key).passportNo) === plain(no)))
  /** Ảnh này là của một người trong Excel: chuyển ảnh sang người đó, bỏ thẻ tạm. Trả về người đó. */
  const move = (d: Draft, no?: string | null) => {
    const to = d.excel ? undefined : waiting(no)
    if (!to) return undefined
    change((l) => l.filter((x) => x.key !== d.key).map((x) => (x.key === to.key ? { ...x, file: d.file, url: d.url, state: 'check', error: undefined } : x)))
    return to.key
  }
  /** So Excel với hai dòng mã trên ảnh: Excel hay gõ nhầm, nên chỉ ra chỗ khác chứ không tự sửa. */
  const compare = (key: number, r: FwMrz) => {
    const v = valueOf(key)
    const bad: string[] = []
    if (r.passportNo && plain(v.passportNo) !== plain(r.passportNo)) bad.push(`${t('fw.passportNo')} ${r.passportNo}`)
    if (r.fullName && plain(v.fullName) !== plain(r.fullName)) bad.push(`${t('fw.name')} ${r.fullName}`)
    if (r.dob && iso(v.dob) !== iso(day(r.dob))) bad.push(`${t('fw.dob')} ${fmt(r.dob)}`)
    if (r.passportExpiry && iso(v.passportExpiry) !== iso(day(r.passportExpiry))) bad.push(`${t('fw.passportExpiry')} ${fmt(r.passportExpiry)}`)
    patch(key, { state: r.checked && !bad.length ? 'ok' : 'check', differ: bad })
  }
  /** Hai dòng mã mờ hoặc bị che: nhờ AI đọc phần chữ trên trang hộ chiếu, chạy nền, người khai vẫn gõ được. */
  const askAi = async (d: Draft, partly: boolean) => {
    patch(d.key, { state: 'ai' })
    let got = false
    try {
      const key = await api.startRead('passport', d.file!)
      for (let i = 0; i < 200 && alive(d.key); i++) {
        const r = await api.readResult(key)
        if (r.state === 'reading') { await new Promise((ok) => setTimeout(ok, 3000)); continue }
        got = Object.keys(r.fields).length > 0
        if (got && alive(d.key)) { if (move(d, r.fields.passportNo) !== undefined) return; fill(d.key, r.fields) }
        break
      }
    } catch { /* AI chỉ hỗ trợ thêm: lỗi thì nhập tay */ }
    patch(d.key, { state: partly || got ? 'check' : 'no' })
  }

  /** Đọc lần lượt từng ảnh để không làm nghẽn dịch vụ đọc chữ. */
  const readAll = async (list: Draft[]) => {
    for (const d of list) {
      if (!alive(d.key)) continue
      if (!canRead) { if (!d.excel && canAi) void askAi(d, false); continue }
      const r = await api.readPassport(d.file!).catch(() => null)
      const now = live.current.find((x) => x.key === d.key)
      if (!now || now.file !== d.file) continue   // đã bỏ hoặc đã thay ảnh khác trong lúc đọc
      const key = d.excel ? d.key : move(d, r?.passportNo)
      if (key !== undefined) { if (r) { fill(key, r); compare(key, r) } else patch(key, { state: 'check' }); continue }
      if (r) fill(d.key, r)
      if (!r?.checked && canAi) void askAi(d, !!r)
      else patch(d.key, { state: r ? (r.checked ? 'ok' : 'check') : 'no' })
    }
  }
  const attach = (key: number, file: File): Draft => {
    const old = live.current.find((d) => d.key === key)!
    if (old.url) URL.revokeObjectURL(old.url)
    const next: Draft = { ...old, file, url: URL.createObjectURL(file), state: canRead ? 'reading' : 'check', differ: undefined, error: undefined }
    change((l) => l.map((d) => (d.key === key ? next : d)))
    return next
  }
  const pick = async (files: File[]) => {
    const todo: Draft[] = []
    for (const file of files) {
      // Tên file có số hộ chiếu thì ghép luôn, không phải chờ đọc ảnh
      const named = live.current.find((d) => { const no = plain(valueOf(d.key).passportNo); return d.excel && !d.file && no.length >= 6 && plain(file.name).includes(no) })
      if (named) { todo.push(attach(named.key, file)); continue }
      const d: Draft = { key: ++seq.current, excel: false, file, url: URL.createObjectURL(file), state: canRead ? 'reading' : canAi ? 'ai' : 'no' }
      change((l) => [...l, d])
      todo.push(d)
    }
    await readAll(todo)
  }
  const importExcel = async (file: File) => {
    setLoading(true)
    try {
      const rows = await api.readList(file)
      const have = new Set(live.current.filter((d) => d.excel).map((d) => plain(valueOf(d.key).passportNo)).filter(Boolean))
      const unfinished: number[] = []
      let added = 0
      for (const r of rows) {
        const no = plain(r.passportNo)
        if (no && have.has(no)) continue   // nhập lại cùng file, hoặc trùng dòng
        if (no) have.add(no)
        const key = ++seq.current
        people.setFieldValue(String(key), {
          fullName: r.fullName ?? undefined, passportNo: r.passportNo ?? undefined, dob: day(r.dob) ?? undefined, passportExpiry: day(r.passportExpiry), nationality: r.nationality ?? undefined, sex: r.sex ?? undefined,
          visaKind: r.visaKind ?? undefined, planDate: day(r.planDate) ?? undefined, planGate: r.planGate ?? undefined, planExitDate: day(r.planExitDate),
        })
        if (!r.fullName || !r.passportNo || !r.dob || !r.visaKind || !r.planDate || !r.planGate) unfinished.push(key)
        change((l) => [...l, { key, excel: true, file: null, url: '', state: 'wait' }])
        added++
      }
      setShown((l) => [...l, ...unfinished])
      // Ảnh đã chọn trước khi nhập Excel
      for (const d of live.current.filter((x) => !x.excel && x.state !== 'reading' && x.state !== 'ai')) move(d, valueOf(d.key).passportNo)
      if (added > 0) toast.success(t('fw.xls.done', { n: added }))
      else toast.warning(t('fw.xls.again'))
    } catch (e) { toast.error(errorText(t, e)) } finally { setLoading(false) }
  }
  const drop = (d: Draft) => { if (d.url) URL.revokeObjectURL(d.url); change((l) => l.filter((x) => x.key !== d.key)) }

  const listed = drafts.filter((d) => d.excel), single = drafts.filter((d) => !d.excel)
  const noPhoto = listed.filter((d) => !d.file).length
  const needTrip = single.length > 0 || listed.length === 0   // người từ Excel đã có ngày, cửa khẩu riêng

  const submit = async () => {
    const v = await Promise.all([trip.validateFields(), people.validateFields()]).catch(() => null)
    if (!v) {
      const bad = people.getFieldsError().filter((f) => f.errors.length).map((f) => Number(f.name[0]))
      setShown((l) => [...new Set([...l, ...bad])])
      toast.warning(t('fw.xls.fixRed'))
      return
    }
    if (noPhoto > 0) { toast.warning(t('fw.xls.missing', { n: noPhoto })); return }
    setSending(true)
    let ok = 0
    const total = drafts.length
    for (const d of drafts) {
      const p = v[1][String(d.key)]
      try { await api.create(toInput(p, d.excel ? { ...(p as Row & Trip), contractorId: v[0].contractorId } : v[0]), d.file!); drop(d); ok++ } catch (e) { patch(d.key, { error: errorText(t, e) }) }
    }
    setSending(false)
    if (ok > 0) onDone()
    if (ok === total) { toast.success(t('fw.sent')); onClose() } else toast.warning(t('fw.partial', { ok, left: total - ok }))
  }

  return (
    <AppModal open={open} onClose={onClose} size="lg" icon={<UserAddOutlined />} title={t('fw.addTitle')} onOk={submit} okText={t('fw.submitN', { n: drafts.length })} cancelText={t('fw.cancel')}
      okLoading={sending} okDisabled={drafts.length === 0 || drafts.some((d) => d.state === 'reading')}>
      <h3 className="fw-h"><span className="fw-no">1</span>{t('fw.passportTitle')}</h3>
      <p className="cell-muted">{t('fw.addHint')}</p>
      <DropBox multiple onPick={(f) => void pick(f)} label={<><b>{t('fw.pickPassports')}</b><br />{t('fw.drop')}</>} />
      <div className="fw-xls">
        <span>{t('fw.xls.hint')}</span>
        <PickFile icon={<FileExcelOutlined />} accept=".xlsx" loading={loading} onPick={([f]) => void importExcel(f)}>{t('fw.xls.pick')}</PickFile>
        <Button type="link" icon={<DownloadOutlined />} onClick={() => void api.listTemplate().catch(() => toast.error(t('fw.err.generic')))}>{t('fw.xls.template')}</Button>
      </div>
      {noPhoto > 0 && <Alert type="warning" showIcon style={{ marginTop: 12 }} title={t('fw.xls.missing', { n: noPhoto })} />}
      <Form form={people} layout="vertical" component={false}>
        {listed.map((d) => (
          <ExcelRow key={d.key} d={d} form={people} open={shown.includes(d.key)} onToggle={() => setShown((l) => (l.includes(d.key) ? l.filter((x) => x !== d.key) : [...l, d.key]))}
            onPhoto={(f) => void readAll([attach(d.key, f)])} onDrop={() => drop(d)} />
        ))}
        {single.map((d) => (
          <div key={d.key} className="fw-draft">
            <div className="fw-draft-photo"><Photo file={d.file!} url={d.url} /></div>
            <div className="fw-draft-main">
              <div className="fw-draft-head">
                {d.state === 'reading' || d.state === 'ai' ? <span role="status"><Spin size="small" /> {t(d.state === 'ai' ? 'fw.ai.reading' : 'fw.reading')}</span> : <span className={d.state === 'ok' ? 'cell-muted' : 'fw-warn'}>{t(`fw.${d.state === 'ok' ? 'readOk' : d.state === 'check' ? 'readCheck' : 'readNo'}`)}</span>}
                <Button type="text" danger icon={<DeleteOutlined />} onClick={() => drop(d)}>{t('fw.remove')}</Button>
              </div>
              {d.error && <Alert type="error" showIcon title={d.error} style={{ marginBottom: 8 }} />}
              <PersonFields scope={String(d.key)} />
            </div>
          </div>
        ))}
      </Form>
      {(needTrip || contractors) && <h3 className="fw-h"><span className="fw-no">2</span>{t(!needTrip ? 'fw.contractor' : listed.length ? 'fw.xls.tripRest' : 'fw.tripTitle')}</h3>}
      <Form form={trip} layout="vertical" initialValues={{ visaKind: 'DN1' }}>{contractors && <ContractorField contractors={contractors} />}{needTrip && <TripFields />}</Form>
    </AppModal>
  )
}

export type PersonHint = Partial<Record<'fullName' | 'passportNo' | 'dob' | 'passportExpiry', string>>

/** Sửa thông tin một người đã khai. suggest: giá trị AI đọc từ ảnh hộ chiếu, điền sẵn để người dùng xem rồi lưu. */
export function EditPersonModal({ api, entry, suggest, open, onClose, onDone }: { api: FwApi; entry: FwEntry; suggest?: PersonHint; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [form] = Form.useForm<Person & Trip>()
  useEffect(() => {
    if (open) form.setFieldsValue({
      fullName: suggest?.fullName ?? entry.fullName, passportNo: suggest?.passportNo ?? entry.passportNo, dob: dayjs(suggest?.dob ?? entry.dob), passportExpiry: day(suggest?.passportExpiry ?? entry.passportExpiry), nationality: entry.nationality ?? undefined, sex: entry.sex ?? undefined,
      visaKind: entry.visaKind, planDate: day(entry.planDate) ?? undefined, planGate: entry.planGate ?? undefined, planExitDate: day(entry.planExitDate),
    })
  }, [open, entry, suggest, form])
  const save = async () => {
    const v = await form.validateFields().catch(() => null)
    if (!v) return
    setBusy(true)
    try { await api.update(entry.id, toInput(v, v)); toast.success(t('fw.saved')); onClose() } catch (e) { toast.error(errorText(t, e)) } finally { setBusy(false); onDone() }
  }
  return (
    <AppModal open={open} onClose={onClose} title={t('fw.edit')} subtitle={entry.fullName} onOk={save} okText={t('fw.save')} cancelText={t('fw.cancel')} okLoading={busy}>
      <Form form={form} layout="vertical"><PersonFields /><TripFields /></Form>
    </AppModal>
  )
}
