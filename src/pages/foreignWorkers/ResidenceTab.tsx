import { useState } from 'react'
import { Button, Empty, Image, Segmented, Tag } from 'antd'
import type { ColumnsType, ColumnType } from 'antd/es/table'
import { CheckOutlined, EyeOutlined, FieldTimeOutlined, FilePdfOutlined, UploadOutlined } from '@ant-design/icons'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fwHr, type FwApi, type FwEntry } from '../../api/foreignWorkers'
import { DataTable } from '../../components/DataTable'
import { SearchBox } from '../../components/SearchBox'
import { useIsMobile } from '../../hooks/useIsMobile'
import { useToast } from '../../hooks/useToast'
import { foldText } from '../../utils/search'
import { DATE, day, DueText, errorText, fmt, isInside, TripTag } from './fwShared'

type View = 'all' | 'missing' | 'wait' | 'soon' | 'ok'
const expiring = (e: FwEntry) => e.alerts.includes('res_over') || e.alerts.includes('res_soon')
const VIEW: Record<View, (e: FwEntry) => boolean> = {
  all: (e) => isInside(e) || !!e.resAt, missing: (e) => isInside(e) && !e.resAt, wait: (e) => isInside(e) && !!e.resAt && !e.resConfirmedAt, soon: expiring, ok: (e) => !!e.resConfirmedAt,
}
/** Người mà bên đang xem phải làm ở tab này: nhân sự thì xác nhận, nhà thầu thì nộp ảnh hoặc gia hạn. */
const mustDo = (e: FwEntry, isHr: boolean) => (isHr ? VIEW.wait(e) : VIEW.missing(e) || (expiring(e) && !!e.resConfirmedAt))
export const residenceTodo = (rows: FwEntry[], isHr: boolean) => rows.filter((e) => mustDo(e, isHr)).length

