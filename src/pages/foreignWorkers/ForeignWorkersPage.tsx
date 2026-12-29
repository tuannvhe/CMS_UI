import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Alert, Avatar, Button, DatePicker, Form, Input, Popconfirm, Segmented, Select, Space, Switch, Tabs } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { BellOutlined, DeleteOutlined, FileExcelOutlined, FilePdfOutlined, IdcardOutlined, PictureOutlined, PlusOutlined, RocketOutlined, TeamOutlined, UndoOutlined } from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { fwHr, type FwAlert, type FwContractor, type FwContractorInput, type FwDeleted, type FwEntry } from '../../api/foreignWorkers'
import { useAuth } from '../../auth/AuthContext'
import { AppModal } from '../../components/AppModal'
import { DataTable, MiniTable } from '../../components/DataTable'
import { PageBanner } from '../../components/PageBanner'
import { SearchBox } from '../../components/SearchBox'
import { useToast } from '../../hooks/useToast'
import { foldText } from '../../utils/search'
import { AddPeopleModal } from './AddPeopleModal'
import { EntryModal } from './EntryModal'
import { GroupFlightModal } from './GroupFlightModal'
import { ResidenceTab, residenceTodo } from './ResidenceTab'
import { DATE, DropBox, DueText, errorText, fmt, isComing, isInside, needsAction, NextAction, TripTag } from './fwShared'

type View = 'all' | 'coming' | 'inside' | 'out' | 'todo' | 'letter' | 'review' | 'res' | 'visa'
const VIEW: Record<View, (e: FwEntry) => boolean> = {
  all: () => true, coming: isComing, inside: isInside, out: (e) => e.stage === 'out', todo: (e) => needsAction(e, true),
  letter: (e) => e.alerts.includes('letter_wait'), review: (e) => e.stage === 'review' && !e.returnNote,
  res: (e) => ['res_due', 'res_late', 'res_wait', 'res_over', 'res_soon'].some((a) => e.alerts.includes(a as FwAlert)), visa: (e) => e.alerts.includes('visa_over') || e.alerts.includes('visa_soon'),
}
// Ngày dùng để lọc, đúng ngày đang hiện ở cột cùng tên. Người đã về không còn hạn được ở
const DATE_OF = { entry: (e: FwEntry) => e.entryDate ?? e.flightDate ?? e.planDate, exit: (e: FwEntry) => e.planExitDate, due: (e: FwEntry) => (e.stage === 'out' ? null : e.dueDate) }
type DateKind = keyof typeof DATE_OF
const TILES: { key: View; color: string }[] = [{ key: 'todo', color: '#B54708' }, { key: 'letter', color: '#175CD3' }, { key: 'review', color: '#B54708' }, { key: 'res', color: '#854A0E' }, { key: 'visa', color: '#D92D20' }]

