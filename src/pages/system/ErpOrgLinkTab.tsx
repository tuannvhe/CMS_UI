import { useMemo, useState } from 'react'
import { Alert, Button, Input, Popconfirm, Select, Space, Table, Tag } from 'antd'
import { CheckOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { adminError } from '../../api/userAdmin'
import { erpOrgLink, type ErpOrgLinkRow } from '../../api/orgModel'
import { useToast } from '../../hooks/useToast'
import { foldFilter, matchText } from '../../utils/search'

const COLOR: Record<string, string> = { link: 'green', suggest: 'gold', none: 'red' }

/**
 * Liên kết cơ cấu ERP ↔ CMS: mỗi bộ phận ERP (cây phẳng nhà máy › team) gán với một Part / Team / Bộ phận của CMS.
 * Người mới từ ERP xuống CMS (job 02:00) được xếp theo đúng liên kết này. Gợi ý lấy từ quy đổi CMS → ERP đã có; có thể chấp nhận hàng loạt.
 */
export function ErpOrgLinkTab() {
  const { t } = useTranslation()
  const msg = useToast()
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [only, setOnly] = useState<'' | 'none' | 'suggest'>('')
  const data = useQuery({ queryKey: ['erp-org-link'], queryFn: erpOrgLink.get })
  const options = useMemo(() => (data.data?.options ?? []).map((o) => ({ value: o.value, label: o.value })), [data.data])
  const refresh = () => qc.invalidateQueries({ queryKey: ['erp-org-link'] })
  const fail = (e: unknown) => msg.error(adminError(e).code === 'cms_unit' ? t('erpOrgLink.gone') : t('om.err.generic'))
  const save = useMutation({ mutationFn: ({ seq, value }: { seq: number; value: string | null }) => erpOrgLink.set(seq, value), onSuccess: () => { msg.success(t('erpOrgLink.saved')); refresh() }, onError: fail })
  const accept = useMutation({ mutationFn: erpOrgLink.accept, onSuccess: (r) => { msg.success(t('erpOrgLink.accepted', { n: r.saved })); refresh() }, onError: fail })

  const all = data.data?.rows ?? []
  const rows = all.filter((r) => (!only || r.via === only) && (!q || matchText(q, r.erpPath, r.cmsValue ?? '', r.suggestedValue ?? '')))
  const nSuggest = all.filter((r) => r.via === 'suggest').length
  const nNone = all.filter((r) => r.via === 'none').length

  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <Alert type="info" showIcon message={t('erpOrgLink.hint')} />
      <Space wrap>
        <Input.Search allowClear placeholder={t('erpOrgLink.search')} style={{ width: 300 }} onSearch={(v) => setQ(v.trim())} onChange={(e) => { if (!e.target.value) setQ('') }} />
        <Button type={only === 'suggest' ? 'primary' : 'default'} onClick={() => setOnly(only === 'suggest' ? '' : 'suggest')}>{t('erpOrgLink.onlySuggest', { n: nSuggest })}</Button>
        <Button type={only === 'none' ? 'primary' : 'default'} onClick={() => setOnly(only === 'none' ? '' : 'none')}>{t('erpOrgLink.onlyNone', { n: nNone })}</Button>
        <Popconfirm title={t('erpOrgLink.acceptConfirm', { n: nSuggest })} okText={t('erpOrgLink.accept')} cancelText={t('om.cancel')} onConfirm={() => accept.mutate()} disabled={nSuggest === 0}>
          <Button type="primary" icon={<CheckOutlined />} loading={accept.isPending} disabled={nSuggest === 0}>{t('erpOrgLink.accept')}</Button>
        </Popconfirm>
      </Space>
      <Table<ErpOrgLinkRow> size="small" rowKey="erpDeptSeq" loading={data.isLoading || save.isPending} dataSource={rows} pagination={{ pageSize: 50, showSizeChanger: false }} scroll={{ x: 900 }}
        columns={[
          { title: t('erpOrgLink.col.erp'), dataIndex: 'erpPath', render: (v: string, r) => <span>{v}<span className="cell-muted"> · {t('erpOrgLink.emps', { n: r.employees })}</span></span> },
          { title: t('erpOrgLink.col.cms'), width: 380, render: (_: unknown, r) => (
            <Select<string> showSearch allowClear style={{ width: '100%' }} options={options} filterOption={foldFilter('label')} placeholder={r.suggestedValue ? t('erpOrgLink.suggested', { v: r.suggestedValue }) : t('erpOrgLink.pick')}
              value={r.cmsValue ?? undefined} onChange={(v) => save.mutate({ seq: r.erpDeptSeq, value: v ?? null })} />) },
          { title: t('erpOrgLink.col.via'), width: 150, render: (_: unknown, r) => (
            <Space size={4}><Tag color={COLOR[r.via]}>{t(`erpOrgLink.via.${r.via}`)}</Tag>
              {r.via === 'suggest' && r.suggestedValue && <Button size="small" type="link" onClick={() => save.mutate({ seq: r.erpDeptSeq, value: r.suggestedValue })}>{t('erpOrgLink.use')}</Button>}
            </Space>) },
        ]} />
    </Space>
  )
}
