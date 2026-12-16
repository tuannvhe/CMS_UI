import { useState } from 'react'
import { Button, Popconfirm, Space, Table, Tag } from 'antd'
import { EyeOutlined, PlayCircleOutlined } from '@ant-design/icons'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { adminError } from '../../api/userAdmin'
import { erpLeaverSync, type ErpLeaverPreview, type ErpLeaverRow } from '../../api/orgModel'
import { useToast } from '../../hooks/useToast'

/** Đồng bộ nghỉ việc CMS → ERP: xem trước (không ghi) rồi bấm ghi. Chỉ người có ngày nghỉ HR nhập, tối đa 100 người một lượt. */
export function ErpLeaverSyncCard() {
  const { t } = useTranslation()
  const msg = useToast()
  const [data, setData] = useState<ErpLeaverPreview | null>(null)
  const errText = (e: unknown) => {
    const c = adminError(e).code
    return c === 'job_busy' ? t('om.job.busy') : c === 'erp_write_not_configured' ? t('idcSync.notConfigured') : c === 'user_seq_missing' ? t('idcSync.userSeq') : t('om.err.generic')
  }
  const preview = useMutation({ mutationFn: erpLeaverSync.preview, onSuccess: setData, onError: (e) => msg.error(errText(e)) })
  const run = useMutation({
    mutationFn: erpLeaverSync.run,
    onSuccess: (r) => { msg.success(t('erpLeaver.ran', { d: r.done, f: r.failed, r: r.remaining })); preview.mutate() },
    onError: (e) => msg.error(errText(e)),
  })
  const color = { ready: 'blue', done: 'green', failed: 'red' } as const
  return (
    <div style={{ padding: 18, background: 'var(--c-surface)', border: '1px solid var(--c-border)', borderRadius: 14 }}>
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <b>{t('erpLeaver.title')}</b>
        <span className="cell-muted">{t('erpLeaver.note', { db: data?.target ?? '—' })}</span>
        <Space wrap>
          <Button icon={<EyeOutlined />} loading={preview.isPending} onClick={() => preview.mutate()}>{t('erpLeaver.preview')}</Button>
          <Popconfirm title={t('erpLeaver.confirm', { db: data?.target ?? '—' })} okText={t('erpLeaver.run')} cancelText={t('om.cancel')} onConfirm={() => run.mutate()} disabled={!data || data.candidates === 0}>
            <Button type="primary" icon={<PlayCircleOutlined />} loading={run.isPending} disabled={!data || data.candidates === 0}>{t('erpLeaver.run')}</Button>
          </Popconfirm>
        </Space>
        {data && (
          <>
            <span className="cell-muted">{t('erpLeaver.summary', { n: data.candidates, o: data.alreadyRetiredOrNotInErp, w: data.withoutEndDate })}</span>
            <Table<ErpLeaverRow>
              size="small" rowKey="empId" dataSource={data.rows} pagination={{ pageSize: 20, showSizeChanger: false }} locale={{ emptyText: t('erpLeaver.empty') }}
              columns={[
                { title: t('erpLeaver.col.code'), dataIndex: 'empId', width: 110 },
                { title: t('erpLeaver.col.name'), dataIndex: 'name' },
                { title: t('erpLeaver.col.date'), dataIndex: 'endDate', width: 110 },
                { title: t('erpLeaver.col.source'), dataIndex: 'dateSource', width: 150, render: (s: ErpLeaverRow['dateSource']) => <Tag color={s === 'hr' ? 'green' : 'orange'}>{t(`erpLeaver.src.${s}`)}</Tag> },
                { title: t('erpLeaver.col.status'), dataIndex: 'status', render: (s: ErpLeaverRow['status'], r) => <Tag color={color[s]} title={r.error ?? undefined}>{t(`erpLeaver.st.${s}`)}{r.error ? `: ${r.error}` : ''}</Tag> },
              ]}
            />
          </>
        )}
      </Space>
    </div>
  )
}
