import { useMemo, useState } from 'react'
import { Alert, Avatar, Button, Select, Space } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { DownloadOutlined, HeartOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { cultureViewErrorCode, downloadCultureExcel, getCultureView } from '../../api/cultureView'
import { DataTable } from '../../components/DataTable'
import { PageBanner } from '../../components/PageBanner'
import { SearchBox } from '../../components/SearchBox'
import { StatTiles } from '../../components/StatTiles'
import { useToast } from '../../hooks/useToast'
import { foldFilter } from '../../utils/search'

type Cell = string | number | null
type Row = Cell[]

/** Chuẩn hoá tên cột để tra bản dịch: chữ thường, bỏ ký tự không phải chữ / số / gạch dưới. */
const colKey = (n: string) => n.toLowerCase().replace(/[^a-z0-9_]/g, '')

/**
 * Xem điểm văn hóa Vina đã nhập (bảng VinaCultures): chỉ đọc, tìm không dấu, lọc bộ phận, xuất Excel.
 * Các cột lấy theo bảng thật nên không phụ thuộc tên cột cụ thể; cột nào có bản dịch thì hiện tên dịch, còn lại hiện tên gốc.
 */
export default function CultureViewPage() {
  const { t, i18n } = useTranslation()
  const msg = useToast()
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState<string>()
  const [year, setYear] = useState<number>()
  const [exporting, setExporting] = useState(false)
  const [errCode, setErrCode] = useState('')

  const q = useQuery({
    queryKey: ['culture-view', search, department, year],
    queryFn: () => getCultureView({ search, department, year }),
    retry: false, placeholderData: (prev) => prev,
  })
  if (q.isError && !errCode) cultureViewErrorCode(q.error).then((c) => setErrCode(c || 'generic'))
  if (!q.isError && errCode) setErrCode('')
  const errText = !q.isError ? '' : t(`cv.err.${['not_ready', 'too_many_rows', 'unsupported_site', 'forbidden'].includes(errCode) ? errCode : 'generic'}`)

  const data = q.data
  const columns = useMemo<ColumnsType<Row>>(() => (data?.columns ?? []).map((c, i) => {
    const k = colKey(c.name)
    const label = i18n.exists(`cv.col.${k}`) ? t(`cv.col.${k}`) : c.name
    const numeric = ['int', 'bigint', 'smallint', 'tinyint', 'decimal', 'numeric', 'float', 'real', 'money', 'smallmoney'].includes(c.type.toLowerCase())
    return {
      title: label, key: c.name, width: i === data!.empColumn ? 110 : numeric ? 120 : 150, align: numeric ? 'right' : 'left',
      fixed: i === data!.empColumn ? 'left' : undefined,
      sorter: (a: Row, b: Row) => {
        const x = a[i], y = b[i]
        if (typeof x === 'number' && typeof y === 'number') return x - y
        return String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true })
      },
      render: (_: unknown, r: Row) => (r[i] ?? '') as string | number,
    }
  }), [data, i18n, t])

  const onExport = async () => {
    setExporting(true)
    try { await downloadCultureExcel({ search, department, year }); msg.success(t('att.exportDone')) }
    catch { msg.error(t('att.exportFailed')) }
    finally { setExporting(false) }
  }

  return (
    <div className="page wide">
      <PageBanner
        avatar={<Avatar size={56} icon={<HeartOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.cultureView')} subtitle={t('nav.cultureViewDesc')}
        extra={<Button size="large" icon={<DownloadOutlined />} loading={exporting} disabled={!data || data.rows.length === 0} onClick={onExport}>{t('att.export')}</Button>}
      />
      {errText && <Alert type="error" showIcon title={errText} style={{ marginBottom: 16 }} />}
      <Alert type="info" showIcon title={t('cv.hint')} style={{ marginBottom: 16 }} />
      {data && <StatTiles items={[{ label: t('cv.total'), value: data.rows.length.toLocaleString(), color: 'var(--c-primary)' }]} />}
      <div className="list-table">
        <Space wrap style={{ marginBottom: 12 }}>
          <SearchBox allowClear style={{ width: 300 }} placeholder={t('cv.searchPh')} onSearch={setSearch} />
          {(data?.years.length ?? 0) > 0 && (
            <Select value={year ?? data?.year} onChange={setYear} style={{ width: 150 }} aria-label={t('cv.year')}
              options={[{ value: 0, label: t('cv.allYears') }, ...(data?.years ?? []).map((y) => ({ value: y, label: String(y) }))]} />
          )}
          {(data?.depColumn ?? -1) >= 0 && (
            <Select allowClear showSearch filterOption={foldFilter()} value={department} onChange={setDepartment} style={{ width: 220 }} placeholder={t('cv.allDepts')}
              options={(data?.departments ?? []).map((d) => ({ value: d, label: d }))} />
          )}
        </Space>
        <DataTable<Row>
          rowKey={(r) => String(r[Math.max(data?.empColumn ?? 0, 0)] ?? '') + '|' + r.join('|')} size="small" sticky={false}
          scroll={{ x: Math.max(900, columns.length * 130) }} loading={q.isFetching} columns={columns} dataSource={data?.rows ?? []}
          locale={{ emptyText: t('cv.empty') }}
          pagination={{ defaultPageSize: 50, showSizeChanger: true, pageSizeOptions: [20, 50, 100, 200], showTotal: (n: number) => n.toLocaleString() }}
        />
      </div>
    </div>
  )
}