/** Tab "Tạm trú": chỉ những người đã nhập cảnh. Nhân sự xem ảnh và xác nhận ngay trên dòng; nhà thầu bấm để nộp. */
export function ResidenceTab({ api, rows, isHr, loading, residenceDays, onOpen }: { api: FwApi; rows: FwEntry[]; isHr: boolean; loading: boolean; residenceDays: number; onOpen: (id: number) => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const mobile = useIsMobile()
  const qc = useQueryClient()
  const [view, setView] = useState<View>('all')
  const [search, setSearch] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const q = foldText(search.trim())
  const todo = (e: FwEntry) => mustDo(e, isHr)
  const shown = rows.filter((e) => VIEW[view](e) && (!q || foldText(`${e.fullName} ${e.passportNo} ${e.contractorName} ${e.resAddress ?? ''}`).includes(q)))
    .sort((a, b) => Number(todo(b)) - Number(todo(a)) || Number(!!a.resConfirmedAt) - Number(!!b.resConfirmedAt) || (a.entryDate ?? '').localeCompare(b.entryDate ?? ''))
  const confirm = async (e: FwEntry) => {
    setBusy(e.id)
    try { await fwHr.confirmResidence(e.id, true); toast.success(t('fw.saved')) } catch (x) { toast.error(errorText(t, x)) } finally { setBusy(null); void qc.invalidateQueries({ queryKey: ['fw', 'hr'] }) }
  }
  const state = (e: FwEntry) => (e.resAt && e.alerts.includes('res_over') ? <Tag color="red">{t('fw.res.over')}</Tag> : e.resConfirmedAt && e.alerts.includes('res_soon') ? <Tag color="orange">{t('fw.res.near')}</Tag> : e.resConfirmedAt ? <Tag color="green">{t('fw.res.ok')}</Tag> : e.resAt ? <Tag color="orange">{t('fw.res.wait')}</Tag>
    : isInside(e) ? <Tag color={e.alerts.includes('res_late') ? 'red' : 'default'}>{t(e.alerts.includes('res_late') ? 'fw.res.late' : 'fw.res.missing')}</Tag> : null)
  /** Chưa nộp thì là hạn nộp, đã nộp thì là hạn trên giấy đăng ký. */
  const until = (e: FwEntry) => (e.resAt ? (e.resTo ? <DueText entry={e} kind="res" /> : <span className="cell-muted">{t('fw.res.noDate')}</span>)
    : isInside(e) ? <span className="cell-muted">{t('fw.res.before', { d: day(e.entryDate)?.add(residenceDays, 'day').format(DATE) })}</span> : null)
  /** Nút trong dòng: không để cú bấm lan ra dòng (dòng mở cả hồ sơ). */
  const view1 = (e: FwEntry) => {
    const f = [...e.files].reverse().find((x) => x.kind === 'residence')
    if (!f) return null
    return f.pdf ? <Button icon={<FilePdfOutlined />} href={api.fileUrl(f)} target="_blank" rel="noopener">{t('fw.openPdf')}</Button> : <Button icon={<EyeOutlined />} onClick={() => setPhoto(api.fileUrl(f))}>{t('fw.res.view')}</Button>
  }
  const act = (e: FwEntry) => (
    <div className="fw-act" role="presentation" onClick={(x) => x.stopPropagation()}>
      {view1(e)}
      {isHr && VIEW.wait(e) && <Button type="primary" icon={<CheckOutlined />} loading={busy === e.id} disabled={busy !== null} onClick={() => void confirm(e)}>{t('fw.res.confirm')}</Button>}
      {!isHr && VIEW.missing(e) && <Button type="primary" icon={<UploadOutlined />} onClick={() => onOpen(e.id)}>{t('fw.res.submit')}</Button>}
      {isInside(e) && e.resConfirmedAt && expiring(e) && <Button type={isHr ? 'default' : 'primary'} icon={<FieldTimeOutlined />} onClick={() => onOpen(e.id)}>{t('fw.res.extend')}</Button>}
    </div>
  )
  const nameCol: ColumnType<FwEntry> = { title: t('fw.name'), dataIndex: 'fullName', width: 155, sorter: (a, b) => a.fullName.localeCompare(b.fullName), render: (v: string, e) => <button type="button" className="fwp-name"><b>{v}<TripTag entry={e} /></b><span className="cell-muted">{e.passportNo}</span></button> }
  const columns: ColumnsType<FwEntry> = mobile ? [
    { ...nameCol, width: '40%' },
    { title: t('fw.residence'), key: 'res', render: (_: unknown, e) => <div className="fw-stack">{state(e)}{e.resAddress && <span>{e.resAddress}</span>}{until(e)}{act(e)}</div> },
  ] : [
    nameCol,
    ...(isHr ? [{ title: t('fw.contractor'), dataIndex: 'contractorName', width: 115 }] : []),
    { title: t('fw.arrive'), dataIndex: 'entryDate', width: 110, sorter: (a, b) => (a.entryDate ?? '').localeCompare(b.entryDate ?? ''), render: (v: string | null) => fmt(v) },
    { title: t('fw.resTo'), key: 'resTo', width: 130, sorter: (a, b) => (a.resTo ?? '9999').localeCompare(b.resTo ?? '9999'), render: (_: unknown, e) => until(e) },
    { title: t('fw.res.address'), dataIndex: 'resAddress', width: isHr ? 165 : 230, render: (v: string | null) => v ?? <span className="cell-muted">–</span> },
    { title: t('fw.res.state'), key: 'state', width: 115, render: (_: unknown, e) => state(e) },
    { title: '', key: 'act', width: isHr ? 270 : 260, render: (_: unknown, e) => act(e) },
  ]
  return (
    <div className="fw-res">
      <DataTable<FwEntry>
        rowKey="id" columnFilters={false} mobileCards={false} loading={loading} columns={columns} dataSource={shown} scroll={mobile ? undefined : { x: isHr ? 1060 : 990 }}
        pagination={{ pageSize: 50, showSizeChanger: false, hideOnSinglePage: true }}
        onRow={(e) => ({ onClick: () => onOpen(e.id), style: { cursor: 'pointer' } })}
        locale={{ emptyText: <Empty description={t('fw.empty')} /> }}
        toolbar={(
          <div className="dt-row">
            <Segmented<View> value={view} onChange={setView} options={(['all', 'missing', 'wait', 'soon', 'ok'] as const).map((v) => ({ value: v, label: `${t(v === 'all' ? 'fw.filter.all' : `fw.res.${v}`)} (${rows.filter(VIEW[v]).length})` }))} />
            <SearchBox allowClear style={{ width: 190 }} placeholder={t('fw.search')} onSearch={setSearch} />
          </div>
        )}
      />
      {photo && <Image alt={t('fw.file.residence')} src={photo} style={{ display: 'none' }} preview={{ open: true, src: photo, onOpenChange: (o) => { if (!o) setPhoto(null) } }} />}
    </div>
  )
}
