import { useMemo, useState } from 'react'
import { Alert, Avatar, Button, Card, Checkbox, Col, DatePicker, Empty, Input, Popconfirm, Row, Select, Space, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { CarOutlined, DeleteOutlined, EditOutlined, UndoOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import dayjs, { type Dayjs } from 'dayjs'
import { hySupportRequests } from '../../api/hySupportRequests'
import type { HySupportExtra } from '../../api/hySupport'
import { lookups } from '../../api/requests'
import { calendarApi } from '../../api/calendar'
import { useAuth } from '../../auth/AuthContext'
import { PageBanner } from '../../components/PageBanner'
import { PageTabs, usePageTab } from '../../components/PageTabs'
import { DataTable } from '../../components/DataTable'
import { ApproverChain, MIN_APPROVERS } from '../../components/ApproverChain'
import { ApproverEmailWarning, approverOption, noEmailNames } from '../../components/ApproverEmailWarning'
import { EmployeeCodeInfo } from '../../components/EmployeeCodeInfo'
import { useApproverScope } from '../../hooks/useApproverScope'
import { useToast } from '../../hooks/useToast'
import { useDebouncedValue } from '../../hooks/useDebounce'
import { foldFilter, foldText } from '../../utils/search'
import { mergeVisible } from '../../utils/selection'
import { EditHySupportDraftModal } from './EditHySupportDraftModal'

const COLOR = { pending: 'processing', approved: 'success', rejected: 'error' } as const
const dash = <span style={{ color: '#bbb' }}>—</span>
const same = (a?: string | null, b?: string | null) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase()

function Step({ n, title }: { n: number; title: string }) {
  return <div className="req-step"><span className="n">{n}</span>{title}</div>
}

/** Đăng ký ngày đi HY bổ sung: cùng bố cục và line phê duyệt như đơn quên vân tay / tăng ca (chọn bộ phận → nhân viên → ngày + lý do → người duyệt theo cấp). */
export default function HySupportRequestPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const { user } = useAuth()
  const tabs = [
    { key: 'register', label: t('req.tabRegister') },
    { key: 'submitted', label: t('req.tabSubmitted') },
  ]
  const [tab, setTab] = usePageTab(tabs)
  const [month, setMonth] = useState<Dayjs>(dayjs())
  const m = month.format('YYYYMM')

  const [department, setDepartment] = useState<string>()
  const [checked, setChecked] = useState<string[]>([])
  const [manual, setManual] = useState('')
  const [filter, setFilter] = useState('')
  const dFilter = useDebouncedValue(filter)
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null)
  const [reason, setReason] = useState('')
  const [offReason, setOffReason] = useState('')
  const [skipped, setSkipped] = useState<string[]>([])   // ngày người dùng bỏ chọn (đổi khoảng ngày thì tính lại từ lịch)
  const [forced, setForced] = useState<string[]>([])    // ngày nghỉ người dùng chọn lại
  const [apOne, setApOne] = useState<string>()
  const [apTwo, setApTwo] = useState<string>()
  const [apThree, setApThree] = useState<string>()

  const staleLong = 10 * 60 * 1000
  const me = useQuery({ queryKey: ['hy-support-req', 'me'], queryFn: hySupportRequests.me, retry: false, refetchInterval: 60_000 })
  const departments = useQuery({ queryKey: ['req', 'departments'], queryFn: lookups.departments, staleTime: staleLong })
  const employees = useQuery({ queryKey: ['req', 'employees', department], queryFn: () => lookups.employees(department!), enabled: !!department, staleTime: 60 * 1000 })
  const { scope: approverScope, inferred } = useApproverScope(department, manual)
  const approvers = useQuery({ queryKey: ['req', 'approvers', approverScope], queryFn: () => lookups.approvers(approverScope!), enabled: !!approverScope, staleTime: 60 * 1000 })
  const list = useQuery({ queryKey: ['hy-support-req', 'list', m], queryFn: () => hySupportRequests.list(m), retry: false, placeholderData: (p) => p })
  const drafts = useQuery({ queryKey: ['hy-support-req', 'drafts'], queryFn: hySupportRequests.drafts, retry: false })
  const [selected, setSelected] = useState<number[]>([])
  const [editing, setEditing] = useState<HySupportExtra | null>(null)
  const refresh = () => { qc.invalidateQueries({ queryKey: ['hy-support-req'] }); qc.invalidateQueries({ queryKey: ['hy-support'] }) }
  const errText = (e: unknown) => {
    const d = axios.isAxiosError(e) ? e.response?.data : undefined
    return t(`hysr.err.${d?.detail ?? d?.title}`, { defaultValue: t('hysr.err.generic') })
  }

  const visibleEmployees = useMemo(() => {
    const f = foldText(dFilter.trim())
    return (employees.data ?? []).filter((e) => !f || foldText(e.label).includes(f))
  }, [employees.data, dFilter])
  const manualIds = manual.split(/[,\s;]+/).map((s) => s.trim()).filter(Boolean)
  const allIds = Array.from(new Set([...checked, ...manualIds]))
  const approverOptions = (approvers.data ?? []).map(approverOption)
  const isAdmin = !!me.data?.isAdmin
  const approversOk = isAdmin || [apOne, apTwo, apThree].filter(Boolean).length >= MIN_APPROVERS
  const months = range ? Array.from(new Set(Array.from({ length: range[1].diff(range[0], 'day') + 1 }, (_, i) => range[0].add(i, 'day').format('YYYY-MM')))) : []
  const cal = useQuery({
    queryKey: ['hy-support-req', 'calendar', months.join(',')],
    queryFn: async () => (await Promise.all(months.map((x) => calendarApi.month(Number(x.slice(0, 4)), Number(x.slice(5)))))).flatMap((c) => c.days),
    enabled: months.length > 0, staleTime: staleLong,
  })
  const dayList = useMemo(() => {
    if (!range) return []
    const kinds = new Map((cal.data ?? []).map((d) => [d.date.slice(0, 10), d.kind]))
    return Array.from({ length: range[1].diff(range[0], 'day') + 1 }, (_, i) => {
      const d = range[0].add(i, 'day'); const key = d.format('YYYY-MM-DD'); const k = kinds.get(key)
      return { key, d, off: !!k && k !== 'work' && k !== 'swap' }
    })
  }, [range, cal.data])
  const isOn = (x: { key: string; off: boolean }) => x.off ? forced.includes(x.key) : !skipped.includes(x.key)
  const toggleDay = (x: { key: string; off: boolean }) => {
    if (x.off) setForced(forced.includes(x.key) ? forced.filter((k) => k !== x.key) : [...forced, x.key])
    else setSkipped(skipped.includes(x.key) ? skipped.filter((k) => k !== x.key) : [...skipped, x.key])
  }
  const pickedDays = dayList.filter(isOn)
  const offPicked = pickedDays.some((x) => x.off)
  const canAdd = allIds.length > 0 && !!range && !cal.isLoading && pickedDays.length > 0 && reason.trim().length >= 5 && (!offPicked || offReason.trim().length >= 5) && approversOk

  const register = useMutation({
    mutationFn: () => hySupportRequests.register(allIds.join('\n'), range![0].format('YYYY-MM-DD'), range![1].format('YYYY-MM-DD'), reason.trim(), [apOne, apTwo, apThree], pickedDays.map((x) => x.key), offPicked ? offReason.trim() : undefined),
    onSuccess: (r) => {
      if (r.added > 0) toast.success(t('hysr.drafted', { added: r.added })); else toast.warning(t('hysr.sentNone'))
      if (r.duplicate) toast.warning(t('hys.extra.dup', { count: r.duplicate }))
      if (r.notFound.length) toast.warning(t('hysr.skipped', { list: r.notFound.slice(0, 5).join(', ') }))
      setChecked([]); setManual(''); setReason(''); setOffReason(''); setSkipped([]); setForced([]); refresh()
    },
    onError: (e) => toast.error(errText(e)),
  })
  const submit = useMutation({
    mutationFn: () => hySupportRequests.submit(selected),
    onSuccess: (r) => {
      if (r.sent > 0) toast.success(t(isAdmin ? 'hysr.submittedAdmin' : 'hysr.submittedN', { sent: r.sent })); else toast.warning(t('hysr.submitNone'))
      setSelected([]); refresh()
    },
    onError: (e) => toast.error(errText(e)),
  })
  const removeDrafts = useMutation({
    mutationFn: () => hySupportRequests.deleteDrafts(selected),
    onSuccess: (r) => { toast.success(t('hysr.draftsDeleted', { n: r.deleted })); setSelected([]); refresh() },
    onError: (e) => toast.error(errText(e)),
  })
  const recall = useMutation({ mutationFn: (id: number) => hySupportRequests.recall(id), onSuccess: () => { toast.success(t('hysr.recalled')); refresh() }, onError: (e) => toast.error(errText(e)) })
  const cancel = useMutation({ mutationFn: (id: number) => hySupportRequests.cancel(id), onSuccess: () => { toast.success(t('hysr.cancelled')); refresh() }, onError: (e) => toast.error(errText(e)) })

  const myId = (user?.userId ?? '').toString()

  const cols = useMemo<ColumnsType<HySupportExtra>>(() => [
    { title: t('hys.col.code'), dataIndex: 'employeeId', key: 'employeeId', width: 110 },
    { title: t('hys.col.name'), dataIndex: 'fullName', key: 'fullName', width: 190, render: (v: string | null) => v ? <b>{v}</b> : dash },
    { title: t('hys.col.dept'), dataIndex: 'department', key: 'department', width: 190, render: (v: string | null) => v || dash },
    { title: t('hys.extra.date'), dataIndex: 'date', key: 'date', width: 105, render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: t('hys.extra.reason'), dataIndex: 'reason', key: 'reason', width: 220, ellipsis: { showTitle: true } },
    { title: t('hysr.by'), dataIndex: 'createdBy', key: 'createdBy', width: 100, render: (v: string | null) => v || dash },
    {
      title: t('req.sectionApprovers'), key: 'approvers', width: 300,
      render: (_: unknown, r: HySupportExtra) => {
        const used = [0, 1, 2].filter((i) => r.approverIds?.[i])
        if (used.length === 0) return dash
        return (
          <div style={{ display: 'grid', gap: 4 }}>
            {used.map((i) => {
              const st = r.status === 'approved' || (r.status === 'pending' && i + 1 < r.step) ? 'success' : r.status === 'pending' && i + 1 === r.step ? 'processing' : r.status === 'rejected' ? 'default' : 'default'
              const label = st === 'success' ? t('req.status.approved') : st === 'processing' ? t('req.status.waiting') : '—'
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 98, flex: 'none', whiteSpace: 'nowrap', fontSize: 12, color: 'var(--c-muted)' }}>{t('req.approverLevel', { n: i + 1 })}</span>
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.approverNames[i]}>{r.approverNames[i] || r.approverIds[i]}</span>
                  <Tag color={st} variant="filled" style={{ margin: 0 }}>{label}</Tag>
                </div>
              )
            })}
          </div>
        )
      },
    },
    { title: t('hysr.status'), dataIndex: 'status', key: 'status', width: 120, render: (v: 'pending' | 'approved' | 'rejected', r: HySupportExtra) => <Tag color={COLOR[v]} variant="filled" title={v === 'rejected' ? r.rejectReason ?? '' : ''}>{t(`hysr.st.${v}`)}{v === 'rejected' && r.rejectReason ? `: ${r.rejectReason}` : ''}</Tag> },
    {
      title: '', key: 'action', width: 170, fixed: 'right',
      render: (_: unknown, r: HySupportExtra) => (
        <Space size={4}>
          {r.status === 'pending' && r.step === 1 && same(r.createdBy, myId) && (
            <Popconfirm title={t('hysr.recallConfirm')} onConfirm={() => recall.mutate(r.id)}><Button size="small" icon={<UndoOutlined />}>{t('hysr.recall')}</Button></Popconfirm>
          )}
          {r.status === 'pending' && r.step > 1 && same(r.createdBy, myId) && (
            <Popconfirm title={t('hysr.cancelConfirm')} onConfirm={() => cancel.mutate(r.id)}><Button size="small" icon={<DeleteOutlined />} /></Popconfirm>
          )}
        </Space>
      ),
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [t, myId, recall.isPending])

  const rows = (list.data ?? []).filter((r) => r.status !== 'draft')   // nháp chỉ hiện ở danh sách nháp của tab Đăng ký
  const draftCols: ColumnsType<HySupportExtra> = [
    ...cols.filter((c) => c.key !== 'status' && c.key !== 'action'),
    { title: '', key: 'edit', width: 90, fixed: 'right', render: (_: unknown, r: HySupportExtra) => <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(r)}>{t('hysr.edit')}</Button> },
  ]
  const shown = rows

  return (
    <div className="page wide">
      <PageBanner
        avatar={<Avatar size={56} icon={<CarOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.hySupportRequest')} subtitle={t('nav.hySupportRequestDesc')}
        chips={[`1 · ${t('req.sectionEmployees')}`, `2 · ${t('hysr.sectionDays')}`, `3 · ${t('req.sectionApprovers')}`, `4 · ${t('hysr.send')}`]}
      />
      <PageTabs items={tabs} active={tab} onChange={setTab} />
      {tab === 'register' && (
        <Card style={{ marginBottom: 16 }}>
          <Alert type="info" showIcon style={{ marginBottom: 14 }} title={isAdmin ? t('hysr.hintAdmin') : t('hysr.hint')} />
          <Row gutter={[16, 16]}>
            <Col xs={24} xl={10}><div className="req-panel">
              <Step n={1} title={t('req.sectionEmployees')} />
              <Select showSearch filterOption={foldFilter()} allowClear style={{ width: '100%', marginBottom: 10 }} placeholder={t('req.deptPlaceholder')}
                value={department} onChange={(v) => { setDepartment(v); setChecked([]); setApOne(undefined); setApTwo(undefined); setApThree(undefined); setFilter('') }}
                onClear={() => { setDepartment(undefined); setChecked([]) }} loading={departments.isLoading} options={(departments.data ?? []).map((d) => ({ value: d, label: d }))} />
              {department && (
                <>
                  <Space style={{ marginBottom: 8 }} wrap>
                    <Input allowClear placeholder={t('req.filterEmp')} value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 200 }} />
                    <Button size="small" onClick={() => setChecked(Array.from(new Set([...checked, ...visibleEmployees.map((e) => e.value)])))}>{t('req.selectAll')}</Button>
                    <Button size="small" onClick={() => setChecked([])}>{t('req.clearAll')}</Button>
                    <Typography.Text type="secondary">{t('req.countSelected', { n: checked.length, total: employees.data?.length ?? 0 })}</Typography.Text>
                  </Space>
                  <div className="req-emp-list">
                    {employees.isLoading ? null : visibleEmployees.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} /> : (
                      <Checkbox.Group value={checked} onChange={(v) => setChecked(mergeVisible(checked, visibleEmployees.map((e) => e.value), v as string[]))}>
                        {visibleEmployees.map((e) => <Checkbox key={e.value} value={e.value}>{e.label}</Checkbox>)}
                      </Checkbox.Group>
                    )}
                  </div>
                </>
              )}
              <Input style={{ marginTop: 10 }} allowClear value={manual} onChange={(e) => setManual(e.target.value)} placeholder={t('req.manualIds')} addonBefore={t('att.empId')} />
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('req.manualHint')}</Typography.Text>
              <EmployeeCodeInfo value={manual} />
            </div></Col>

            <Col xs={24} md={12} xl={7}><div className="req-panel">
              <Step n={2} title={t('hysr.sectionDays')} />
              <Space orientation="vertical" style={{ width: '100%' }} size={10}>
                <DatePicker.RangePicker style={{ width: '100%' }} format="DD/MM/YYYY" value={range} onChange={(v) => { setRange(v && v[0] && v[1] ? [v[0], v[1]] : null); setSkipped([]); setForced([]) }}
                  disabledDate={(d) => d.isAfter(dayjs(), 'day') || d.isBefore(dayjs().subtract(62, 'day'), 'day')} />
                {range && (
                  <>
                    <Typography.Text>{t('req.total')}: <b>{pickedDays.length}</b> / {dayList.length} {t('hysr.days')}</Typography.Text>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('hysr.offHint')}</Typography.Text>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {dayList.map((x) => (
                        <Checkbox key={x.key} checked={isOn(x)} onChange={() => toggleDay(x)}>
                          {x.d.format('DD/MM')} {x.off && <Tag color="warning" variant="filled" style={{ margin: 0 }}>{t('hysr.offTag')}</Tag>}
                        </Checkbox>
                      ))}
                    </div>
                    {offPicked && <Input.TextArea rows={2} maxLength={150} value={offReason} onChange={(e) => setOffReason(e.target.value)} placeholder={t('hysr.offReasonPh')} />}
                  </>
                )}
                <Input.TextArea rows={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('hysr.reasonPh')} />
              </Space>
            </div></Col>

            <Col xs={24} md={12} xl={7}><div className="req-panel">
              <Step n={3} title={t('req.sectionApprovers')} />
              <Space orientation="vertical" style={{ width: '100%' }} size={10}>
                <ApproverChain count={3} values={[apOne, apTwo, apThree]} disabled={!approverScope}
                  onChange={([a, b, c]) => { setApOne(a); setApTwo(b); setApThree(c) }} options={() => approverOptions} />
                {inferred && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('req.scopeOf', { scope: inferred })}</Typography.Text>}
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('req.approverHint')}</Typography.Text>
                <ApproverEmailWarning names={noEmailNames(approvers.data, [apOne, apTwo, apThree])} />
                <div className="req-summary">
                  {allIds.length > 0 && <span className="chip">{t('req.countSelectedShort', { n: allIds.length })}</span>}
                  {range && <span className="chip">{range[0].format('DD/MM')} – {range[1].format('DD/MM/YYYY')}</span>}
                </div>
                <Button type="primary" size="large" block disabled={!canAdd} loading={register.isPending} onClick={() => register.mutate()}>
                  {t('req.add')}{allIds.length > 0 ? ` (${allIds.length})` : ''}
                </Button>
              </Space>
            </div></Col>
          </Row>
        </Card>
      )}
      {tab === 'register' ? (
        <div className="list-table">
          <DataTable<HySupportExtra> rowKey="id" size="small" sticky={false} loading={drafts.isFetching} columns={draftCols} dataSource={drafts.data ?? []}
            rowSelection={{ selectedRowKeys: selected, onChange: (k) => setSelected(k as number[]) }} pagination={{ pageSize: 50, showSizeChanger: false }}
            scroll={{ x: 1200 }} locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('leave.draftsEmpty')} /> }}
            toolbar={(
              <Space wrap>
                <Typography.Text strong>{t('req.drafts')}</Typography.Text>
                <Tag variant="filled" color="processing">{drafts.data?.length ?? 0}</Tag>
                <Popconfirm title={t('req.confirmSubmit', { n: selected.length })} okText={t('req.submit')} cancelText={t('req.cancel')} disabled={selected.length === 0} onConfirm={() => submit.mutate()}>
                  <Button type="primary" disabled={selected.length === 0} loading={submit.isPending}>{t('req.submit')} ({selected.length})</Button>
                </Popconfirm>
                <Popconfirm title={t('req.confirmDelete', { n: selected.length })} okText={t('req.delete')} okButtonProps={{ danger: true }} cancelText={t('req.cancel')} disabled={selected.length === 0} onConfirm={() => removeDrafts.mutate()}>
                  <Button danger disabled={selected.length === 0} loading={removeDrafts.isPending}>{t('req.delete')} ({selected.length})</Button>
                </Popconfirm>
              </Space>
            )} />
        </div>
      ) : (
      <div className="list-table">
        <DataTable<HySupportExtra> rowKey="id" size="small" sticky={false} loading={list.isFetching} columns={cols} dataSource={shown}
          scroll={{ x: 1500 }} filterResetKey={`${m}${tab}`} locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('hys.extra.empty')} /> }}
          toolbar={<Space wrap><Typography.Text strong>{t('hysr.list')}</Typography.Text><DatePicker picker="month" allowClear={false} value={month} onChange={(v) => v && setMonth(v)} format="MM/YYYY" /></Space>} />
      </div>
      )}
      <EditHySupportDraftModal row={editing} isAdmin={isAdmin} onClose={() => setEditing(null)} />
    </div>
  )
}
