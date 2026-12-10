import { useState } from 'react'
import { Alert, Avatar, Button, Checkbox, Empty, Skeleton, Space, Typography } from 'antd'
import { EditOutlined, PlayCircleOutlined, ReloadOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { onbSign, type OnbOpened, type OnbPurpose, type OnbRow } from '../../api/onboarding'
import { AppModal } from '../../components/AppModal'
import { DataTable } from '../../components/DataTable'
import { filterTexts } from '../../components/ColumnFilter'
import { PageBanner } from '../../components/PageBanner'
import { UserAvatar } from '../../components/UserAvatar'
import { useToast } from '../../hooks/useToast'
import { OnbFilterBar } from './OnboardingFilters'
import { useOnbFilter } from './useOnbFilter'
import { OnboardingSignRunner, type RunEnd } from './OnboardingSignRunner'
import { OnbStatusTags } from './OnboardingShared'
import { deviceKey, onbErrorText, onbMessage } from './onboardingUtil'

const PAGE_SIZE = 20
const REFRESH_MS = 30_000

/** Màn ký trên tablet của HR: danh sách chờ ký (bảng + bộ lọc chuẩn, tự làm mới 30 giây) → chọn người → chế độ ký toàn màn hình. */
export default function OnboardingSignPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const f = useOnbFilter()
  const [pick, setPick] = useState<OnbRow | null>(null)
  const [checked, setChecked] = useState(false)
  const [run, setRun] = useState<{ opened: OnbOpened; row: OnbRow } | null>(null)

  const list = useQuery({
    queryKey: ['onb', 'pending', f.filter, f.page], queryFn: () => onbSign.pending({ ...f.filter, page: f.page, pageSize: PAGE_SIZE }), placeholderData: keepPreviousData, refetchInterval: REFRESH_MS, retry: false,
  })
  const person = useQuery({ queryKey: ['onb', 'person', pick?.employeeId], queryFn: () => onbSign.person(pick!.employeeId), enabled: !!pick, retry: false, gcTime: 0 })

  const leaveFullscreen = () => { if (document.fullscreenElement) document.exitFullscreen?.().catch(() => undefined) }
  const open = useMutation({
    mutationFn: ({ row, purpose }: { row: OnbRow; purpose: OnbPurpose }) => onbSign.open(row.employeeId, purpose, deviceKey()).then((opened) => ({ opened, row })),
    onSuccess: (r) => { setRun(r); setPick(null) },
    onError: async (e) => { leaveFullscreen(); toast.error((await onbErrorText(t, e)).text); void qc.invalidateQueries({ queryKey: ['onb'] }) },
  })
  const closeOther = useMutation({
    mutationFn: (id: string) => onbSign.closeByEmployee(id),
    onSuccess: () => { toast.success(t('onb.sessionClosed')); void qc.invalidateQueries({ queryKey: ['onb'] }) },
    onError: async (e) => toast.error((await onbErrorText(t, e)).text),
  })
  const start = (row: OnbRow, purpose: OnbPurpose) => {
    // Phải gọi ngay trong cú bấm thì trình duyệt mới cho vào toàn màn hình
    document.documentElement.requestFullscreen?.().catch(() => undefined)
    open.mutate({ row, purpose })
  }
  const choose = (r: OnbRow) => { setPick(r); setChecked(false) }

  const finished = (why: RunEnd) => {
    setRun(null); setChecked(false)
    leaveFullscreen()
    if (why === 'wrong') toast.info(t('onb.wrongSaved'))
    if (why === 'lost') toast.warning(t('onb.err.session_expired'))
    if (why === 'idle') toast.warning(t('onb.idleCancelled'))
    void qc.invalidateQueries({ queryKey: ['onb'] })
  }

  const v = person.data
  const blocked = v?.blockedReason
  const missing = v?.row.missing ?? pick?.missing ?? []

  const columns = [
    { title: t('onb.col.employee'), dataIndex: 'fullName', ...filterTexts<OnbRow>((r) => [`${r.fullName} · ${r.employeeId}`]), render: (_: unknown, r: OnbRow) => (
      <Space size={12}><UserAvatar name={r.fullName} src={r.photoUrl} size={48} preview={false} /><div><div style={{ fontWeight: 600, fontSize: 16 }}>{r.fullName}</div><div className="cell-muted">{r.employeeId}</div></div></Space>
    ) },
    { title: t('onb.department'), dataIndex: 'department' },
    { title: t('onb.startDate'), dataIndex: 'startDate', render: (d: string | null) => (d ? dayjs(d).format('DD/MM/YYYY') : '—') },
    { title: t('onb.col.status'), dataIndex: 'status', ...filterTexts<OnbRow>((r) => [t(`onb.status.${r.status}`)]), render: (_: unknown, r: OnbRow) => <OnbStatusTags row={r} /> },
    { title: '', fixed: 'right' as const, render: (_: unknown, r: OnbRow) => <Button type="primary" icon={<EditOutlined />} onClick={(e) => { e.stopPropagation(); choose(r) }}>{t('onb.signBtn')}</Button> },
  ]

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<EditOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />} title={t('onb.sign.title')} subtitle={t('onb.sign.subtitle')} extra={<Button icon={<ReloadOutlined />} loading={list.isFetching} onClick={() => list.refetch()}>{t('onb.refresh')}</Button>} />
      {list.isError && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={t('onb.loadFail')} action={<Button size="small" onClick={() => list.refetch()}>{t('onb.retry')}</Button>} />}
      {list.isLoading ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : (
        <DataTable<OnbRow> rowKey="employeeId" loading={list.isFetching} columns={columns} dataSource={list.data?.rows ?? []} scroll={{ x: 'max-content' }}
          locale={{ emptyText: <Empty description={t('onb.emptyPending')} /> }}
          onRow={(r) => ({ onClick: () => choose(r), style: { cursor: 'pointer' } })}
          toolbar={<OnbFilterBar f={f} noFuture={false} />}
          pagination={{ current: f.page, pageSize: PAGE_SIZE, total: list.data?.total ?? 0, showSizeChanger: false, showTotal: (n) => t('onb.total', { n }), onChange: f.setPage }} />
      )}

      <AppModal open={!!pick} onClose={() => setPick(null)} title={pick?.fullName ?? ''} subtitle={pick?.employeeId} icon={<EditOutlined />} size="sm" footer={null}>
        {pick && (
          <div>
            <div style={{ display: 'flex', gap: 18, alignItems: 'center', marginBottom: 14 }}>
              <UserAvatar name={pick.fullName} src={pick.photoUrl} size={110} />
              <div>
                <div style={{ fontSize: 22, fontWeight: 700 }}>{pick.fullName}</div>
                <div style={{ fontSize: 18 }}>{t('onb.last4')}: <b>{pick.last4 || '—'}</b></div>
                <div className="cell-muted">{pick.department}</div>
                <div style={{ marginTop: 6 }}><OnbStatusTags row={pick} /></div>
              </div>
            </div>
            {person.isLoading && <Skeleton active paragraph={{ rows: 2 }} />}
            {person.isError && <Alert type="error" showIcon message={t('onb.loadFail')} />}
            {pick.wrongInfoNote && <Alert type="warning" showIcon style={{ marginBottom: 10 }} message={t('onb.wrongNoteLabel', { note: pick.wrongInfoNote })} />}
            {missing.length > 0 && <Alert type="info" showIcon style={{ marginBottom: 10 }} message={t('onb.missingSoft', { fields: missing.map((x) => t(`onb.field.${x}`, { defaultValue: x })).join(', ') })} />}
            {v && blocked && (
              <Alert type="warning" showIcon style={{ marginBottom: 10 }}
                message={blocked === 'missing_data' ? t('onb.missingFix', { fields: missing.map((x) => t(`onb.field.${x}`, { defaultValue: x })).join(', ') }) : onbMessage(t, blocked)} />
            )}
            {v && !blocked && (
              <>
                <Checkbox checked={checked} onChange={(e) => setChecked(e.target.checked)} style={{ fontSize: 17, marginBottom: 14 }}>{t('onb.verified')}</Checkbox>
                <Space direction="vertical" style={{ width: '100%' }} size={10}>
                  {v.available.map((p) => (
                    <Button key={p} type={p === 'sign' ? 'primary' : 'default'} size="large" block icon={<PlayCircleOutlined />} style={{ height: 54, fontSize: 18 }}
                      disabled={!checked} loading={open.isPending} onClick={() => start(v.row, p)}>{t(`onb.start.${p}`)}</Button>
                  ))}
                </Space>
              </>
            )}
            {(pick.busy || v?.row.busy) && (
              <Alert type="info" showIcon style={{ marginTop: 12 }} message={t('onb.busyOther')}
                action={<Button size="small" loading={closeOther.isPending} onClick={() => closeOther.mutate(pick.employeeId)}>{t('onb.closeOther')}</Button>} />
            )}
            <Typography.Paragraph type="secondary" style={{ marginTop: 14, marginBottom: 0 }}>{t('onb.verifyHint')}</Typography.Paragraph>
          </div>
        )}
      </AppModal>

      {run && <OnboardingSignRunner opened={run.opened} row={run.row} onClose={finished} />}
    </div>
  )
}
