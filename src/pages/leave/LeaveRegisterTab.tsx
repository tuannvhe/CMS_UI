import { useCallback, useMemo, useState } from 'react'
import { Alert, Button, Card, Checkbox, Col, DatePicker, Empty, Input, InputNumber, Popconfirm, Row, Select, Space, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { HandoverSelect, joinHandover, splitHandover } from '../../components/HandoverSelect'
import { calendarApi } from '../../api/calendar'
import { Link, useSearchParams } from 'react-router-dom'
import dayjs, { type Dayjs } from 'dayjs'
import { useAuth } from '../../auth/AuthContext'
import { StatTiles } from '../../components/StatTiles'
import { apiErrorCode, leave, lookups, type Approver, type CreateResult, type LastLine, type LeaveApproversInput, type LeaveDraftRow } from '../../api/requests'
import { otRangeText } from '../requests/EditDraftModal'
import { personColumn, deptColumn, ShiftChip } from '../../components/cells'
import { DataTable } from '../../components/DataTable'
import { ApproverEmailWarning, approverOption, noEmailNames } from '../../components/ApproverEmailWarning'
import { EditLeaveDraftModal } from './EditLeaveDraftModal'
import { MAX_LEAVE_DAYS } from './leaveLimits'
import { fmtDate } from '../../utils/format'
import { mergeVisible } from '../../utils/selection'
import { useToast } from '../../hooks/useToast'
import { useApproverScope } from '../../hooks/useApproverScope'
import { useLastLine } from '../../hooks/useLastLine'
import { ApproverChain, MIN_APPROVERS } from '../../components/ApproverChain'
import { EmployeeCodeInfo } from '../../components/EmployeeCodeInfo'
import { LateSubmitFields, LateWarning } from '../../components/LateSubmit'
import { isPastSelfService, useSelfService } from '../../utils/selfService'
import type { LateSubmit } from '../../api/requests'
import { foldFilter, foldText } from '../../utils/search'
import { useDebouncedValue } from '../../hooks/useDebounce'

function Step({ n, title }: { n: number; title: string }) {
  return <div className="req-step"><span className="n">{n}</span>{title}</div>
}

/** Đăng ký nghỉ phép theo flow cũ: chọn nhân viên → thời gian nghỉ, lý do, người nhận việc, 4 cấp duyệt → Thêm (nháp) → Gửi duyệt. */
export default function LeaveRegisterTab() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const msg = useToast()
  const { user } = useAuth()

  const [initParams] = useSearchParams()
  const [department, setDepartment] = useState<string>()
  const [checked, setChecked] = useState<string[]>([])
  const [manual, setManual] = useState(initParams.get('employee') ?? '')
  const [filter, setFilter] = useState('')
  const dFilter = useDebouncedValue(filter)   // gõ xong mới lọc, không lọc lại sau mỗi phím
  const sgDate = initParams.get('date') && dayjs(initParams.get('date')).isValid() ? dayjs(initParams.get('date')) : null   // mở từ "Gợi ý đơn": điền sẵn ngày nghỉ và người đăng ký
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(sgDate ? [sgDate, sgDate] : null)
  const [totalDays, setTotalDays] = useState<number | null>(sgDate ? 1 : null)
  const [offDays, setOffDays] = useState<string[]>([])
  const [shift, setShift] = useState<string>()
  const [timeIn, setTimeIn] = useState<string>()
  const [timeOut, setTimeOut] = useState<string>()
  const [friIn, setFriIn] = useState<string>()     // giờ riêng cho T6, T7 khi nghỉ nhiều ngày
  const [friOut, setFriOut] = useState<string>()
  const [halves, setHalves] = useState<Record<string, { a?: string; b?: string }>>({})   // ngày nghỉ nửa ngày trong đợt, mỗi ngày có giờ riêng
  const [swapPick, setSwapPick] = useState<Record<string, 'late' | 'early'>>({})   // ngày làm bù thay cho ngày T2–T5 (ra 18h) hay T6–T7 (ra 17h)
  const [reasonCode, setReasonCode] = useState<string>()
  const [other, setOther] = useState('')
  const [person, setPerson] = useState('')
  const [ap, setAp] = useState<{ one?: string; two?: string; three?: string; four?: string }>({})
  const [selected, setSelected] = useState<number[]>([])
  const [result, setResult] = useState<CreateResult | null>(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<LeaveDraftRow | null>(null)
  const [late, setLate] = useState<LateSubmit>({ lateFault: 'personal' })
  const [params] = useSearchParams()
  const complaintId = Number(params.get('complaint')) || undefined   // mở từ "Tạo đơn bổ sung" của phản hồi công
  const selfRule = useSelfService()

  const long = 10 * 60 * 1000
  const departments = useQuery({ queryKey: ['req', 'departments'], queryFn: lookups.departments, staleTime: long })
  const shifts = useQuery({ queryKey: ['req', 'shifts'], queryFn: lookups.shifts, staleTime: long })
  const reasons = useQuery({ queryKey: ['req', 'leave-reasons'], queryFn: leave.reasons, staleTime: long })
  const employees = useQuery({ queryKey: ['req', 'employees', department], queryFn: () => lookups.employees(department!), enabled: !!department, staleTime: 60000 })
  const { scope: approverScope, inferred } = useApproverScope(department, manual)
  const approvers = useQuery({ queryKey: ['req', 'approvers', approverScope], queryFn: () => lookups.approvers(approverScope!), enabled: !!approverScope, staleTime: 60000 })
  const applyLast = useCallback((line: LastLine, list: Approver[]) => {
    const ok = (id?: string) => (id && list.some((a) => a.userId === id) ? id : undefined)
    setAp({ one: ok(line.approvers[0]), two: ok(line.approvers[1]), three: ok(line.approvers[2]), four: ok(line.approvers[3]) })
  }, [])
  const lastLine = useLastLine('leave', department, setDepartment, approvers.data, applyLast, manual.trim().length === 0)
  const times = useQuery({ queryKey: ['req', 'times', 'finger', shift], queryFn: () => lookups.times('finger', shift!), enabled: !!shift, staleTime: long })
  const drafts = useQuery({ queryKey: ['req', 'leave-drafts'], queryFn: leave.drafts })
  // Số giờ phép năm còn lại: của chính mình (luôn hiện) và của những nhân viên đang chọn
  const myBalance = useQuery({ queryKey: ['req', 'leave-balance', 'me'], queryFn: () => leave.balance(), enabled: !!user?.employeeId, staleTime: 60000 })

  const visibleEmployees = useMemo(() => {
    const f = foldText(dFilter.trim())
    return (employees.data ?? []).filter((e) => !f || foldText(e.label).includes(f))
  }, [employees.data, dFilter])

  const manualIds = manual.split(/[,\s;]+/).map((s) => s.trim()).filter(Boolean)
  const allIds = Array.from(new Set([...checked, ...manualIds]))

  const idsKey = allIds.slice(0, 50).join(',')
  const picked = useQuery({
    queryKey: ['req', 'leave-balance', idsKey], queryFn: () => leave.balance(allIds.slice(0, 50)),
    enabled: allIds.length > 0, staleTime: 60000,
  })
  const needHours = totalDays && Number.isFinite(totalDays) ? totalDays * 8 : 0

  const approverOptions = (approvers.data ?? []).map(approverOption)
  const pick = (userId?: string) => (userId ? { userId, name: approvers.data?.find((a) => a.userId === userId)?.name } : undefined)
  const approversInput: LeaveApproversInput = { one: pick(ap.one), two: pick(ap.two), three: pick(ap.three), four: pick(ap.four) }

  // Chỉ nhận số nguyên hoặc 0,5 như màn cũ
  const daysOk = totalDays != null && totalDays > 0 && totalDays <= MAX_LEAVE_DAYS && (Number.isInteger(totalDays) || totalDays === 0.5)

  const errMessage = (e: unknown) => {
    const { code, detail } = apiErrorCode(e)
    if (code === 'no_approver') return t('req.err.no_approver')
    if (code === 'invalid_range') return t('att.invalid_range')
    if (code === 'invalid_input') return detail === 'totalDays' ? t('leave.err.totalDays') : detail === 'personTakeJob' ? t('leave.err.personTakeJob') : t('req.err.invalid_input')
    if (code === 'not_found') return t('req.err.not_found')
    return t('req.err.generic')
  }
  const refresh = () => qc.invalidateQueries({ queryKey: ['req', 'leave-drafts'] })

  // Nghỉ nhiều ngày có giờ riêng cho T6, T7: tách thành các đơn nhỏ theo nhóm ngày liên tiếp (T2–T5 / T6–T7), bỏ Chủ nhật
  const multiDay = !!range && range[1].diff(range[0], 'day') >= 1
  const halfDates = useMemo(() => (range ? Object.keys(halves).filter((d) => !dayjs(d).isBefore(range[0], 'day') && !dayjs(d).isAfter(range[1], 'day')).sort() : []), [halves, range])
  const friSet = !!friIn && !!friOut
  const split = multiDay && (friSet || halfDates.length > 0)
  const halvesOk = halfDates.every((d) => halves[d]?.a && halves[d]?.b)
  const rangeDays = useMemo(() => (range && multiDay && range[1].diff(range[0], 'day') <= 62 ? Array.from({ length: range[1].diff(range[0], 'day') + 1 }, (_, i) => range[0].add(i, 'day')) : []), [range, multiDay])
  // Ngày làm bù trong khoảng nghỉ (lấy từ lịch công ty; chỉ xem khi chọn khoảng ≤ 3 tháng)
  const spanMonths = useMemo(() => {
    if (!range || !multiDay || range[1].diff(range[0], 'day') > 93) return []
    const out: Dayjs[] = []
    for (let m = range[0].startOf('month'); !m.isAfter(range[1], 'month'); m = m.add(1, 'month')) out.push(m)
    return out
  }, [range, multiDay])
  const calendars = useQuery({
    queryKey: ['req', 'leave-calendar', spanMonths.map((m) => m.format('YYYY-MM')).join(',')],
    queryFn: () => Promise.all(spanMonths.map((m) => calendarApi.month(m.year(), m.month() + 1))),
    enabled: spanMonths.length > 0, staleTime: 5 * 60 * 1000,
  })
  const swapDates = useMemo(() => {
    if (!range) return [] as string[]
    return (calendars.data ?? []).flatMap((c) => c.days.filter((d) => d.kind === 'swap').map((d) => d.date.slice(0, 10)))
      .filter((d) => !dayjs(d).isBefore(range[0], 'day') && !dayjs(d).isAfter(range[1], 'day')).sort()
  }, [calendars.data, range])
  const swapMissing = split && swapDates.some((d) => !swapPick[d])

  const segments = useMemo(() => {
    if (!range) return []
    const out: { from: Dayjs; to: Dayjs; days: number; fri: boolean; half: boolean; a?: string; b?: string }[] = []
    for (let d = range[0]; !d.isAfter(range[1], 'day'); d = d.add(1, 'day')) {
      const key = d.format('YYYY-MM-DD')
      if (halfDates.includes(key)) { out.push({ from: d, to: d, days: 0.5, fri: false, half: true, a: halves[key]?.a, b: halves[key]?.b }); continue }
      const pick = swapDates.includes(key) ? swapPick[key] : undefined
      if (d.day() === 0 && !pick) continue
      const fri = pick ? pick === 'early' : d.day() === 5 || d.day() === 6
      const a = fri && friSet ? friIn : timeIn, b = fri && friSet ? friOut : timeOut
      const last = out[out.length - 1]
      if (last && !last.half && last.fri === fri && last.to.add(1, 'day').isSame(d, 'day')) { last.to = d; last.days += 1 } else out.push({ from: d, to: d, days: 1, fri, half: false, a, b })
    }
    return out
  }, [range, swapDates, swapPick, halfDates, halves, friSet, friIn, friOut, timeIn, timeOut])

  const canAdd = allIds.length > 0 && !!range && (daysOk || split) && (!!friIn === !!friOut) && (!split || (!swapMissing && halvesOk)) && !!shift && !!timeIn && !!timeOut && !!reasonCode && !!person.trim() && [ap.one, ap.two, ap.three, ap.four].filter(Boolean).length >= MIN_APPROVERS

  const create = useMutation({
    mutationFn: async () => {
      const base = { employeeIds: allIds, shift: shift!, reasonCode: reasonCode!, otherReason: other.trim() || undefined, personTakeJob: person.trim(), approvers: approversInput }
      if (!split) return leave.create({ ...base, from: fmtDate(range![0]), to: fmtDate(range![1]), totalDays: totalDays!, timeIn: timeIn!, timeOut: timeOut! })
      const merged: CreateResult = { created: 0, skipped: [] }
      for (const g of segments) {
        const r = await leave.create({ ...base, from: fmtDate(g.from), to: fmtDate(g.to), totalDays: g.days, timeIn: g.a!, timeOut: g.b! })
        merged.created += r.created; merged.skipped.push(...r.skipped)
      }
      return merged
    },
    onSuccess: (r) => {
      setResult(r); setError(''); refresh()
      if (r.created > 0) msg.success(t('req.createdCount', { n: r.created })); else msg.warning(t('req.createdNone'))   // giữ nguyên người đã chọn sau mỗi lượt đăng ký
    },
    onError: (e) => { setResult(null); setError(errMessage(e)); msg.error(errMessage(e)) },
  })
  const remove = useMutation({
    mutationFn: () => leave.remove(selected),
    onSuccess: () => { msg.success(t('req.deleted')); setSelected([]); refresh() },
    onError: (e) => msg.error(errMessage(e)),
  })
  const submit = useMutation({
    mutationFn: () => leave.submit(selected, lateCount > 0 ? { ...late, lateNote: late.lateNote?.trim() || undefined, complaintId } : undefined),
    onSuccess: (r) => {
      if (r.submitted > 0) msg.success(t('req.submitted', { n: r.submitted, code: r.groupId }))
      if (r.skipped?.length) msg.warning(`${t('late.skippedTitle', { n: r.skipped.length })}: ${r.skipped.map(skipText).join(' · ')}`)
      setSelected([]); setLate({ lateFault: 'personal' }); refresh(); qc.invalidateQueries({ queryKey: ['req', 'leave-submitted'] })
    },
    onError: (e) => msg.error(errMessage(e)),
  })

  const onDepartment = (v: string) => { setDepartment(v); setChecked([]); setAp({}); setFilter('') }
  const onRange = (v: [Dayjs | null, Dayjs | null] | null) => {
    if (v?.[0] && v?.[1]) {
      setRange([v[0], v[1]]); setTotalDays(v[1].diff(v[0], 'day') + 1); setOffDays([])
      // Tự trừ Chủ nhật / lễ theo lịch nghỉ công ty; người dùng vẫn sửa được số ngày.
      leave.days(fmtDate(v[0]), fmtDate(v[1])).then((r) => { if (r.days > 0) setTotalDays(r.days); setOffDays(r.offDays) }).catch(() => undefined)
    } else { setRange(null); setOffDays([]) }
  }
  // Khung giờ ca chuẩn (khớp RequestRules.LeaveShiftWindows ở backend; backend là nơi quyết định). Ca đêm: giờ trước 12:00 là sáng hôm sau.
  const SHIFT_WINDOW: Record<string, [number, number]> = { S01: [8 * 60, 18 * 60], S02: [20 * 60, 32 * 60 + 30] }
  const toMin = (x: string) => { const [h, m] = x.split(':').map(Number); return h * 60 + m }
  const norm = (x: string) => { const v = toMin(x); return shift === 'S02' && v < 12 * 60 ? v + 1440 : v }
  const timeOptions = (list?: string[]) => (list ?? []).filter((x) => { const w = shift ? SHIFT_WINDOW[shift] : undefined; return !w || (norm(x) >= w[0] && norm(x) <= w[1]) }).map((x) => ({ value: x, label: x }))
  // Số giờ nghỉ ước tính từ giờ từ–đến (ca ngày trừ nghỉ trưa 12:00–13:00)
  const leaveHours = (() => {
    if (!timeIn || !timeOut || !shift) return null
    const a = norm(timeIn); let b = norm(timeOut); if (b <= a) b += 1440
    let m = b - a
    if (shift !== 'S02') m -= Math.max(0, Math.min(b, 13 * 60) - Math.max(a, 12 * 60))
    return m > 0 ? Math.round((m / 60) * 100) / 100 : null
  })()
  const full: React.CSSProperties = { width: '100%' }

  const columns: ColumnsType<LeaveDraftRow> = [
    personColumn<LeaveDraftRow>(t('att.name'), 230),
    deptColumn<LeaveDraftRow>(t('att.dept'), 190),
    { title: t('leave.from'), dataIndex: 'from', width: 105, render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: t('leave.to'), dataIndex: 'to', width: 105, render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: t('leave.days'), dataIndex: 'totalDays', width: 70, align: 'right' },
    { title: t('att.shift'), dataIndex: 'shift', width: 110, render: (v: string) => <ShiftChip value={v} /> },
    { title: t('leave.timeRange'), width: 150, align: 'center', render: (_: unknown, r: LeaveDraftRow) => `${r.timeIn} – ${r.timeOut}` },
    { title: t('req.reason'), dataIndex: 'reason', width: 200, ellipsis: { showTitle: true } },
    { title: t('leave.handover'), dataIndex: 'personTakeJob', width: 140, ellipsis: { showTitle: true } },
    {
      title: t('req.sectionApprovers'), width: 300,
      render: (_: unknown, r: LeaveDraftRow) => {
        const rows: [string, string][] = [[t('req.shortOne'), r.approverOne], [t('req.shortTwo'), r.approverTwo], [t('req.shortThree'), r.approverThree], ['HQ', r.approverFour]]
        const used = rows.filter(([, n]) => n && !/^no need/i.test(n))
        return used.length === 0 ? '—' : (
          <div style={{ display: 'grid', gap: 2 }}>
            {used.map(([l, n]) => <div key={l} style={{ display: 'flex', gap: 8 }}><span style={{ width: 98, flex: 'none', whiteSpace: 'nowrap', fontSize: 12, color: 'var(--c-muted)' }}>{l}</span><span>{n}</span></div>)}
          </div>
        )
      },
    },
    { title: '', width: 80, align: 'center', render: (_: unknown, r: LeaveDraftRow) => <Button size="small" onClick={() => setEditing(r)}>{t('req.edit')}</Button> },
  ]

  // Nháp đã quá hạn tự gửi (ngày bắt đầu hoặc kết thúc): HR ghi lý do khi gửi; người thường bị máy chủ bỏ qua.
  const lateCount = selfRule?.bypass ? (drafts.data ?? []).filter((d) => selected.includes(d.id) && (isPastSelfService(d.from, selfRule, 'leave') || isPastSelfService(d.to, selfRule, 'leave'))).length : 0
  const skipText = (s: { employeeId: string; reason: string; detail?: string | null }) => `${s.employeeId}: ${t(`req.skip.${s.reason}`, { detail: s.reason === 'period_closed' || s.reason === 'self_service_closed' || s.reason === 'leave_out_of_shift' ? (s.detail ?? '') : s.reason === 'leave_overlap_ot' ? otRangeText(s.detail) : s.detail ? s.detail.split(' → ').map((d) => dayjs(d).format('DD/MM/YYYY')).join(' → ') : '' })}`

  return (
    <>
      {myBalance.data?.[0] && (
        <StatTiles
          items={[
            { label: t('leave.balanceYear', { year: myBalance.data[0].year }), value: myBalance.data[0].entitledHours, unit: t('leave.hours'), color: 'var(--c-primary)' },
            { label: t('leave.used'), value: myBalance.data[0].usedHours, unit: t('leave.hours'), color: '#D48806' },
            { label: t('leave.remaining'), value: myBalance.data[0].remainingHours, unit: t('leave.hours'), color: myBalance.data[0].remainingHours < 0 ? '#D92D20' : 'var(--c-accent)' },
          ]}
        />
      )}
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]}>
          <Col xs={24} xl={9}>
            <div className="req-panel">
              <Step n={1} title={t('req.sectionEmployees')} />
              <Select showSearch filterOption={foldFilter()} allowClear style={{ ...full, marginBottom: 10 }} placeholder={t('req.deptPlaceholder')} value={department}
                onChange={onDepartment} onClear={() => onDepartment('')} loading={departments.isLoading}
                options={(departments.data ?? []).map((d) => ({ value: d, label: d }))} />
              {department && (
                <>
                  <Space style={{ marginBottom: 8 }} wrap>
                    <Input allowClear placeholder={t('req.filterEmp')} value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 190 }} />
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
            </div>
          </Col>

          <Col xs={24} md={12} xl={8}>
            <div className="req-panel">
              <Step n={2} title={t('leave.sectionPeriod')} />
              <Space orientation="vertical" style={full} size={10}>
                <DatePicker.RangePicker style={full} format="DD/MM/YYYY" value={range} onChange={onRange} />
                <Space.Compact style={full}>
                  <InputNumber style={{ width: '60%' }} min={0.5} max={MAX_LEAVE_DAYS} step={0.5} value={totalDays} onChange={setTotalDays} addonBefore={t('leave.totalDays')} status={totalDays != null && !daysOk ? 'error' : undefined} />
                  <Select style={{ width: '40%' }} placeholder={t('att.shift')} value={shift} onChange={(v) => { setShift(v); setTimeIn(undefined); setTimeOut(undefined); setFriIn(undefined); setFriOut(undefined); setHalves({}) }} loading={shifts.isLoading}
                    options={(shifts.data ?? []).map((s) => ({ value: s.value, label: s.label }))} />
                </Space.Compact>
                <Typography.Text type="secondary" style={{ fontSize: 12, marginTop: -6 }}>{t('leave.totalDaysHint')}</Typography.Text>
                {offDays.length > 0 && <Typography.Text type="success" style={{ fontSize: 12 }}>{t('leave.offDaysSkipped', { n: offDays.length, list: offDays.map((d) => dayjs(d).format('DD/MM')).join(', ') })}</Typography.Text>}
                <Space.Compact style={full}>
                  <Select style={{ width: '50%' }} showSearch filterOption={foldFilter()} placeholder={t('leave.timeFrom')} value={timeIn} onChange={setTimeIn} disabled={!shift} options={timeOptions(times.data?.start)} />
                  <Select style={{ width: '50%' }} showSearch filterOption={foldFilter()} placeholder={t('leave.timeTo')} value={timeOut} onChange={setTimeOut} disabled={!shift} options={timeOptions(times.data?.end)} />
                </Space.Compact>
                {leaveHours != null && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('leave.hoursPreview', { h: leaveHours })}</Typography.Text>}
                {multiDay && (
                  <>
                    <Space.Compact style={full}>
                      <Select style={{ width: '50%' }} allowClear showSearch filterOption={foldFilter()} placeholder={t('leave.friFrom')} value={friIn} onChange={setFriIn} disabled={!shift} options={timeOptions(times.data?.start)} />
                      <Select style={{ width: '50%' }} allowClear showSearch filterOption={foldFilter()} placeholder={t('leave.friTo')} value={friOut} onChange={setFriOut} disabled={!shift} options={timeOptions(times.data?.end)} />
                    </Space.Compact>
                    <Typography.Text type="secondary" style={{ fontSize: 12, marginTop: -6 }}>{t('leave.friHint')}</Typography.Text>
                    <Select mode="multiple" allowClear style={full} placeholder={t('leave.halfPick')} disabled={!shift || rangeDays.length === 0}
                      value={halfDates} onChange={(v) => setHalves(Object.fromEntries(v.map((d) => [d, halves[d] ?? {}])))}
                      options={rangeDays.map((d) => ({ value: d.format('YYYY-MM-DD'), label: `${t(`leave.wd.${d.day()}`)} ${d.format('DD/MM')}` }))} />
                    {halfDates.map((d) => (
                      <Space.Compact key={d} style={full}>
                        <Input readOnly style={{ width: '28%' }} value={`${t(`leave.wd.${dayjs(d).day()}`)} ${dayjs(d).format('DD/MM')}`} />
                        <Select style={{ width: '36%' }} showSearch filterOption={foldFilter()} placeholder={t('leave.timeFrom')} value={halves[d]?.a} onChange={(v) => setHalves({ ...halves, [d]: { ...halves[d], a: v } })} options={timeOptions(times.data?.start)} />
                        <Select style={{ width: '36%' }} showSearch filterOption={foldFilter()} placeholder={t('leave.timeTo')} value={halves[d]?.b} onChange={(v) => setHalves({ ...halves, [d]: { ...halves[d], b: v } })} options={timeOptions(times.data?.end)} />
                      </Space.Compact>
                    ))}
                    {split && swapDates.map((d) => (
                      <Select key={d} style={full} placeholder={t('leave.swapPick', { d: dayjs(d).format('DD/MM') })} value={swapPick[d]} status={swapPick[d] ? undefined : 'warning'}
                        onChange={(v) => setSwapPick({ ...swapPick, [d]: v })}
                        options={[{ value: 'late', label: t('leave.swapLate') }, { value: 'early', label: t('leave.swapEarly') }]} />
                    ))}
                    {(!!friIn !== !!friOut) && <Typography.Text type="danger" style={{ fontSize: 12 }}>{t('leave.friBoth')}</Typography.Text>}
                  </>
                )}
                <Select style={full} placeholder={t('leave.reasonSelect')} value={reasonCode} onChange={setReasonCode} loading={reasons.isLoading}
                  options={(reasons.data ?? []).map((r) => ({ value: r.value, label: r.label }))} />
                <HandoverSelect style={full} value={splitHandover(person)} onChange={(v) => setPerson(joinHandover(v))} />
                <Input.TextArea rows={2} maxLength={500} value={other} onChange={(e) => setOther(e.target.value)} placeholder={t('leave.otherReason')} />
              </Space>
            </div>
          </Col>

          <Col xs={24} md={12} xl={7}>
            <div className="req-panel">
              <Step n={3} title={t('req.sectionApprovers')} />
              <Space orientation="vertical" style={full} size={10}>
                <ApproverChain count={4} values={[ap.one, ap.two, ap.three, ap.four]} disabled={!approverScope}
                  onChange={([a, b, c, d]) => setAp({ one: a, two: b, three: c, four: d })} options={() => approverOptions} />
                {inferred && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('req.scopeOf', { scope: inferred })}</Typography.Text>}
                {lastLine && department === lastLine.scope && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('req.lastLineHint')}</Typography.Text>}
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('leave.approverHint')}</Typography.Text>
                <ApproverEmailWarning names={noEmailNames(approvers.data, [ap.one, ap.two, ap.three, ap.four])} />
                <div className="req-summary">
                  {allIds.length > 0 && <span className="chip">{t('req.countSelectedShort', { n: allIds.length })}</span>}
                  {range && <span className="chip">{range[0].format('DD/MM')} – {range[1].format('DD/MM/YYYY')}</span>}
                  {split && <span className="chip">{t('leave.friSplit', { n: segments.length })}</span>}
                  {daysOk && <span className="chip">{totalDays} {t('leave.days').toLowerCase()}</span>}
                </div>
                {range && timeIn && timeOut && (
                  <div className="req-summary" style={{ display: 'grid', gap: 4 }}>
                    <Typography.Text strong style={{ fontSize: 12 }}>{t('leave.previewTitle')}</Typography.Text>
                    {(split ? segments.map((g) => ({ from: g.from, to: g.to, days: g.days, a: g.a, b: g.b }))
                      : [{ from: range[0], to: range[1], days: totalDays, a: timeIn, b: timeOut }]).map((g, i) => {
                      const wd = (d: Dayjs) => t(`leave.wd.${d.day()}`)
                      const same = g.from.isSame(g.to, 'day')
                      return (
                        <div key={i} style={{ fontSize: 13 }}>
                          {same ? `${wd(g.from)} ${g.from.format('DD/MM')}` : `${wd(g.from)} ${g.from.format('DD/MM')} → ${wd(g.to)} ${g.to.format('DD/MM')}`}: <b>{g.a} – {g.b}</b>
                          {g.days ? ` (${g.days} ${t('leave.days').toLowerCase()})` : ''}
                        </div>
                      )
                    })}
                    {split && swapDates.length > 0 && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('leave.previewSwap')}</Typography.Text>}
                    {split && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('leave.previewSun')}</Typography.Text>}
                  </div>
                )}
                <Button type="primary" size="large" block disabled={!canAdd} loading={create.isPending} onClick={() => create.mutate()}>
                  {t('req.add')}{allIds.length > 0 ? ` (${allIds.length})` : ''}
                </Button>
              </Space>
            </div>
          </Col>
        </Row>

        {picked.data && allIds.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('leave.balanceOf')}{needHours > 0 ? ` · ${t('leave.needHours', { h: needHours })}` : ''}</Typography.Text>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              {allIds.map((id) => {
                const b = picked.data!.find((x) => x.employeeId === id)
                if (!b) return <Tag key={id} variant="filled">{id}: {t('leave.balanceNone')}</Tag>
                const over = needHours > 0 && reasonCode === 'CDR16' && b.remainingHours < needHours
                return (
                  <Tag key={id} variant="filled" color={b.remainingHours < 0 ? 'error' : over ? 'warning' : 'success'}>
                    {b.employeeId} · {b.fullName}: {b.remainingHours} {t('leave.hours')}{over ? ` — ${t('leave.overLimit')}` : ''}
                  </Tag>
                )
              })}
            </div>
          </div>
        )}
        <LateWarning date={range?.[0]} rule={selfRule} kind="leave" />
        {error && <Alert type="error" showIcon title={error} style={{ marginTop: 14 }} />}
        {result && (
          <Alert style={{ marginTop: 14 }} showIcon type={result.created > 0 ? (result.skipped.length ? 'warning' : 'success') : 'error'}
            title={t('req.createdCount', { n: result.created })} description={result.skipped.length > 0 ? <>{result.skipped.map(skipText).join(' · ')}{result.skipped.some((s) => s.reason === 'period_closed' || s.reason === 'self_service_closed') && <div style={{ marginTop: 6 }}><Link to="/attendance/complaints">{t('req.sendFeedback')}</Link></div>}</> : undefined} />
        )}
      </Card>

      <div className="list-table">
        <DataTable<LeaveDraftRow>
          rowKey="id" size="small" sticky={false} scroll={{ x: 1500 }} loading={drafts.isFetching}
          columns={columns} dataSource={drafts.data ?? []}
          rowSelection={{ selectedRowKeys: selected, onChange: (k) => setSelected(k as number[]) }}
          pagination={{ pageSize: 50, showSizeChanger: false }}
          locale={{ emptyText: <Empty description={t('leave.draftsEmpty')} /> }}
          toolbar={
            <Space wrap>
              <Typography.Text strong>{t('req.drafts')}</Typography.Text>
              <Tag variant="filled" color="processing">{drafts.data?.length ?? 0}</Tag>
              <Popconfirm title={t('req.confirmSubmit', { n: selected.length })} okText={t('req.submit')} cancelText={t('req.cancel')} onConfirm={() => submit.mutate()} disabled={selected.length === 0}
                description={lateCount > 0 ? <LateSubmitFields count={lateCount} value={late} onChange={setLate} complaintId={complaintId} /> : undefined}>
                <Button type="primary" disabled={selected.length === 0} loading={submit.isPending}>{t('req.submit')} ({selected.length})</Button>
              </Popconfirm>
              <Popconfirm title={t('req.confirmDelete', { n: selected.length })} okText={t('req.delete')} okButtonProps={{ danger: true }} cancelText={t('req.cancel')} onConfirm={() => remove.mutate()} disabled={selected.length === 0}>
                <Button danger disabled={selected.length === 0} loading={remove.isPending}>{t('req.delete')} ({selected.length})</Button>
              </Popconfirm>
            </Space>
          }
        />
      </div>
      <EditLeaveDraftModal row={editing} onClose={() => setEditing(null)} />
    </>
  )
}
