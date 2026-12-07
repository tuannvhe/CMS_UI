import { useEffect, useState } from 'react'
import { Alert, Button, Descriptions, Empty, Input, Skeleton, Space, Table, Tag, Typography } from 'antd'
import { PrinterOutlined, UserOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { onbAdmin, onbForms } from '../../api/onboarding'
import { OnbChecklistInline } from './OnboardingChecklist'
import { detailKey } from './onboardingChecklistApi'
import { AppModal } from '../../components/AppModal'
import { UserAvatar } from '../../components/UserAvatar'
import { useToast } from '../../hooks/useToast'
import { OnbStatusTags } from './OnboardingShared'
import { onbErrorText } from './onboardingUtil'

const dt = (s: string | null | undefined, f = 'DD/MM/YYYY HH:mm') => (s ? dayjs(s).format(f) : '—')

/** Chi tiết một người (hộp thoại chuẩn AppModal): thông tin đã xác nhận (CCCD che giữa), loại Staff / công nhân, chữ ký xem mờ, đồng ý, in, checklist, các nút yêu cầu; Huỷ / Cho ký lại chỉ hiện với admin. */
export function OnboardingPersonModal({ employeeId, isAdmin, onClose, onPrint }: { employeeId: string | null; isAdmin: boolean; onClose: () => void; onPrint?: (employeeId: string) => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: detailKey(employeeId ?? ''), queryFn: () => onbForms.person(employeeId!), enabled: !!employeeId, retry: false })
  const d = q.data
  const [sigUrl, setSigUrl] = useState<string | null>(null)
  const [reasonFor, setReasonFor] = useState<'cancel' | 'resign' | null>(null)
  const [reason, setReason] = useState('')

  const active = d?.signatures.find((s) => s.status === 'active')
  useEffect(() => {
    if (!employeeId || !active) { setSigUrl(null); return }
    let url: string | null = null
    let off = false
    onbForms.signaturePreview(employeeId).then((u) => { if (off) URL.revokeObjectURL(u); else { url = u; setSigUrl(u) } }).catch(() => setSigUrl(null))
    return () => { off = true; if (url) URL.revokeObjectURL(url) }
  }, [employeeId, active?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => { void qc.invalidateQueries({ queryKey: ['onb'] }) }
  const onErr = async (e: unknown) => toast.error((await onbErrorText(t, e)).text)
  const request = useMutation({ mutationFn: (k: 'request-reconfirm' | 'request-reconsent' | 'reopen') => onbForms.request(employeeId!, k), onSuccess: () => { toast.success(t('onb.requested')); refresh() }, onError: onErr })
  const admin = useMutation({
    mutationFn: () => (reasonFor === 'cancel' ? onbAdmin.cancelSignature(employeeId!, reason.trim()) : onbAdmin.allowResign(employeeId!, reason.trim())),
    onSuccess: () => { toast.success(t('onb.saved')); setReasonFor(null); setReason(''); refresh() }, onError: onErr,
  })

  const values = d ? Object.entries(d.values).filter(([, v]) => v) : []

  return (
    <AppModal open={!!employeeId} onClose={onClose} size="xl" icon={<UserOutlined />} title={d ? d.row.fullName : t('onb.personTitle')} subtitle={d ? `${d.row.employeeId}${d.row.department ? ` · ${d.row.department}` : ''}` : employeeId} footer={null}>
      {q.isLoading && <Skeleton active paragraph={{ rows: 8 }} />}
      {q.isError && <Alert type="error" showIcon message={t('onb.loadFail')} action={<Button size="small" onClick={() => q.refetch()}>{t('onb.retry')}</Button>} />}
      {d && (
        <Space direction="vertical" size={18} style={{ width: '100%' }}>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <UserAvatar name={d.row.fullName} src={d.row.photoUrl} size={84} />
            <div style={{ flex: 1 }}>
              <OnbStatusTags row={d.row} />
              <div className="cell-muted" style={{ marginTop: 6 }}>{d.row.department} · {t('onb.startDate')}: {d.row.startDate ? dayjs(d.row.startDate).format('DD/MM/YYYY') : '—'} · {t('onb.last4')}: {d.row.last4 || '—'}</div>
              <div style={{ marginTop: 8 }}>
                <span style={{ marginRight: 8 }}>{t('onb.empType')}:</span>
                <Tag color={d.empType === 'worker' ? 'orange' : 'blue'} style={{ margin: 0 }}>{t(`onb.type.${d.empType}`)}</Tag>
                <span className="cell-muted" style={{ marginLeft: 8, fontSize: 13 }}>{t('onb.typeAuto')}</span>
              </div>
            </div>
          </div>

          {d.row.status === 'changed' && <Alert type="warning" showIcon message={t('onb.changedWarn')} />}
          {d.row.status === 'wronginfo' && <Alert type="warning" showIcon message={t('onb.wrongNoteLabel', { note: d.row.wrongInfoNote ?? '' })} />}
          {d.row.missing.length > 0 && <Alert type="warning" showIcon message={t('onb.missingFix', { fields: d.row.missing.map((f) => t(`onb.field.${f}`, { defaultValue: f })).join(', ') })} />}

          <Space wrap>
            {onPrint && <Button type="primary" icon={<PrinterOutlined />} onClick={() => onPrint(employeeId!)}>{t('onb.printBtn')}</Button>}
            <Button disabled={!active} loading={request.isPending} onClick={() => request.mutate('request-reconfirm')}>{t('onb.act.reconfirm')}</Button>
            <Button disabled={!active} loading={request.isPending} onClick={() => request.mutate('request-reconsent')}>{t('onb.act.reconsent')}</Button>
            {d.row.status === 'wronginfo' && <Button type="primary" loading={request.isPending} onClick={() => request.mutate('reopen')}>{t('onb.act.reopen')}</Button>}
            {isAdmin && <Button danger disabled={!active} onClick={() => { setReasonFor('cancel'); setReason('') }}>{t('onb.act.cancelSig')}</Button>}
            {isAdmin && <Button disabled={!!active || d.signatures.length === 0} onClick={() => { setReasonFor('resign'); setReason('') }}>{t('onb.act.allowResign')}</Button>}
          </Space>

          <section>
            <Typography.Title level={5}>{t('onb.sec.info')}{d.snapshotVersion ? <Tag style={{ marginLeft: 8 }}>{t('onb.snapshotVer', { v: d.snapshotVersion })}</Tag> : null}</Typography.Title>
            <Descriptions bordered size="small" column={1} items={values.map(([k, v]) => ({ key: k, label: t(`onb.field.${k}`, { defaultValue: k }), children: v }))} />
          </section>

          <section>
            <Typography.Title level={5}>{t('onb.sec.signature')}</Typography.Title>
            {active && sigUrl ? <img src={sigUrl} alt={t('onb.sigPreview')} draggable={false} onContextMenu={(e) => e.preventDefault()} style={{ maxWidth: 360, border: '1px solid var(--ant-color-border, #d9d9d9)', borderRadius: 8, background: '#fff' }} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={active ? t('onb.loading') : t('onb.noActiveSig')} />}
            <Table size="small" style={{ marginTop: 10 }} rowKey="id" pagination={false} dataSource={d.signatures}
              columns={[
                { title: t('onb.col.signedAt'), dataIndex: 'signedAt', render: (v: string) => dt(v) },
                { title: t('onb.col.status'), dataIndex: 'status', render: (v: string) => <Tag color={v === 'active' ? 'green' : v === 'cancelled' ? 'red' : 'default'}>{t(`onb.sigStatus.${v}`, { defaultValue: v })}</Tag> },
                { title: t('onb.col.witness'), dataIndex: 'witnessUserId' },
                { title: t('onb.col.cancel'), render: (_: unknown, r) => (r.cancelledAt ? `${dt(r.cancelledAt)} · ${r.cancelledBy ?? ''} · ${r.cancelReason ?? ''}` : '') },
              ]} />
          </section>

          <section>
            <Typography.Title level={5}>{t('onb.sec.consents')}</Typography.Title>
            <Table size="small" rowKey="id" pagination={false} dataSource={d.consents} locale={{ emptyText: t('onb.none') }}
              columns={[
                { title: t('onb.col.form'), dataIndex: 'formCode', render: (v: string) => t(`onb.form.${v}`, { defaultValue: v }) },
                { title: t('onb.col.version'), dataIndex: 'templateVersion' },
                { title: t('onb.col.source'), dataIndex: 'source' },
                { title: t('onb.col.consentedAt'), dataIndex: 'consentedAt', render: (v: string) => dt(v) },
              ]} />
          </section>

          <section>
            <Typography.Title level={5}>{t('onb.sec.checklist')}</Typography.Title>
            <OnbChecklistInline employeeId={d.row.employeeId} isAdmin={isAdmin} />
          </section>

          <section>
            <Typography.Title level={5}>{t('onb.sec.prints')}</Typography.Title>
            <Table size="small" rowKey="printCode" pagination={false} dataSource={d.printLog} locale={{ emptyText: t('onb.none') }} scroll={{ x: 'max-content' }}
              columns={[
                { title: t('onb.col.printCode'), dataIndex: 'printCode', render: (v: string) => <Typography.Text copyable code>{v}</Typography.Text> },
                { title: t('onb.col.form'), dataIndex: 'formCode', render: (v: string) => t(`onb.form.${v}`, { defaultValue: v }) },
                { title: t('onb.col.withSig'), render: (_: unknown, r) => (r.withSignature ? <Tag color="green">{t('onb.yes')}</Tag> : <Tag color="orange">{t(`onb.noSign.${r.noSignReason ?? ''}`, { defaultValue: r.noSignReason ?? t('onb.no') })}</Tag>) },
                { title: t('onb.col.printedBy'), dataIndex: 'printedBy' },
                { title: t('onb.col.printedAt'), dataIndex: 'printedAt', render: (v: string) => dt(v) },
              ]} />
          </section>
        </Space>
      )}

      <AppModal open={reasonFor !== null} onClose={() => setReasonFor(null)} size="sm" title={reasonFor === 'cancel' ? t('onb.act.cancelSig') : t('onb.act.allowResign')}
        okText={t('onb.confirm')} cancelText={t('onb.cancel')} danger={reasonFor === 'cancel'} okDisabled={reason.trim().length < 3} okLoading={admin.isPending} onOk={() => admin.mutate()}>
        <p>{reasonFor === 'cancel' ? t('onb.cancelHint') : t('onb.resignHint')}</p>
        <Input.TextArea rows={3} maxLength={300} showCount value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('onb.reason')} />
      </AppModal>
    </AppModal>
  )
}