/** Màn nhân sự: người nước ngoài của mọi nhà thầu, từ lúc khai tới lúc xuất cảnh. */
export default function ForeignWorkersPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()   // ?id= từ chuông thông báo mở thẳng hồ sơ
  const openId = Number(params.get('id')) || null
  const setOpen = (id: number | null) => setParams(id ? { id: String(id) } : {}, { replace: true })
  const [tab, setTab] = useState<'people' | 'residence'>('people')
  const [view, setView] = useState<View>('all')
  const [contractor, setContractor] = useState<number>()
  const [dateKind, setDateKind] = useState<DateKind>('entry')
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null)
  const [search, setSearch] = useState('')
  const [ticked, setPicked] = useState<number[]>([])
  const [modal, setModal] = useState<'add' | 'letter' | 'flight' | 'contractors' | 'recipients' | 'deleted' | null>(null)
  const [saving, setSaving] = useState(false)

  const list = useQuery({ queryKey: ['fw', 'hr', 'list'], queryFn: fwHr.list })
  const contractors = useQuery({ queryKey: ['fw', 'hr', 'contractors'], queryFn: fwHr.contractors })
  const all = useMemo(() => list.data?.rows ?? [], [list.data])
  const rows = useMemo(() => {
    const q = foldText(search.trim())
    const [from, to] = [range?.[0]?.format('YYYY-MM-DD'), range?.[1]?.format('YYYY-MM-DD')]
    const inRange = (e: FwEntry) => { if (!from && !to) return true; const d = DATE_OF[dateKind](e)?.slice(0, 10); return !!d && (!from || d >= from) && (!to || d <= to) }
    return all.filter((e) => VIEW[view](e) && inRange(e) && (!contractor || e.contractorId === contractor) && (!q || foldText(`${e.fullName} ${e.passportNo} ${e.resAddress ?? ''}`).includes(q)))
  }, [all, view, contractor, search, dateKind, range])
  const refresh = () => void qc.invalidateQueries({ queryKey: ['fw', 'hr'] })
  const count = (f: (e: FwEntry) => boolean) => all.filter(f).length
  const chosen = all.filter((e) => ticked.includes(e.id))   // người vừa bị xoá thì tự bỏ khỏi phần đang chọn
  const picked = chosen.map((e) => e.id)
  const lettersOk = chosen.length > 0 && chosen.every((e) => e.visaKind === 'DN1' && e.isOpen)
  const get = async (f: () => Promise<unknown>) => { setSaving(true); try { await f() } catch { toast.error(t('fw.err.generic')) } finally { setSaving(false) } }

  // Vừa màn hình 1366 không phải kéo ngang; chi tiết còn lại nằm trong hồ sơ và file Excel
  const columns: ColumnsType<FwEntry> = [
    { title: t('fw.name'), dataIndex: 'fullName', width: 140, sorter: (a, b) => a.fullName.localeCompare(b.fullName), render: (v: string, e) => <div><b>{v}</b><TripTag entry={e} /><div className="cell-muted">{e.passportNo}</div></div> },
    { title: t('fw.dob'), dataIndex: 'dob', width: 100, sorter: (a, b) => a.dob.localeCompare(b.dob), render: (v: string) => fmt(v) },
    { title: t('fw.contractor'), dataIndex: 'contractorName', width: 125, render: (v: string, e) => <div>{v}<div className="cell-muted">{e.visaType ?? (e.visaKind === 'EVISA' ? 'E-Visa' : e.visaKind === 'OTHER' ? t('fw.kind.OTHER') : e.visaKind)}</div></div> },
    { title: t('fw.nextCol'), dataIndex: 'stage', width: 200, sorter: (a, b) => Number(needsAction(b, true)) - Number(needsAction(a, true)), render: (_: unknown, e) => <div className="fw-stack"><NextAction entry={e} isHr /><span className="cell-muted">{t(e.stage === 'review' && e.returnNote ? 'fw.log.return' : `fw.stage.${e.stage}`)}</span></div> },
    { title: t('fw.arrive'), key: 'entryDate', width: 112, sorter: (a, b) => (a.entryDate ?? a.flightDate ?? a.planDate ?? '').localeCompare(b.entryDate ?? b.flightDate ?? b.planDate ?? ''),
      render: (_: unknown, e) => (e.entryDate ? <div>{fmt(e.entryDate)}<div className="cell-muted">{e.entryGate}</div></div> : <div>{fmt(e.flightDate ?? e.planDate)}<div className="cell-muted">{[t('fw.planned'), e.flightTime, e.flightNo].filter(Boolean).join(' · ')}</div></div>) },
    { title: t('fw.planExit'), dataIndex: 'planExitDate', width: 115, sorter: (a, b) => (a.planExitDate ?? '9999').localeCompare(b.planExitDate ?? '9999'), render: (v: string | null) => fmt(v) || <span className="cell-muted">–</span> },
    { title: t('fw.due'), dataIndex: 'dueDate', width: 115, sorter: (a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'), render: (_: unknown, e) => (e.stage === 'out' ? <span className="cell-muted">{t('fw.stage.out')} {fmt(e.exitDate)}</span> : <DueText entry={e} />) },
    { title: t('fw.residence'), dataIndex: 'resAddress', width: 125, ellipsis: true, render: (v: string | null, e) => (v ? <>{v}{e.isOpen && e.resTo && <div className="cell-muted">{t('fw.resUntil', { d: fmt(e.resTo) })}</div>}</> : <span className="cell-muted">–</span>) },
  ]

  return (
    <div>
      <PageBanner avatar={<Avatar size={64} icon={<IdcardOutlined />} />} title={t('fw.title')} subtitle={t('fw.sub')} extra={(
        <div className="fw-act">
          {user?.isAdmin && <Button icon={<UndoOutlined />} onClick={() => setModal('deleted')}>{t('fw.del.list')}</Button>}
          <Button icon={<TeamOutlined />} onClick={() => setModal('contractors')}>{t('fw.contractors')}</Button>
          <Button icon={<BellOutlined />} onClick={() => setModal('recipients')}>{t('fw.recipients')}</Button>
        </div>
      )} />
      <Tabs activeKey={tab} onChange={(k) => setTab(k as typeof tab)} items={[
        { key: 'people', label: t('fw.tab.people') },
        { key: 'residence', label: `${t('fw.tab.residence')}${residenceTodo(all, true) ? ` (${residenceTodo(all, true)})` : ''}` },
      ]} />
      {list.isError && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={errorText(t, list.error)} />}
      {tab === 'residence' && <ResidenceTab api={fwHr} rows={all} isHr loading={list.isLoading} residenceDays={list.data?.residenceDays ?? 3} onOpen={setOpen} />}
      {tab === 'people' && <><div className="fw-tiles">
        {TILES.map((x) => (
          <button type="button" key={x.key} aria-pressed={view === x.key} title={t('fw.clickTile')} style={{ ['--tile' as string]: x.color }} onClick={() => setView(view === x.key ? 'all' : x.key)}>
            <span>{t(x.key === 'todo' ? 'fw.filter.todo' : `fw.tile.${x.key}`)}</span><b className={count(VIEW[x.key]) ? '' : 'zero'}>{count(VIEW[x.key])}</b>
          </button>
        ))}
      </div>
      <DataTable<FwEntry>
        rowKey="id" loading={list.isLoading} columns={columns} dataSource={rows} scroll={{ x: 1030 }} pagination={{ pageSize: 50, showSizeChanger: true, pageSizeOptions: [20, 50, 100] }}
        onRow={(e) => ({ onClick: () => setOpen(e.id), style: { cursor: 'pointer' } })}
        rowSelection={{ selectedRowKeys: picked, onChange: (k) => setPicked(k as number[]), preserveSelectedRowKeys: true }}
        toolbar={(
          <>
            <div className="dt-row">
              <Segmented<View> value={view} onChange={setView} options={(['all', 'coming', 'inside', 'out'] as const).map((v) => ({ value: v, label: `${t(`fw.filter.${v}`)} (${count(VIEW[v])})` }))} />
              <SearchBox allowClear style={{ width: 190 }} placeholder={t('fw.search')} onSearch={setSearch} />
              <Select allowClear style={{ width: 140 }} placeholder={t('fw.contractor')} aria-label={t('fw.contractor')} value={contractor} onChange={setContractor} options={(contractors.data ?? []).map((c) => ({ value: c.id, label: c.name }))} />
              <Space.Compact>
                <Select<DateKind> style={{ width: 160 }} aria-label={t('fw.dateBy')} value={dateKind} onChange={setDateKind} options={[{ value: 'entry', label: t('fw.arrive') }, { value: 'exit', label: t('fw.planExit') }, { value: 'due', label: t('fw.due') }]} />
                <DatePicker.RangePicker style={{ width: 250 }} format={DATE} allowEmpty={[true, true]} value={range} onChange={setRange} placeholder={[t('fw.dateFrom'), t('fw.dateTo')]} />
              </Space.Compact>
              <Button icon={<FileExcelOutlined />} loading={saving} disabled={rows.length === 0} onClick={() => get(() => fwHr.exportExcel(picked.length ? picked : rows.map((e) => e.id)))}>{t('fw.excel')}</Button>
              <Button type="primary" icon={<PlusOutlined />} disabled={!list.data} onClick={() => setModal('add')}>{t('fw.add')}</Button>
            </div>
            {picked.length > 0 && (
              <div className="fw-bulk" role="status">
                <b>{t('fw.chosen', { n: picked.length })}</b>
                <Button type="primary" icon={<FilePdfOutlined />} onClick={() => (lettersOk ? setModal('letter') : toast.warning(t('fw.letterOnly')))}>{t('fw.letterN', { n: picked.length })}</Button>
                <Button icon={<RocketOutlined />} onClick={() => (chosen.every(isComing) ? setModal('flight') : toast.warning(t('fw.group.only')))}>{t('fw.group.n', { n: picked.length })}</Button>
                <Button icon={<PictureOutlined />} loading={saving} disabled={picked.length > 50} onClick={() => get(() => fwHr.photos(picked))}>{t('fw.photosN', { n: picked.length })}</Button>
                <Button type="text" onClick={() => setPicked([])}>{t('fw.clear')}</Button>
              </div>
            )}
          </>
        )}
      /></>}
      <AddPeopleModal api={fwHr} open={modal === 'add'} canRead={!!list.data?.canRead} canAi={!!list.data?.canAi} contractors={contractors.data ?? []} onClose={() => setModal(null)} onDone={refresh} />
      <LetterModal people={chosen} open={modal === 'letter'} onClose={() => setModal(null)} onDone={() => { setPicked([]); refresh() }} />
      <GroupFlightModal api={fwHr} people={chosen} open={modal === 'flight'} onClose={() => setModal(null)} onDone={() => { setPicked([]); refresh() }} />
      <ContractorsModal open={modal === 'contractors'} rows={contractors.data ?? []} onClose={() => setModal(null)} onChanged={refresh} />
      <DeletedModal open={modal === 'deleted'} onClose={() => setModal(null)} onDone={refresh} />
      <RecipientsModal open={modal === 'recipients'} onClose={() => setModal(null)} />
      <EntryModal onGo={setOpen} api={fwHr} id={openId} isHr residenceDays={list.data?.residenceDays ?? 3} extendMonths={list.data?.extendMonths ?? 1} startAt={tab === 'residence' ? 'residence' : undefined} onClose={() => setOpen(null)} />
    </div>
  )
}

/** Chỉ quản trị thấy: hồ sơ nhân sự hoặc nhà thầu đã xoá, đưa về đúng bước lúc xoá. */
function DeletedModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [busy, setBusy] = useState<number | null>(null)
  const q = useQuery({ queryKey: ['fw', 'hr', 'deleted'], queryFn: fwHr.deleted, enabled: open, staleTime: 0 })
  const restore = async (id: number) => {
    setBusy(id)
    try { await fwHr.restore(id); toast.success(t('fw.del.restored')); onDone() } catch (x) { toast.error(errorText(t, x)); void q.refetch() } finally { setBusy(null) }
  }
  return (
    <AppModal open={open} onClose={onClose} size="lg" icon={<UndoOutlined />} title={t('fw.del.list')}>
      {q.isError && <Alert type="error" showIcon style={{ marginBottom: 12 }} title={errorText(t, q.error)} />}
      <MiniTable<FwDeleted> rowKey="id" loading={q.isLoading} dataSource={q.data ?? []} pagination={{ pageSize: 10, hideOnSinglePage: true }} scroll={{ x: 640 }} locale={{ emptyText: t('fw.del.none') }} columns={[
        { title: t('fw.name'), dataIndex: 'fullName', render: (v: string, e) => <div><b>{v}</b><div className="cell-muted">{e.passportNo}</div></div> },
        { title: t('fw.contractor'), dataIndex: 'contractorName', render: (v: string, e) => <div>{v}<div className="cell-muted">{t(`fw.stage.${e.stage}`)}</div></div> },
        { title: t('fw.del.by'), dataIndex: 'deletedBy', render: (v: string, e) => <div>{v.replace(/^ctr:/, '')}<div className="cell-muted">{dayjs(e.deletedAt).format('DD/MM/YYYY HH:mm')}</div></div> },
        { key: 'act', width: 130, render: (_: unknown, e) => <Popconfirm title={t('fw.del.ask')} okText={t('fw.yes')} cancelText={t('fw.close')} onConfirm={() => restore(e.id)}><Button size="small" icon={<UndoOutlined />} loading={busy === e.id}>{t('fw.del.restore')}</Button></Popconfirm> },
      ]} />
    </AppModal>
  )
}

