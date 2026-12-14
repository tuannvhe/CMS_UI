import { useMemo, useState } from 'react'
import { Alert, Avatar, Button, Card, DatePicker, Empty, Select } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import type { ColumnsType } from 'antd/es/table'
import { FileExcelOutlined, IdcardOutlined, ReloadOutlined } from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { idCardLookup, type IdCardLookupRow } from '../../api/idCardLookup'
import { SHIFT_TYPES } from '../../api/idCards'
import { EmployeePhoto } from '../../components/EmployeePhoto'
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
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null)   // ngày nhập (ngày lưu thẻ), như bộ lọc ở màn CCCD
  const from = range?.[0].format('YYYY-MM-DD'), to = range?.[1].format('YYYY-MM-DD')
  const [exporting, setExporting] = useState(false)
  const [site, setSite] = useState<'BN' | 'HY'>(() => { try { return localStorage.getItem('idc-site') === 'HY' ? 'HY' : 'BN' } catch { return 'BN' } })   // chung lựa chọn với màn CCCD
  const [savingShift, setSavingShift] = useState<number | null>(null)
  const qc = useQueryClient()

  const list = useQuery({ queryKey: ['id-card-lookup', q, from, to], queryFn: () => idCardLookup.list(q, from, to), retry: false, placeholderData: (p) => p })
  const data = list.data
  // Hai tab như màn CCCD: HY = Hưng Yên; BN = Bắc Ninh, dòng chưa rõ nhà máy tính vào BN
  const rows = useMemo(() => (data?.rows ?? []).filter((r) => (site === 'HY') === (r.site === 'HY')), [data, site])
  const pick = (k: 'BN' | 'HY') => { setSite(k); try { localStorage.setItem('idc-site', k) } catch { /* bỏ qua */ } }

  const doExport = async () => {
    setExporting(true)
    try { await idCardLookup.exportExcel(q, from, to) } catch { toast.error(t('icl.err.export')) } finally { setExporting(false) }
  }

  /** Lưu ca kíp của một người; lỗi bên ERP không làm mất giá trị đã lưu (báo riêng để đẩy lại sau). */
  const saveShift = async (r: IdCardLookupRow, v: number | null) => {
    setSavingShift(r.id)
    try {
      const res = await idCardLookup.setShift(r.id, v)
      if (res.erp === 'failed') toast.error(t('icl.shift.erpFailed', { err: res.error ?? '' }))
      else toast.success(t(res.erp === 'updated' ? 'icl.shift.savedErp' : 'icl.shift.saved'))
      await qc.invalidateQueries({ queryKey: ['id-card-lookup'] })
    } catch { toast.error(t('icl.shift.err')) } finally { setSavingShift(null) }
  }

  const dash = <span className="cell-muted">—</span>
  const columns = useMemo<ColumnsType<IdCardLookupRow>>(() => [
    { title: t('icl.col.photo'), key: 'photo', width: 70, render: (_: unknown, r: IdCardLookupRow) => <EmployeePhoto employeeId={r.employeeId} src={r.photoUrl} name={r.fullName} editable={false} /> },
    { title: t('icl.col.name'), dataIndex: 'fullName', key: 'fullName', width: 240, sorter: (a, b) => a.fullName.localeCompare(b.fullName, 'vi'), render: (v: string) => <b>{v}</b> },
    { title: t('icl.col.finger'), dataIndex: 'fingerCode', key: 'fingerCode', width: 130, render: (v: string | null) => v || dash },
    { title: t('icl.col.code'), dataIndex: 'employeeId', key: 'employeeId', width: 150, render: (v: string | null) => v || dash },
    { title: t('icl.col.startDate'), dataIndex: 'startDate', key: 'startDate', width: 120, sorter: (a, b) => (a.startDate ?? '').localeCompare(b.startDate ?? ''), render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : dash) },
    { title: t('icl.col.dept'), dataIndex: 'department', key: 'department', width: 280, render: (v: string | null) => v || dash },
    { title: t('icl.col.position'), dataIndex: 'position', key: 'position', width: 200, render: (v: string | null) => v || dash },
    { title: t('icl.col.title'), dataIndex: 'title', key: 'title', width: 160, render: (v: string | null) => v || dash },
    { title: t('icl.col.phone'), dataIndex: 'phone', key: 'phone', width: 140, render: (v: string | null) => v || dash },
    { title: t('icl.col.shift'), dataIndex: 'shiftType', key: 'shiftType', width: 150, sorter: (a, b) => (a.shiftType ?? 0) - (b.shiftType ?? 0),
      render: (v: number | null, r: IdCardLookupRow) => <Select size="small" style={{ width: 120 }} showSearch optionFilterProp="label" allowClear value={v ?? undefined} options={SHIFT_TYPES} placeholder={t('icl.col.shift')}
        loading={savingShift === r.id} disabled={savingShift === r.id} onChange={(x) => saveShift(r, x ?? null)} /> },
    { title: t('icl.col.oldAddress'), dataIndex: 'oldAddress', key: 'oldAddress', width: 420, render: (v: string | null) => v || dash },
    { title: t('icl.col.newAddress'), dataIndex: 'newAddress', key: 'newAddress', width: 420, render: (v: string | null) => v || dash },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [t])
  // Ghim cột kiểu Excel (biểu tượng ghim ở tiêu đề); mặc định ghim Ảnh + Mã NV + Họ tên như màn CCCD
  const pinned = usePinnedColumns<IdCardLookupRow>('idcardlookup.list', columns, ['photo', 'employeeId', 'fullName'])

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<IdcardOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.idCardLookup')} subtitle={t('nav.idCardLookupDesc')} />
      <Alert type="info" showIcon style={{ margin: '12px 0' }} title={t('icl.hint')} />
      <div className="idc-sites" role="tablist">
        {(['BN', 'HY'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={site === k} className={`idc-site${site === k ? ' on' : ''}`} onClick={() => pick(k)}>
            <span className="idc-site-code">{k}</span>
            <span className="idc-site-name">{t(k === 'BN' ? 'idc.sheetBN' : 'idc.sheetHY')}</span>
          </button>
        ))}
      </div>
      <Card size="small" style={{ margin: '12px 0' }}>
        <FilterBar>
          <FilterRow kind="find">
            <DatePicker.RangePicker allowClear value={range} onChange={(v) => setRange(v && v[0] && v[1] ? [v[0], v[1]] : null)} format="DD/MM/YYYY" placeholder={[t('idc.enteredFrom'), t('idc.enteredTo')]}
              presets={[{ label: t('idc.today'), value: [dayjs(), dayjs()] }, { label: t('idc.last7'), value: [dayjs().subtract(6, 'day'), dayjs()] }, { label: t('idc.thisMonth'), value: [dayjs().startOf('month'), dayjs()] }]} />
            <SearchBox allowClear style={{ width: 320 }} placeholder={t('icl.search')} onSearch={(v) => setQ(v.trim())} />
            <Button icon={<ReloadOutlined />} onClick={() => list.refetch()} loading={list.isFetching}>{t('icl.refresh')}</Button>
            <Button icon={<FileExcelOutlined />} onClick={doExport} loading={exporting} disabled={!data?.total}>{t('icl.export')}</Button>
          </FilterRow>
        </FilterBar>
      </Card>
      {list.isError && <Alert type="error" showIcon style={{ marginBottom: 12 }} title={t('icl.err.load')} />}
      <DataTable<IdCardLookupRow> rowKey="id" loading={list.isFetching} columns={pinned.columns} dataSource={rows}
        scroll={{ x: 2400, y: 'calc(100vh - 380px)' }} filterResetKey={`${q}|${site}|${from}|${to}`}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('icl.empty')} /> }}
        pagination={{ pageSize: 50, pageSizeOptions: [25, 50, 100, 200], showSizeChanger: true, showTotal: (n) => t('icl.found', { count: n }) }} />
    </div>
  )
}
