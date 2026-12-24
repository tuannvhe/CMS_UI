import { useState } from 'react'
import { Alert, Button, Popconfirm, Select, Space, Statistic, Table, Tag, Card } from 'antd'
import { ExperimentOutlined, EyeOutlined, PlayCircleOutlined, RollbackOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { adminError } from '../../api/userAdmin'
import { erpCmsSync, type CmsDeptRow, type CmsRollbackResult, type CmsSyncPreview, type CmsSyncRow, type CmsSyncRunInfo } from '../../api/orgModel'
import { useToast } from '../../hooks/useToast'
import { foldFilter, matchText } from '../../utils/search'

const COLOR: Record<string, string> = { ready: 'green', created: 'green', rename: 'purple', renamed: 'purple', reactivate: 'blue', reactivated: 'blue', failed: 'red', dup_cccd: 'volcano', retired_in_erp: 'volcano' }

/**
 * Đồng bộ toàn bộ nhân viên CMS (Tbl_Employees) lên ERP: xem trước người ERP còn thiếu và lý do chưa đẩy được, rồi tạo tối đa 200 người sẵn sàng một lượt.
 */
export function ErpCmsSyncTab() {
  const { t } = useTranslation()
  const msg = useToast()
  const [data, setData] = useState<CmsSyncPreview | null>(null)
  const [filter, setFilter] = useState('')
  const [q, setQ] = useState('')
  const qc = useQueryClient()
  const [rb, setRb] = useState<CmsRollbackResult | null>(null)
  const runs = useQuery({ queryKey: ['erp-cms-runs'], queryFn: erpCmsSync.runs })
  const errText = (e: unknown) => {
    const c = adminError(e).code
    return c === 'job_busy' ? t('om.job.busy') : c === 'erp_write_not_configured' ? t('idcSync.notConfigured') : c === 'user_seq_missing' ? t('idcSync.userSeq') : t('om.err.generic')
  }
  const preview = useMutation({ mutationFn: erpCmsSync.preview, onSuccess: setData, onError: (e) => msg.error(errText(e)) })
  const run = useMutation({
    mutationFn: (dry: boolean) => erpCmsSync.run(dry),
    onSuccess: (r) => {
      msg.success(t(r.dryRun ? 'erpCms.dryRan' : 'erpCms.ran', { c: r.created, f: r.failed, r: r.remaining }))
      if (r.dryRun) setData((d) => d && { ...d, rows: d.rows.map((x) => r.rows.find((y) => y.employeeId === x.employeeId) ?? x) })
      else { preview.mutate(); qc.invalidateQueries({ queryKey: ['erp-cms-runs'] }) }
    },
    onError: (e) => msg.error(errText(e)),
  })
  const setDept = useMutation({
    mutationFn: ({ name, seq, site }: { name: string; seq: number | null; site: string }) => erpCmsSync.setDept(name, seq, site),
    onSuccess: () => { msg.success(t('erpCms.deptSaved')); preview.mutate() },
    onError: (e) => msg.error(errText(e)),
  })
  const rollback = useMutation({
    mutationFn: ({ id, dry }: { id: string; dry: boolean }) => erpCmsSync.rollback(id, dry),
    onSuccess: (r) => { setRb(r); msg.success(t(r.dryRun ? 'erpCms.rbDry' : 'erpCms.rbDone', { ok: r.ok, f: r.failed })); if (!r.dryRun) { qc.invalidateQueries({ queryKey: ['erp-cms-runs'] }); preview.mutate() } },
    onError: (e) => msg.error(errText(e)),
  })
  const rows = (data?.rows ?? []).filter((r) => (!filter || r.status === filter) && (!q || matchText(q, r.employeeId, r.name, r.department ?? '')))
  const statuses = Array.from(new Set((data?.rows ?? []).map((r) => r.status)))
  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <Alert type="info" showIcon message={t('erpCms.hint', { db: data?.target ?? '—' })} />
      <Space wrap>
        <Button icon={<EyeOutlined />} loading={preview.isPending} onClick={() => preview.mutate()}>{t('erpCms.preview')}</Button>
        <Button icon={<ExperimentOutlined />} loading={run.isPending && run.variables === true} disabled={!data || data.ready + data.rename + data.reactivate === 0} onClick={() => run.mutate(true)}>{t('erpCms.dry')}</Button>
        <Popconfirm title={t('erpCms.confirm', { n: Math.min(200, (data?.ready ?? 0) + (data?.rename ?? 0) + (data?.reactivate ?? 0)), db: data?.target ?? '—' })} okText={t('erpCms.run')} cancelText={t('om.cancel')} onConfirm={() => run.mutate(false)} disabled={!data || data.ready + data.rename + data.reactivate === 0}>
          <Button type="primary" icon={<PlayCircleOutlined />} loading={run.isPending && run.variables === false} disabled={!data || data.ready + data.rename + data.reactivate === 0}>{t('erpCms.run')}</Button>
        </Popconfirm>
      </Space>
      {data && (
        <>
          <Space wrap size={12}>
            <Card size="small"><Statistic title={t('erpCms.cmsActive')} value={data.cmsActive} /></Card>
            <Card size="small"><Statistic title={t('erpCms.inErp')} value={data.inErp} /></Card>
            <Card size="small"><Statistic title={t('erpCms.missing')} value={data.missing} valueStyle={{ color: '#F79009' }} /></Card>
            <Card size="small"><Statistic title={t('erpCms.ready')} value={data.ready} valueStyle={{ color: '#12B76A' }} /></Card>
            <Card size="small"><Statistic title={t('erpCms.rename')} value={data.rename} valueStyle={{ color: '#7A5AF8' }} /></Card>
            <Card size="small"><Statistic title={t('erpCms.reactivate')} value={data.reactivate} valueStyle={{ color: '#2E90FA' }} /></Card>
            <Card size="small"><Statistic title={t('erpCms.blocked')} value={data.blocked} valueStyle={{ color: '#F04438' }} /></Card>
            <Card size="small"><Statistic title={t('erpCms.retired')} value={data.retiredInErp} /></Card>
          </Space>
          {data.depts?.length > 0 && (
            <Card size="small" title={t('erpCms.deptTitle')}>
              <Space direction="vertical" size={8} style={{ width: '100%' }}>
                <span className="cell-muted">{t('erpCms.deptNote')}</span>
                <Table<CmsDeptRow> size="small" rowKey={(r) => `${r.name}|${r.site}`} dataSource={data.depts} loading={setDept.isPending} pagination={{ pageSize: 15, showSizeChanger: false }}
                  columns={[
                    { title: t('erpCms.col.dept'), dataIndex: 'name', render: (v: string, r) => <span>{v}{r.site && <Tag style={{ marginLeft: 6 }}>{r.site}</Tag>}<span className="cell-muted"> · {t('erpCms.emps', { n: r.employees })}</span></span> },
                    { title: t('erpCms.deptErp'), width: 420, render: (_: unknown, r) => (
                      <Select<number> showSearch allowClear style={{ width: '100%' }} placeholder={t('erpCms.deptPick')} filterOption={foldFilter('label')}
                        options={data.erpDepts.map((o) => ({ value: o.seq, label: o.path }))} value={r.erpDeptSeq ?? undefined}
                        onChange={(seq) => setDept.mutate({ name: r.name, seq: seq ?? null, site: r.site })} />) },
                    { title: t('erpCms.col.status'), dataIndex: 'via', width: 150, render: (v: string) => <Tag color={{ manual: 'blue', link: 'green', auto: 'green', guess: 'gold', none: 'red' }[v]}>{t(`erpCms.via.${v}`)}</Tag> },
                  ]} />
              </Space>
            </Card>
          )}
          <Space wrap>
            <Button type={filter === '' ? 'primary' : 'default'} onClick={() => setFilter('')}>{t('erpCms.all')}</Button>
            {statuses.map((s) => <Button key={s} type={filter === s ? 'primary' : 'default'} onClick={() => setFilter(filter === s ? '' : s)}>{t(`erpCms.st.${s}`)} ({data.rows.filter((r) => r.status === s).length})</Button>)}
          </Space>
          <input className="ant-input" style={{ maxWidth: 300 }} placeholder={t('erpCms.search')} value={q} onChange={(e) => setQ(e.target.value.trim())} />
          <Table<CmsSyncRow> size="small" rowKey="employeeId" dataSource={rows} pagination={{ pageSize: 50, showSizeChanger: false }} scroll={{ x: 900 }}
            columns={[
              { title: t('erpCms.col.code'), dataIndex: 'employeeId', width: 110 },
              { title: t('erpCms.col.name'), dataIndex: 'name', width: 200 },
              { title: t('erpCms.col.dept'), dataIndex: 'department', width: 200 },
              { title: t('erpCms.col.title'), dataIndex: 'title', width: 110 },
              { title: t('erpCms.col.status'), dataIndex: 'status', width: 190, render: (s: string, r) => <Space size={4} wrap><Tag color={COLOR[s]}>{t(`erpCms.st.${s}`)}</Tag>{r.order && <Tag>{t(`erpCms.order.${r.order}`)}</Tag>}</Space> },
              { title: t('erpCms.col.detail'), dataIndex: 'detail' },
            ]} />
        </>
      )}
      <Card size="small" title={t('erpCms.runsTitle')}>
        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          <span className="cell-muted">{t('erpCms.runsNote')}</span>
          <Table<CmsSyncRunInfo> size="small" rowKey="id" loading={runs.isLoading} dataSource={runs.data ?? []} pagination={false} locale={{ emptyText: t('erpCms.noRuns') }}
            columns={[
              { title: t('erpCms.col.at'), dataIndex: 'at', width: 150, render: (v: string) => v.replace('T', ' ').slice(0, 16) },
              { title: t('erpCms.col.by'), dataIndex: 'by', width: 120 },
              { title: t('erpCms.col.created'), width: 110, render: (_: unknown, r) => `${r.created - r.rolledBack} / ${r.created}` },
              { title: t('erpCms.col.target'), dataIndex: 'target', width: 130 },
              { title: '', render: (_: unknown, r) => r.created - r.rolledBack > 0 && (
                <Space>
                  <Button size="small" loading={rollback.isPending && rollback.variables?.id === r.id && rollback.variables?.dry} onClick={() => rollback.mutate({ id: r.id, dry: true })}>{t('erpCms.rbTry')}</Button>
                  <Popconfirm title={t('erpCms.rbConfirm', { n: r.created - r.rolledBack, db: r.target ?? '—' })} okText={t('erpCms.rb')} cancelText={t('om.cancel')} onConfirm={() => rollback.mutate({ id: r.id, dry: false })}>
                    <Button size="small" danger icon={<RollbackOutlined />} loading={rollback.isPending && rollback.variables?.id === r.id && !rollback.variables?.dry}>{t('erpCms.rb')}</Button>
                  </Popconfirm>
                </Space>) },
            ]} />
          {rb && (
            <Table size="small" rowKey="employeeId" pagination={{ pageSize: 20, showSizeChanger: false }} dataSource={rb.rows}
              title={() => <b>{t(rb.dryRun ? 'erpCms.rbDry' : 'erpCms.rbDone', { ok: rb.ok, f: rb.failed })}</b>}
              columns={[
                { title: t('erpCms.col.code'), dataIndex: 'employeeId', width: 110 },
                { title: t('erpCms.col.name'), dataIndex: 'name', width: 200 },
                { title: t('erpCms.col.status'), dataIndex: 'ok', width: 160, render: (ok: boolean) => <Tag color={ok ? 'green' : 'red'}>{t(ok ? 'erpCms.rbOk' : 'erpCms.rbNo')}</Tag> },
                { title: t('erpCms.col.detail'), dataIndex: 'reason' },
              ]} />
          )}
        </Space>
      </Card>
    </Space>
  )
}
