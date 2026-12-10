import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Avatar, Button, DatePicker, Descriptions, Modal, Popconfirm, Segmented, Select, Space, Table, Tag, Tooltip, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { HistoryOutlined, ReloadOutlined, SwapOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { erpRequestSync, type ErpSyncItem, type ErpSyncLog, type SyncKind } from '../../api/erpRequestSync'
import { adminError } from '../../api/userAdmin'
import { PageBanner } from '../../components/PageBanner'
import { useToast } from '../../hooks/useToast'

const KINDS: SyncKind[] = ['overtime', 'leave', 'finger']
const STATUS_COLOR: Record<string, string> = { pending: 'default', ok: 'success', failed: 'error', need_manual: 'warning', skipped: 'default' }
const CMS_COLOR: Record<string, string> = { waiting: 'processing', approved: 'success', rejected: 'error', deleted: 'default' }
const ERP_COLOR: Record<string, string> = { none: 'default', registered: 'blue', confirmed: 'success' }
const fmt = (v: string | null | undefined) => (v ? dayjs(v).format('HH:mm DD/MM/YYYY') : '')
const day = (v: string | null | undefined) => (v ? dayjs(v).format('DD/MM/YYYY') : '')
/** Lỗi thô (mã của CMS hoặc câu của proc ERP) → khoá giải thích dễ hiểu; null = không nhận ra, hiện nguyên văn. */
const explainKey = (raw: string): string | null => {
  const s = raw.toLowerCase()
  for (const k of ['all_days_off', 'emp_not_in_erp', 'leave_type_unmapped', 'time_invalid', 'hours_invalid', 'date_invalid', 'saved_but_not_found', 'busy']) if (s.includes(k)) return k
  if (s.includes('giờ làm việc tiêu chuẩn chưa được đăng ký')) return 'no_work_type'
  if (s.includes('không phải') && s.includes('보건휴가')) return 'health'
  if (s.includes('ngày nghỉ không thể')) return 'day_off'
  return null
}

/**
 * Theo dõi đồng bộ đơn CMS → ERP. "Đồng bộ thử" gọi proc ERP thật rồi ROLLBACK, không để lại gì trên ERP; kết quả từng đơn xem ở Nhật ký.
 * "Ghi thật" chỉ bật khi ErpRequestSync:AllowCommit = true. Chọn dòng = chỉ đồng bộ các đơn đã chọn; không chọn = cả loại đơn trong cấu hình.
 */
export default function ErpRequestSyncPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const [kind, setKind] = useState<SyncKind>('overtime')
  const [range, setRange] = useState<[Dayjs, Dayjs]>([dayjs().subtract(7, 'day'), dayjs()])
  const [status, setStatus] = useState<string | undefined>()
  const [selected, setSelected] = useState<number[]>([])
  const [logFor, setLogFor] = useState<{ id?: number } | null>(null)

  const from = range[0].format('YYYY-MM-DD')
  const to = range[1].format('YYYY-MM-DD')
  const st = useQuery({ queryKey: ['erp-req-sync', 'status'], queryFn: erpRequestSync.status, refetchInterval: (q) => (q.state.data?.running ? 3_000 : 15_000) })
  const items = useQuery({ queryKey: ['erp-req-sync', 'items', kind, from, to, status], queryFn: () => erpRequestSync.items(kind, from, to, status), retry: false })
  const logs = useQuery({
    queryKey: ['erp-req-sync', 'logs', kind, logFor?.id], queryFn: () => erpRequestSync.logs(kind, logFor?.id, 100), enabled: logFor !== null, retry: false,
  })

  const explain = (raw: string) => { const k = explainKey(raw); return k ? t(`ers.explain.${k}`) : raw }
  const errText = (e: unknown) => { const { detail, code } = adminError(e); return t(`ers.err.${code}`, { detail, defaultValue: t('ers.err.generic', { code }) }) }
  const run = useMutation({
    mutationFn: ({ commit, ids }: { commit: boolean; ids?: number[] }) => erpRequestSync.run(kind, commit, ids ?? selected),
    onSuccess: (_r, { commit }) => {
      toast.info(t(commit ? 'ers.startedCommit' : 'ers.startedDry'))
      void qc.invalidateQueries({ queryKey: ['erp-req-sync', 'status'] })
    },
    onError: (e) => toast.error(errText(e)),
  })

  const undo = useMutation({
    mutationFn: ({ commit, ids }: { commit: boolean; ids: number[] }) => erpRequestSync.undo(kind, commit, ids),
    onSuccess: () => { toast.info(t('ers.startedUndo')); void qc.invalidateQueries({ queryKey: ['erp-req-sync', 'status'] }); setSelected([]) },
    onError: (e) => toast.error(errText(e)),
  })

  const job = useMutation({
    mutationFn: (enabled: boolean) => erpRequestSync.setJob(enabled),
    onSuccess: (r) => { toast.success(t(r.enabled ? 'ers.jobOn' : 'ers.jobOff')); void qc.invalidateQueries({ queryKey: ['erp-req-sync', 'status'] }) },
    onError: (e) => toast.error(errText(e)),
  })

  const s = st.data
  // Lượt chạy nền xong (running true → false): nạp lại bảng, nhật ký và báo kết quả
  const wasRunning = useRef(false)
  useEffect(() => {
    if (!s) return
    if (wasRunning.current && !s.running) {
      void qc.invalidateQueries({ queryKey: ['erp-req-sync'] })
      if (s.lastError) toast.error(t('ers.lastError', { e: s.lastError }))
      else if (s.last) toast.success(t(s.last.committed ? 'ers.doneCommit' : 'ers.doneDry', { c: s.last.checked, d: s.last.done, f: s.last.failed, s: s.last.unchanged }))
    }
    wasRunning.current = s.running
  }, [s, qc, toast, t])
  const canRun = !!s && s.configured && s.kinds.includes(kind) && !s.running
  const selectedCount = selected.length

  const columns = useMemo<ColumnsType<ErpSyncItem>>(() => [
    { title: t('ers.col.id'), dataIndex: 'cmsId', width: 80 },
    { title: t('ers.col.emp'), dataIndex: 'employeeId', width: 110 },
    { title: t('ers.col.date'), width: 150, render: (_, r) => (r.toDate && r.toDate !== r.formDate ? `${day(r.formDate)} → ${day(r.toDate)}` : day(r.formDate)) },
    { title: t('ers.col.time'), width: 110, render: (_, r) => (r.timeFrom || r.timeTo ? `${r.timeFrom ?? ''} – ${r.timeTo ?? ''}` : '') },
    { title: t('ers.col.qty'), dataIndex: 'hours', width: 70, render: (v: number | null) => (v == null ? '' : v) },
    { title: t('ers.col.type'), width: 90, render: (_, r) => r.reasonCode ?? r.shift ?? '' },
    { title: t('ers.col.approver'), dataIndex: 'approverId', width: 110 },
    { title: t('ers.col.cms'), dataIndex: 'cmsState', width: 100, render: (v: string) => <Tag color={CMS_COLOR[v] ?? 'default'}>{t(`ers.cms.${v}`, { defaultValue: v })}</Tag> },
    { title: t('ers.col.erp'), dataIndex: 'erpState', width: 110, render: (v: string, r) => (
      <Tooltip title={r.erpAppSeq ? `Seq ${r.erpAppSeq}` : undefined}><Tag color={ERP_COLOR[v] ?? 'default'}>{t(`ers.erp.${v}`, { defaultValue: v })}</Tag></Tooltip>
    ) },
    { title: t('ers.col.status'), dataIndex: 'status', width: 120, render: (v: string) => <Tag color={STATUS_COLOR[v] ?? 'default'}>{t(`ers.status.${v}`, { defaultValue: v })}</Tag> },
    { title: t('ers.col.tries'), dataIndex: 'attempts', width: 70 },
    { title: t('ers.col.error'), dataIndex: 'lastError', ellipsis: true, render: (v: string | null) => (v ? <Tooltip title={v}><span>{explain(v)}</span></Tooltip> : '') },
    { title: t('ers.col.last'), dataIndex: 'lastSyncAt', width: 140, render: (v: string | null) => fmt(v) },
    { title: '', width: 90, render: (_, r) => <Button size="small" icon={<HistoryOutlined />} onClick={() => setLogFor({ id: r.cmsId })}>{t('ers.log')}</Button> },
  ], [t])

  const one = logFor?.id !== undefined
  const row = one ? items.data?.find((x) => x.cmsId === logFor.id) : undefined
  const logColumns: ColumnsType<ErpSyncLog> = [
    { title: t('ers.col.last'), dataIndex: 'at', width: 140, render: (v: string) => fmt(v) },
    ...(one ? [] : [
      { title: t('ers.col.id'), dataIndex: 'cmsId', width: 70 },
      { title: t('ers.col.emp'), dataIndex: 'employeeId', width: 100 },
      { title: t('ers.col.date'), width: 130, render: (_: unknown, r: ErpSyncLog) => (r.toDate && r.toDate !== r.formDate ? `${day(r.formDate)} → ${day(r.toDate)}` : day(r.formDate)) },
      { title: t('ers.col.time'), width: 100, render: (_: unknown, r: ErpSyncLog) => (r.timeFrom || r.timeTo ? `${r.timeFrom ?? ''} – ${r.timeTo ?? ''}` : '') },
      { title: t('ers.col.qty'), dataIndex: 'hours', width: 60, render: (v: number | null) => (v == null ? '' : v) },
      { title: t('ers.col.type'), width: 80, render: (_: unknown, r: ErpSyncLog) => r.reasonCode ?? r.shift ?? '' },
      { title: t('ers.col.approver'), dataIndex: 'approverId', width: 100 },
      { title: t('ers.col.cms'), dataIndex: 'cmsState', width: 90, render: (v: string) => <Tag color={CMS_COLOR[v] ?? 'default'}>{t(`ers.cms.${v}`, { defaultValue: v })}</Tag> },
    ] as ColumnsType<ErpSyncLog>),
    { title: t('ers.logCol.action'), dataIndex: 'action', width: 90 },
    { title: t('ers.logCol.mode'), dataIndex: 'committed', width: 90, render: (v: boolean) => <Tag color={v ? 'blue' : 'default'}>{v ? t('ers.modeCommit') : t('ers.modeDry')}</Tag> },
    { title: t('ers.logCol.ok'), dataIndex: 'ok', width: 70, render: (v: boolean) => <Tag color={v ? 'success' : 'error'}>{v ? 'OK' : t('ers.fail')}</Tag> },
    { title: 'ERP', dataIndex: 'database', width: 120 },
    { title: t('ers.logCol.seq'), dataIndex: 'erpAppSeq', width: 90 },
    { title: t('ers.logCol.detail'), dataIndex: 'detail', width: 360, render: (v: string | null) => {
      const k = v ? explainKey(v) : null
      return <Typography.Text style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{k ? <>{t(`ers.explain.${k}`)}<br /><Typography.Text type="secondary">{v}</Typography.Text></> : (v ?? '')}</Typography.Text>
    } },
    { title: t('ers.logCol.by'), dataIndex: 'by', width: 110 },
  ]

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<SwapOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />} title={t('nav.erpRequestSync')} subtitle={t('nav.erpRequestSyncDesc')} />
      {s && (
        <Alert
          style={{ marginBottom: 12 }}
          type={!s.configured ? 'error' : s.allowCommit ? 'warning' : 'info'}
          showIcon
          title={!s.configured ? t('ers.notConfigured') : t('ers.statusLine', { db: s.expectedDatabase ?? '?', mode: s.allowCommit ? t('ers.modeCommit') : t('ers.dryOnly'), kinds: s.kinds.join(', ') || '—', confirm: s.confirmEnabled ? t('ers.on') : t('ers.off') })}
          description={s.running ? t('ers.running') : s.lastError ? t('ers.lastError', { e: s.lastError }) : s.last ? t('ers.lastRun', { at: fmt(s.lastAt), c: s.last.checked, d: s.last.done, f: s.last.failed, s: s.last.unchanged, sk: s.last.skipped }) : undefined}
        />
      )}
      <Space wrap style={{ marginBottom: 12 }}>
        <Segmented value={kind} onChange={(v) => { setKind(v as SyncKind); setSelected([]) }} options={KINDS.map((k) => ({ value: k, label: t(`ers.kind.${k}`) }))} />
        <DatePicker.RangePicker allowClear={false} value={range} onChange={(v) => v?.[0] && v?.[1] && setRange([v[0], v[1]])} format="DD/MM/YYYY" />
        <Select allowClear placeholder={t('ers.col.status')} style={{ width: 150 }} value={status} onChange={setStatus}
          options={['pending', 'ok', 'failed', 'need_manual'].map((v) => ({ value: v, label: t(`ers.status.${v}`) }))} />
        <Button icon={<ReloadOutlined />} onClick={() => { void items.refetch(); void st.refetch() }}>{t('ers.reload')}</Button>
        <Tooltip title={!canRun ? t('ers.cannotRun') : t('ers.dryHint')}>
          <Button type="primary" icon={<SwapOutlined />} loading={run.isPending || !!s?.running} disabled={!canRun} onClick={() => run.mutate({ commit: false })}>
            {selectedCount > 0 ? t('ers.syncDrySel', { n: selectedCount }) : t('ers.syncDry')}
          </Button>
        </Tooltip>
        <Popconfirm title={t('ers.undoConfirm', { n: selectedCount, db: s?.expectedDatabase ?? '' })} okText={t('ers.undo')} onConfirm={() => undo.mutate({ commit: !!s?.allowCommit, ids: selected })}
          disabled={!canRun || selectedCount === 0}>
          <Tooltip title={t('ers.undoHint')}><Button disabled={!canRun || selectedCount === 0} loading={undo.isPending}>{t('ers.undo')}{selectedCount > 0 ? ` (${selectedCount})` : ''}</Button></Tooltip>
        </Popconfirm>
        <Popconfirm title={t('ers.commitConfirm', { db: s?.expectedDatabase ?? '' })} okText={t('ers.commit')} onConfirm={() => run.mutate({ commit: true })} disabled={!canRun || !s?.allowCommit}>
          <Button danger disabled={!canRun || !s?.allowCommit} loading={run.isPending}>{t('ers.commit')}</Button>
        </Popconfirm>
        <Button icon={<HistoryOutlined />} onClick={() => setLogFor({})}>{t('ers.logAll')}</Button>
        <Popconfirm
          title={s?.enabled ? t('ers.jobOffConfirm') : t(s?.allowCommit ? 'ers.jobOnConfirmCommit' : 'ers.jobOnConfirmDry', { db: s?.expectedDatabase ?? '', n: s?.intervalMinutes ?? 30 })}
          okText={s?.enabled ? t('ers.jobOffBtn') : t('ers.jobOnBtn')} onConfirm={() => job.mutate(!s?.enabled)} disabled={!s?.configured}>
          <Button type={s?.enabled ? 'default' : 'primary'} danger={!!s?.enabled} loading={job.isPending} disabled={!s?.configured}>{s?.enabled ? t('ers.jobOffBtn') : t('ers.jobOnBtn')}</Button>
        </Popconfirm>
        {s && <Tag color={s.enabled ? 'success' : 'default'}>{s.enabled ? t('ers.jobStateOn', { n: s.intervalMinutes }) : t('ers.jobStateOff')}</Tag>}
      </Space>
      {items.isError && <Alert type="error" showIcon style={{ marginBottom: 12 }} title={errText(items.error)} />}
      <Table<ErpSyncItem>
        size="small" rowKey="cmsId" loading={items.isLoading} columns={columns} dataSource={items.data ?? []} scroll={{ x: 1400 }}
        rowSelection={{ selectedRowKeys: selected, onChange: (k) => setSelected(k as number[]) }}
        pagination={{ pageSize: 50, showSizeChanger: true, showTotal: (n) => t('ers.total', { n }) }}
      />
      <Modal
        open={logFor !== null} onCancel={() => setLogFor(null)} footer={null} width={one ? 1100 : 'min(1600px, 96vw)'} destroyOnHidden
        title={one ? t('ers.syncTitleOne', { id: logFor?.id }) : t('ers.logTitleAll')}
      >
        {one && (
          <>
            {row ? (
              <Descriptions size="small" bordered column={3} style={{ marginBottom: 12 }}>
                <Descriptions.Item label={t('ers.col.emp')}>{row.employeeId}</Descriptions.Item>
                <Descriptions.Item label={t('ers.col.date')}>{row.toDate && row.toDate !== row.formDate ? `${day(row.formDate)} → ${day(row.toDate)}` : day(row.formDate)}</Descriptions.Item>
                <Descriptions.Item label={t('ers.col.time')}>{row.timeFrom || row.timeTo ? `${row.timeFrom ?? ''} – ${row.timeTo ?? ''}` : ''}</Descriptions.Item>
                <Descriptions.Item label={t('ers.col.qty')}>{row.hours ?? ''}</Descriptions.Item>
                <Descriptions.Item label={t('ers.col.type')}>{row.reasonCode ?? row.shift ?? ''}</Descriptions.Item>
                <Descriptions.Item label={t('ers.col.approver')}>{row.approverId ?? ''}</Descriptions.Item>
                <Descriptions.Item label={t('ers.col.cms')}><Tag color={CMS_COLOR[row.cmsState] ?? 'default'}>{t(`ers.cms.${row.cmsState}`, { defaultValue: row.cmsState })}</Tag></Descriptions.Item>
                <Descriptions.Item label={t('ers.col.erp')}><Tag color={ERP_COLOR[row.erpState] ?? 'default'}>{t(`ers.erp.${row.erpState}`, { defaultValue: row.erpState })}</Tag>{row.erpAppSeq ? ` Seq ${row.erpAppSeq}` : ''}</Descriptions.Item>
                <Descriptions.Item label={t('ers.col.status')}><Tag color={STATUS_COLOR[row.status] ?? 'default'}>{t(`ers.status.${row.status}`, { defaultValue: row.status })}</Tag>{row.attempts > 0 ? ` · ${t('ers.col.tries')}: ${row.attempts}` : ''}</Descriptions.Item>
                {row.reason && <Descriptions.Item label={t('ers.reason')} span={3}>{row.reason}</Descriptions.Item>}
                {row.lastError && <Descriptions.Item label={t('ers.col.error')} span={3}><Typography.Text type="danger">{explain(row.lastError)}<br /><Typography.Text type="secondary">{row.lastError}</Typography.Text></Typography.Text></Descriptions.Item>}
              </Descriptions>
            ) : null}
            <Space style={{ marginBottom: 12 }}>
              <Button type="primary" icon={<SwapOutlined />} loading={run.isPending || !!s?.running} disabled={!canRun} onClick={() => run.mutate({ commit: false, ids: [logFor!.id!] })}>{t('ers.syncDryOne')}</Button>
              <Popconfirm title={t('ers.commitConfirm', { db: s?.expectedDatabase ?? '' })} okText={t('ers.commit')} onConfirm={() => run.mutate({ commit: true, ids: [logFor!.id!] })} disabled={!canRun || !s?.allowCommit}>
                <Button danger disabled={!canRun || !s?.allowCommit} loading={run.isPending}>{t('ers.commit')}</Button>
              </Popconfirm>
              <Button icon={<ReloadOutlined />} onClick={() => { void logs.refetch(); void items.refetch() }}>{t('ers.reload')}</Button>
            </Space>
          </>
        )}
        <Table<ErpSyncLog> size="small" rowKey="id" loading={logs.isLoading} columns={logColumns} dataSource={logs.data ?? []} pagination={{ pageSize: 20 }} scroll={{ x: one ? 1000 : 1900 }} />
      </Modal>
    </div>
  )
}
