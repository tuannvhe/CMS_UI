import { useMemo, useState } from 'react'
import { Alert, Button, Input, Popconfirm, Segmented, Select, Space, Tabs, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { BellOutlined, DownloadOutlined, TeamOutlined, UserAddOutlined, WarningOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { march, type MarchEvent, type MarchMember, type MarchPersonPick } from '../../api/march'
import { AppModal } from '../../components/AppModal'
import { DataTable } from '../../components/DataTable'
import { SearchBox } from '../../components/SearchBox'
import { useToast } from '../../hooks/useToast'
import { foldText } from '../../utils/search'
import { dateRange, marchError } from './marchShared'

/** Dòng của người đã đi đợt trước (không tính người phải đi lại và người thuộc HS): tô nền để thấy ngay. */
const warnRow = (r: { warn: boolean }) => (r.warn ? 'mc-warn-row' : '')

function Before({ p }: { p: { lastRound: string | null; mustRedo: boolean; warn: boolean } }) {
  const { t } = useTranslation()
  if (p.mustRedo) return <Tag color="red">{t('mc.m.failedBefore', { r: p.lastRound })}</Tag>
  return p.warn ? <Tag color="orange" icon={<WarningOutlined />}>{t('mc.m.wentBefore', { r: p.lastRound })}</Tag> : null
}

/** Khung cảnh báo liệt kê người đã đi rồi; chỉ nhắc, vẫn thêm được. */
function WarnList({ title, people }: { title: string; people: { personKey: string; name: string; lastRound: string | null }[] }) {
  if (!people.length) return null
  const more = people.length - 12
  return <Alert type="warning" showIcon title={title} description={people.slice(0, 12).map((p) => `${p.name} (${p.personKey}): ${p.lastRound}`).join('; ') + (more > 0 ? `; +${more}` : '')} style={{ marginBottom: 8 }} />
}

/** Người đi của một đợt: danh sách (đánh dấu không đi, xoá, nhắc đánh giá) và thêm người (chọn trong hệ thống hoặc dán mã NV). */
export function MarchMembersModal({ event, onClose }: { event: MarchEvent; onClose: () => void }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState(event.members ? 'list' : 'add')
  const q = useQuery({ queryKey: ['march', 'members', event.id], queryFn: () => march.members(event.id), retry: false })
  return (
    <AppModal open onClose={onClose} size="full" icon={<TeamOutlined />} title={event.title} subtitle={dateRange(event.startDate, event.endDate)}>
      {q.isError && <Alert type="error" showIcon title={marchError(t, q.error)} />}
      <Tabs activeKey={tab} onChange={setTab} items={[
        { key: 'list', label: t('mc.m.tabMembers', { n: event.members }), children: <MemberList event={event} rows={q.data ?? []} loading={q.isLoading} /> },
        { key: 'add', label: t('mc.m.tabAdd'), children: <AddPeople event={event} members={q.data ?? []} onAdded={() => setTab('list')} /> },
      ]} />
    </AppModal>
  )
}

function MemberList({ event, rows, loading }: { event: MarchEvent; rows: MarchMember[]; loading: boolean }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const [sel, setSel] = useState<string[]>([])
  const [show, setShow] = useState('all')
  const [search, setSearch] = useState('')
  const gone = !dayjs(event.startDate).isAfter(dayjs())
  const open = event.surveyState === 'open' && event.status === 'active'
  const done = () => { setSel([]); qc.invalidateQueries({ queryKey: ['march'] }) }
  const onError = (e: unknown) => toast.error(marchError(t, e))
  const picked = rows.filter((m) => sel.includes(m.personKey))
  const free = picked.filter((m) => !m.answeredAt).map((m) => m.personKey)   // đã gửi đánh giá thì không xoá / không chuyển sang "không đi"
  const fail = useMutation({ mutationFn: (failed: boolean) => march.setFailed(event.id, sel, failed), onSuccess: () => { toast.success(t('mc.saved')); done() }, onError })
  const mark = useMutation({ mutationFn: (absent: boolean) => march.setAbsent(event.id, absent ? free : sel, absent), onSuccess: () => { toast.success(t('mc.saved')); done() }, onError })
  const remove = useMutation({ mutationFn: () => march.removeMembers(event.id, free), onSuccess: () => { toast.success(t('mc.saved')); done() }, onError })
  const remind = useMutation({ mutationFn: () => march.remind(event.id), onSuccess: (r) => toast.success(t('mc.m.reminded', { n: r.count })), onError })
  const excel = useMutation({ mutationFn: () => march.exportRoster(event.id), onError })
  const waiting = rows.filter((m) => !m.absent && !m.answeredAt)
  const warned = rows.filter((m) => m.warn && !m.absent).length
  const noAcc = rows.filter((m) => !m.hasAccount && !m.absent).length
  const shown = useMemo(() => {
    const k = foldText(search)
    return rows.filter((m) => (show === 'all' || (show === 'absent' ? m.absent : show === 'failed' ? m.failed : !m.absent && (show === 'answered') === !!m.answeredAt)) && (!k || foldText(`${m.fullName ?? ''} ${m.personKey} ${m.department ?? ''}`).includes(k)))
  }, [rows, show, search])
  const columns: ColumnsType<MarchMember> = [
    { title: t('mc.code'), dataIndex: 'personKey', width: 120 },
    { title: t('mc.name'), dataIndex: 'fullName', render: (v: string | null, r) => <span>{v ?? r.personKey} <Before p={r} /> {!r.hasAccount && <Tag color="gold">{t('mc.m.noAccount')}</Tag>}</span> },
    { title: t('mc.dept'), dataIndex: 'department', width: 220 },
    { title: t('mc.m.status'), width: 130, render: (_: unknown, r) => r.absent ? <Tag>{t('mc.m.absent')}</Tag> : r.failed ? <Tag color="red">{t('mc.m.failed')}</Tag> : gone ? <Tag color="green">{t('mc.m.went')}</Tag> : <Tag color="blue">{t('mc.m.willGo')}</Tag> },
    { title: t('mc.m.answeredCol'), width: 190, render: (_: unknown, r) => r.answeredAt ? <Tag color="green">{t('mc.m.answered')} {dayjs(r.answeredAt).format('HH:mm DD/MM')}</Tag> : r.absent || !open ? '—' : <Tag color="red">{t('mc.m.notAnswered')}</Tag> },
  ]
  return (
    <Space orientation="vertical" size={12} style={{ width: '100%' }}>
      {noAcc > 0 && event.surveyOn && <Alert type="warning" showIcon title={t('mc.m.noAccountHint', { n: noAcc })} />}
      {warned > 0 && <Alert type="warning" showIcon title={t('mc.m.warnMembers', { n: warned })} />}
      <DataTable<MarchMember> rowKey="personKey" rowClassName={warnRow} size="small" loading={loading} columns={columns} dataSource={shown} pagination={{ pageSize: 50, showSizeChanger: false }}
        rowSelection={{ selectedRowKeys: sel, onChange: (k) => setSel(k as string[]), preserveSelectedRowKeys: true }}
        toolbar={(
          <Space wrap>
            <SearchBox allowClear placeholder={t('mc.m.search')} onSearch={setSearch} style={{ width: 240 }} />
            <Segmented value={show} onChange={setShow} options={['all', ...(event.surveyOn ? ['answered', 'notAnswered'] : []), 'absent', ...(rows.some((m) => m.failed) ? ['failed'] : [])].map((v) => ({ value: v, label: t(`mc.m.${v}`) }))} />
            {sel.length > 0
              ? <>
                  <span>{t('mc.m.selected', { n: sel.length })}</span>
                  {gone && picked.some((m) => !m.failed && !m.absent) && <Button danger loading={fail.isPending} onClick={() => fail.mutate(true)}>{t('mc.m.markFailed')}</Button>}
                  {picked.some((m) => m.failed) && <Button loading={fail.isPending} onClick={() => fail.mutate(false)}>{t('mc.m.unmarkFailed')}</Button>}
                  {picked.some((m) => !m.absent && !m.answeredAt) && <Button loading={mark.isPending} onClick={() => mark.mutate(true)}>{t('mc.m.markAbsent')}</Button>}
                  {picked.some((m) => m.absent) && <Button loading={mark.isPending} onClick={() => mark.mutate(false)}>{t('mc.m.markWent')}</Button>}
                  {free.length > 0 && <Popconfirm title={t('mc.m.removeAsk', { n: free.length })} okText={t('mc.m.remove')} cancelText={t('mc.close')} onConfirm={() => remove.mutate()}><Button danger loading={remove.isPending}>{t('mc.m.remove')}</Button></Popconfirm>}
                </>
              : <>
                  {open && waiting.length > 0 && <Popconfirm title={t('mc.m.remindAsk', { n: waiting.length })} okText="OK" cancelText={t('mc.close')} onConfirm={() => remind.mutate()}><Button icon={<BellOutlined />} loading={remind.isPending}>{t('mc.m.remind')}</Button></Popconfirm>}
                  <Button icon={<DownloadOutlined />} loading={excel.isPending} onClick={() => excel.mutate()}>{t('mc.m.exportRoster')}</Button>
                </>}
          </Space>
        )} />
    </Space>
  )
}

function AddPeople({ event, members, onAdded }: { event: MarchEvent; members: MarchMember[]; onAdded: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['march', 'people', event.id], queryFn: () => march.people(event.id), retry: false })
  const [sel, setSel] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [dept, setDept] = useState<string>()
  const [pick, setPick] = useState('all')
  const [paste, setPaste] = useState('')
  const [missing, setMissing] = useState<string[]>([])
  const inList = useMemo(() => new Set(members.map((m) => m.personKey.toUpperCase())), [members])
  const all = useMemo(() => (q.data ?? []).filter((p) => !inList.has(p.personKey.toUpperCase())), [q.data, inList])
  const depts = useMemo(() => [...new Set(all.map((p) => p.department).filter((d): d is string => !!d))].sort((a, b) => a.localeCompare(b)), [all])
  const rows = useMemo(() => {
    const k = foldText(search)
    return all.filter((p) => (!dept || p.department === dept) && (pick === 'all' || (pick === 'redo' ? p.mustRedo : p.times === 0)) && (!k || foldText(`${p.name} ${p.personKey} ${p.department ?? ''}`).includes(k)))
  }, [all, search, dept, pick])
  const redo = all.filter((p) => p.mustRedo).length
  const codes = paste.split(/[\s,;]+/).filter(Boolean)
  const codeSet = new Set(codes.map((c) => c.toUpperCase()))
  const pickWarn = all.filter((p) => p.warn && sel.includes(p.personKey))
  const pasteWarn = all.filter((p) => p.warn && codeSet.has(p.personKey.toUpperCase()))
  const add = useMutation({
    mutationFn: (v: { codes: string[]; pasted: boolean }) => march.addMembers(event.id, v.codes),
    onSuccess: (r, v) => {
      toast.success([t('mc.m.added', { n: r.added }), r.already ? t('mc.m.already', { n: r.already }) : ''].filter(Boolean).join(' '))
      setMissing(r.notFound)
      if (v.pasted) setPaste(r.notFound.join('\n')); else setSel([])
      qc.invalidateQueries({ queryKey: ['march'] })
      if (!r.notFound.length) onAdded()
    },
    onError: (e) => toast.error(marchError(t, e)),
  })
  const columns: ColumnsType<MarchPersonPick> = [
    { title: t('mc.code'), dataIndex: 'personKey', width: 120 },
    { title: t('mc.name'), dataIndex: 'name', render: (v: string, r) => <span>{v} <Before p={r} /> {!r.hasAccount && <Tag color="gold">{t('mc.m.noAccount')}</Tag>}</span> },
    { title: t('mc.dept'), dataIndex: 'department', width: 220 },
    { title: t('mc.m.times'), dataIndex: 'times', width: 140, sorter: (a, b) => a.times - b.times, render: (v: number) => v ? <Tag color="green">{v}</Tag> : <span className="cell-muted">{t('mc.m.never')}</span> },
  ]
  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <WarnList title={t('mc.m.warnPick', { n: pickWarn.length })} people={pickWarn} />
      <DataTable<MarchPersonPick> rowKey="personKey" rowClassName={warnRow} size="small" loading={q.isLoading} columns={columns} dataSource={rows} pagination={{ pageSize: 20, showSizeChanger: false }}
        rowSelection={{ selectedRowKeys: sel, onChange: (k) => setSel(k as string[]), preserveSelectedRowKeys: true }}
        toolbar={(
          <Space wrap>
            <SearchBox allowClear placeholder={t('mc.m.search')} onSearch={setSearch} style={{ width: 260 }} />
            <Select allowClear showSearch placeholder={t('mc.m.allDepts')} value={dept} onChange={setDept} style={{ width: 220 }} options={depts.map((d) => ({ value: d, label: d }))} />
            <Segmented value={pick} onChange={setPick} options={[{ value: 'all', label: t('mc.m.all') }, { value: 'new', label: t('mc.m.pickNew') }, { value: 'redo', label: t('mc.m.redoN', { n: redo }) }]} />
            <Button type="primary" icon={<UserAddOutlined />} disabled={!sel.length} loading={add.isPending && !add.variables?.pasted} onClick={() => add.mutate({ codes: sel, pasted: false })}>{t('mc.m.addN', { n: sel.length })}</Button>
          </Space>
        )} />
      <div>
        <b>{t('mc.m.pasteLabel')}</b>
        <Input.TextArea rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={t('mc.m.pastePh')} aria-label={t('mc.m.pasteLabel')} style={{ margin: '8px 0' }} />
        <WarnList title={t('mc.m.warnPaste', { n: pasteWarn.length })} people={pasteWarn} />
        {missing.length > 0 && <Alert type="warning" showIcon title={t('mc.m.notFound', { list: missing.join(', ') })} style={{ marginBottom: 8 }} />}
        <Button icon={<UserAddOutlined />} disabled={!codes.length} loading={add.isPending && add.variables?.pasted} onClick={() => add.mutate({ codes, pasted: true })}>{t('mc.m.pasteAdd')}{codes.length ? ` (${codes.length})` : ''}</Button>
      </div>
    </Space>
  )
}
