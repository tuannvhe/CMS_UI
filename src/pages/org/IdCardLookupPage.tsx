import { useMemo, useState } from 'react'
import { Alert, Avatar, Button, Card, Empty } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { FileExcelOutlined, IdcardOutlined, ReloadOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { idCardLookup, type IdCardLookupRow } from '../../api/idCardLookup'
import { PageBanner } from '../../components/PageBanner'
import { FilterBar, FilterRow } from '../../components/FilterBar'
import { SearchBox } from '../../components/SearchBox'
import { DataTable } from '../../components/DataTable'
import { usePinnedColumns } from '../../components/PinnedColumns'
import { useToast } from '../../hooks/useToast'

/** Tra cứu nhân viên mới từ màn CCCD (chỉ đọc + xuất Excel). Khoá trang "idCardLookup". Lọc cột kiểu Excel + ghim cột như các bảng khác. */
export default function IdCardLookupPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [exporting, setExporting] = useState(false)

  const list = useQuery({ queryKey: ['id-card-lookup', q], queryFn: () => idCardLookup.list(q), retry: false, placeholderData: (p) => p })
  const data = list.data

  const doExport = async () => {
    setExporting(true)
    try { await idCardLookup.exportExcel(q) } catch { toast.error(t('icl.err.export')) } finally { setExporting(false) }
  }

  const dash = <span className="cell-muted">—</span>
  const columns = useMemo<ColumnsType<IdCardLookupRow>>(() => [
    { title: t('icl.col.name'), dataIndex: 'fullName', key: 'fullName', width: 240, sorter: (a, b) => a.fullName.localeCompare(b.fullName, 'vi'), render: (v: string) => <b>{v}</b> },
    { title: t('icl.col.finger'), dataIndex: 'fingerCode', key: 'fingerCode', width: 130, render: (v: string | null) => v || dash },
    { title: t('icl.col.code'), dataIndex: 'employeeId', key: 'employeeId', width: 150, render: (v: string | null) => v || dash },
    { title: t('icl.col.dept'), dataIndex: 'department', key: 'department', width: 280, render: (v: string | null) => v || dash },
    { title: t('icl.col.position'), dataIndex: 'position', key: 'position', width: 200, render: (v: string | null) => v || dash },
    { title: t('icl.col.title'), dataIndex: 'title', key: 'title', width: 160, render: (v: string | null) => v || dash },
    { title: t('icl.col.phone'), dataIndex: 'phone', key: 'phone', width: 140, render: (v: string | null) => v || dash },
    { title: t('icl.col.newAddress'), dataIndex: 'newAddress', key: 'newAddress', width: 420, render: (v: string | null) => v || dash },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [t])
  // Ghim cột kiểu Excel (biểu tượng ghim ở tiêu đề); mặc định ghim Họ tên
  const pinned = usePinnedColumns<IdCardLookupRow>('idcardlookup.list', columns, ['fullName'])

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<IdcardOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.idCardLookup')} subtitle={t('nav.idCardLookupDesc')} />
      <Alert type="info" showIcon style={{ margin: '12px 0' }} title={t('icl.hint')} />
      <Card size="small" style={{ margin: '12px 0' }}>
        <FilterBar>
          <FilterRow kind="find">
            <SearchBox allowClear style={{ width: 320 }} placeholder={t('icl.search')} onSearch={(v) => setQ(v.trim())} />
            <Button icon={<ReloadOutlined />} onClick={() => list.refetch()} loading={list.isFetching}>{t('icl.refresh')}</Button>
            <Button icon={<FileExcelOutlined />} onClick={doExport} loading={exporting} disabled={!data?.total}>{t('icl.export')}</Button>
          </FilterRow>
        </FilterBar>
      </Card>
      {list.isError && <Alert type="error" showIcon style={{ marginBottom: 12 }} title={t('icl.err.load')} />}
      <DataTable<IdCardLookupRow> rowKey="id" loading={list.isFetching} columns={pinned.columns} dataSource={data?.rows ?? []}
        scroll={{ x: 1700, y: 'calc(100vh - 380px)' }} filterResetKey={q}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('icl.empty')} /> }}
        pagination={{ pageSize: 50, pageSizeOptions: [25, 50, 100, 200], showSizeChanger: true, showTotal: (n) => t('icl.found', { count: n }) }} />
    </div>
  )
}