function LetterModal({ people, open, onClose, onDone }: { people: FwEntry[]; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const close = () => { setFile(null); onClose() }
  const send = async () => {
    setBusy(true)
    try { await fwHr.letters(people.map((p) => p.id), file!); toast.success(t('fw.sent')); close() } catch (e) { toast.error(errorText(t, e)) } finally { setBusy(false); onDone() }
  }
  return (
    <AppModal open={open} onClose={close} size="sm" icon={<FilePdfOutlined />} title={t('fw.letterTitle', { n: people.length })} onOk={send} okText={t('fw.send')} cancelText={t('fw.cancel')} okDisabled={!file} okLoading={busy}>
      <p>{t('fw.letterHint')}</p>
      <DropBox onPick={([f]) => setFile(f)} label={file ? <b>{file.name}</b> : t('fw.drop')} />
      <ul className="fw-names">{people.map((p) => <li key={p.id}>{p.fullName} <span className="cell-muted">{p.contractorName}</span></li>)}</ul>
    </AppModal>
  )
}

/** Mật khẩu ngẫu nhiên dễ đọc qua điện thoại: bỏ các ký tự dễ nhầm (0/o, 1/l). */
function newPassword() {
  const abc = 'abcdefghjkmnpqrstuvwxyz', num = '23456789'
  const r = crypto.getRandomValues(new Uint32Array(12))
  return [...r].map((n, i) => (i % 4 === 3 ? num[n % num.length] : abc[n % abc.length])).join('')
}

function ContractorsModal({ open, rows, onClose, onChanged }: { open: boolean; rows: FwContractor[]; onClose: () => void; onChanged: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [editing, setEditing] = useState<FwContractor | 'new' | null>(null)
  const [busy, setBusy] = useState(false)
  const [form] = Form.useForm<FwContractorInput>()
  const link = `${window.location.origin}/contractor`
  const edit = (c: FwContractor | 'new') => {
    form.resetFields()
    form.setFieldsValue(c === 'new' ? { password: newPassword() } : { name: c.name, contactName: c.contactName ?? '', phone: c.phone ?? '', email: c.email ?? '', note: c.note ?? '', username: c.username, password: '' })
    setEditing(c)
  }
  const act = async (f: () => Promise<unknown>) => { setBusy(true); try { await f(); toast.success(t('fw.saved')); return true } catch (e) { toast.error(errorText(t, e)); return false } finally { setBusy(false); onChanged() } }
  const save = async () => {
    const v = await form.validateFields().catch(() => null)
    if (v && await act(() => (editing === 'new' ? fwHr.addContractor(v) : fwHr.updateContractor((editing as FwContractor).id, v)))) setEditing(null)
  }
  const req = { required: true, whitespace: true, message: t('fw.required') }
  return (
    <>
      <AppModal open={open} onClose={onClose} size="lg" icon={<TeamOutlined />} title={t('fw.contractors')}>
        <div className="fw-act" style={{ marginBottom: 12 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => edit('new')}>{t('fw.ctrAdd')}</Button>
          <span className="cell-muted">{t('fw.portalLink')}: <b>{link}</b></span>
          <Button size="small" onClick={() => void navigator.clipboard?.writeText(link).then(() => toast.success(t('fw.copied')))}>{t('fw.copy')}</Button>
        </div>
        <MiniTable<FwContractor> rowKey="id" columnFilters={false} dataSource={rows} scroll={{ x: 700 }} columns={[
          { title: t('fw.ctrName'), dataIndex: 'name', render: (v: string, c) => <div><b>{v}</b><div className="cell-muted">{[c.contactName, c.phone, c.email].filter(Boolean).join(' · ')}</div></div> },
          { title: t('fw.username'), dataIndex: 'username', width: 130 },
          { title: t('fw.lastLogin'), dataIndex: 'lastLoginAt', width: 140, render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY HH:mm') : '–') },
          { title: t('fw.active'), dataIndex: 'active', width: 90, render: (v: boolean, c) => <Switch size="small" checked={v} loading={busy} aria-label={t('fw.active')} onChange={(x) => void act(() => fwHr.setActive(c.id, x))} /> },
          { title: '', key: 'x', width: 70, render: (_: unknown, c) => <Button onClick={() => edit(c)}>{t('fw.edit')}</Button> },
        ]} />
      </AppModal>
      <AppModal open={editing !== null} onClose={() => setEditing(null)} title={t(editing === 'new' ? 'fw.ctrAdd' : 'fw.ctrEdit')} onOk={save} okText={t('fw.save')} cancelText={t('fw.cancel')} okLoading={busy}>
        <Form form={form} layout="vertical" autoComplete="off">
          <div className="fw-grid">
            <Form.Item name="name" label={t('fw.ctrName')} rules={[req]}><Input maxLength={200} /></Form.Item>
            <Form.Item name="contactName" label={t('fw.contact')}><Input maxLength={100} /></Form.Item>
            <Form.Item name="phone" label={t('fw.phone')}><Input maxLength={50} /></Form.Item>
            <Form.Item name="email" label={t('fw.email')} rules={[{ type: 'email', message: t('fw.err.invalid_input', { detail: 'email' }) }]}><Input maxLength={200} /></Form.Item>
            <Form.Item name="username" label={t('fw.username')} rules={[req, { pattern: /^[A-Za-z0-9][A-Za-z0-9._-]{2,49}$/, message: 'a-z 0-9 . _ - (3–50)' }]}><Input maxLength={50} autoComplete="off" /></Form.Item>
            <Form.Item name="password" style={{ gridColumn: '1 / -1' }} label={t(editing === 'new' ? 'fw.password' : 'fw.newPassword')} extra={editing === 'new' ? t('fw.passwordNote') : t('fw.keepPassword')} rules={editing === 'new' ? [req] : []}>
              <Input maxLength={100} autoComplete="off" addonAfter={<a role="button" onClick={() => form.setFieldValue('password', newPassword())}>{t('fw.gen')}</a>} />
            </Form.Item>
          </div>
          <Form.Item name="note" label={t('fw.note')}><Input.TextArea rows={2} maxLength={500} /></Form.Item>
        </Form>
      </AppModal>
    </>
  )
}

function RecipientsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [code, setCode] = useState('')
  const q = useQuery({ queryKey: ['fw', 'hr', 'recipients'], queryFn: fwHr.recipients, enabled: open })
  const zalo = useQuery({ queryKey: ['fw', 'hr', 'zalo'], queryFn: fwHr.zalo, enabled: open })
  const act = async (f: () => Promise<unknown>) => { try { await f(); setCode(''); await Promise.all([q.refetch(), zalo.refetch()]) } catch (e) { toast.error(errorText(t, e)) } }
  return (
    <AppModal open={open} onClose={onClose} size="sm" icon={<BellOutlined />} title={t('fw.recipients')}>
      <p className="cell-muted">{t('fw.rcHint')}</p>
      <div className="fw-act" style={{ marginBottom: 12 }}>
        <Input style={{ width: 200 }} maxLength={50} value={code} placeholder={t('fw.rcPh')} aria-label={t('fw.rcPh')} onChange={(e) => setCode(e.target.value)} onPressEnter={() => code.trim() && void act(() => fwHr.addRecipient(code.trim()))} />
        <Button type="primary" disabled={!code.trim()} onClick={() => void act(() => fwHr.addRecipient(code.trim()))}>{t('fw.rcAdd')}</Button>
      </div>
      {q.data?.length === 0 && <p>{t('fw.rcEmpty')}</p>}
      <ul className="fw-names">{q.data?.map((r) => (
        <li key={r.userId}><b>{r.fullName ?? r.userId}</b> <span className="cell-muted">{r.userId} · {r.email ?? t('fw.noEmail')}</span>
          <Button type="text" danger icon={<DeleteOutlined />} aria-label={t('fw.remove')} onClick={() => void act(() => fwHr.removeRecipient(r.userId))} /></li>
      ))}</ul>
      <h3 className="fw-h" style={{ marginTop: 20 }}>{t('fw.zalo.title')}</h3>
      <p className="cell-muted">{t('fw.zalo.hint')}</p>
      {zalo.data && !zalo.data.configured && <Alert type="warning" showIcon title={t('fw.zalo.off')} style={{ marginBottom: 8 }} />}
      {zalo.data?.places.length === 0 && <p>{t('fw.zalo.empty')}</p>}
      <ul className="fw-names">{zalo.data?.places.map((p) => (
        <li key={p.id} className="fw-zalo"><span><b>{p.name}</b> <span className="cell-muted">{p.dept}</span></span>
          <Switch checked={p.on} aria-label={p.name} onChange={(on) => void act(() => fwHr.setZalo(p.id, on))} /></li>
      ))}</ul>
    </AppModal>
  )
}
