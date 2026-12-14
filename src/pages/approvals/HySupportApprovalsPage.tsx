import { useMemo, useState } from 'react'
import { Avatar, Button, Empty, Input, Popconfirm, Space, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { CarOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons'
import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import dayjs from 'dayjs'
import { hySupportRequests } from '../../api/hySupportRequests'
import type { HySupportExtra } from '../../api/hySupport'
import { useAuth } from '../../auth/AuthContext'
import { PageBanner } from '../../components/PageBanner'
import { PageTabs, usePageTab } from '../../components/PageTabs'
import { DataTable } from '../../components/DataTable'
import { useToast } from '../../hooks/useToast'

const same = (a?: string | null, b?: string | null) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase()
const COLOR = { pending: 'processing', approved: 'success', rejected: 'error', draft: 'default' } as const

/** Duyệt đăng ký ngày đi HY bổ sung: cùng chỗ với các màn duyệt đơn từ khác (chờ tôi duyệt / đã xử lý). */
export default function HySupportApprovalsPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const { user } = useAuth()
  const myId = (user?.userId ?? '').toString()
  const tabs = [{ key: 'pending', label: t('apr.tabPending') }, { key: 'done', label: t('apr.tabDone') }]
  const [tab, setTab] = usePageTab(tabs)
  const [reason, setReason] = useState('')
  const [selected, setSelected] = useState<number[]>([])

  const months = [0, 1, 2].map((i) => dayjs().subtract(i, 'month').format('YYYYMM'))
  const results = useQueries({ queries: months.map((m) => ({ queryKey: ['hy-support-req', 'list', m], queryFn: () => hySupportRequests.list(m), retry: false })) })
  const loading = results.some((r) => r.isFetching)
  const all = useMemo(() => {
    const seen = new Map<number, HySupportExtra>()
    results.forEach((r) => (r.data ?? []).forEach((x) => seen.set(x.id, x)))
    return [...seen.values()].filter((x) => x.status !== 'draft').sort((a, b) => b.date.localeCompare(a.date) || a.employeeId.localeCompare(b.employeeId))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results.map((r) => r.dataUpdatedAt).join(',')])
  const isMyTurn = (r: HySupportExtra) => r.status === 'pending' && r.step >= 1 && same(r.approverIds?.[r.step - 1], myId)
  const pending = all.filter(isMyTurn)
  const done = all.filter((r) => !isMyTurn(r) && (r.approverIds ?? []).some((i) => same(i, myId)))

  const errText = (e: unknown) => {
    const d = axios.isAxiosError(e) ? e.response?.data : undefined
    return t(`hysr.err.${d?.detail ?? d?.title}`, { defaultValue: t('hysr.err.generic') })
  }
  const refresh = () => { qc.invalidateQueries({ queryKey: ['hy-support-req'] }); qc.invalidateQueries({ queryKey: ['hy-support'] }); setSelected([]) }
  const approve = useMutation({ mutationFn: (ids: number[]) => hySupportRequests.approve(ids), onSuccess: () => { toast.success(t('hysr.approved')); refresh() }, onError: (e) => toast.error(errText(e)) })
  const reject = useMutation({ mutationFn: (v: { id: number; reason: string }) => hySupportRequests.reject([v.id], v.reason), onSuccess: () => { toast.success(t('hysr.rejected')); refresh() }, onError: (e) => toast.error(errText(e)) })

  const cols: ColumnsType<HySupportExtra> = [
    { title: t('hys.col.code'), dataIndex: 'employeeId', key: 'employeeId', width: 110 },
    { title: t('hys.col.name'), dataIndex: 'fullName', key: 'fullName', width: 190, render: (v: string | null) => (v ? <b>{v}</b> : '—') },
    { title: t('hys.col.dept'), dataIndex: 'department', key: 'department', width: 190, render: (v: string | null) => v || '—' },
    { title: t('hys.extra.date'), dataIndex: 'date', key: 'date', width: 105, render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: t('hys.extra.reason'), dataIndex: 'reason', key: 'reason', width: 240, ellipsis: { showTitle: true } },
    { title: t('hysr.by'), key: 'by', width: 150, render: (_: unknown, r: HySupportExtra) => r.createdBy || '—' },
    ...(tab === 'done' ? [{ title: t('hysr.status'), dataIndex: 'status', key: 'status', width: 120, render: (v: HySupportExtra['status'], r: HySupportExtra) => <Tag color={COLOR[v]} variant="filled" title={v === 'rejected' ? r.rejectReason ?? '' : ''}>{t(`hysr.st.${v}`)}</Tag> }] : []),
    ...(tab === 'pending' ? [{
      title: '', key: 'action', width: 150, fixed: 'right' as const,
      render: (_: unknown, r: HySupportExtra) => (
        <Space size={4}>
          <Button size="small" type="primary" icon={<CheckOutlined />} loading={approve.isPending} onClick={() => approve.mutate([r.id])}>{t('hysr.approve')}</Button>
          <Popconfirm title={<Input size="small" autoFocus maxLength={100} placeholder={t('hysr.rejectReason')} onChange={(e) => setReason(e.target.value)} />} okText={t('hysr.reject')}
            okButtonProps={{ danger: true }} onCancel={() => setReason('')}
            onConfirm={() => { if (reason.trim()) reject.mutate({ id: r.id, reason: reason.trim() }); else toast.warning(t('hysr.rejectReason')) }}>
            <Button size="small" danger icon={<CloseOutlined />} />
          </Popconfirm>
        </Space>
      ),
    }] : []),
  ]

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<CarOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.approvalHySupport')} subtitle={t('nav.approvalHySupportDesc')} />
      <PageTabs items={tabs.map((x) => (x.key === 'pending' && pending.length > 0 ? { ...x, label: `${x.label} (${pending.length})` } : x))} active={tab} onChange={setTab} />
      <div className="list-table">
        <DataTable<HySupportExtra> rowKey="id" size="small" sticky={false} loading={loading} columns={cols} dataSource={tab === 'pending' ? pending : done}
          rowSelection={tab === 'pending' ? { selectedRowKeys: selected, onChange: (k) => setSelected(k as number[]) } : undefined}
          scroll={{ x: 1200 }} filterResetKey={tab} locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('hys.extra.empty')} /> }}
          toolbar={(
            <Space wrap>
              <Typography.Text strong>{tab === 'pending' ? t('apr.tabPending') : t('apr.tabDone')}</Typography.Text>
              {tab === 'pending' && (
                <Popconfirm title={t('hysr.approveManyConfirm', { n: selected.length })} disabled={selected.length === 0} onConfirm={() => approve.mutate(selected)}>
                  <Button type="primary" disabled={selected.length === 0} loading={approve.isPending}>{t('hysr.approve')} ({selected.length})</Button>
                </Popconfirm>
              )}
            </Space>
          )} />
      </div>
    </div>
  )
}
