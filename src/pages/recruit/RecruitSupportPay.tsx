import { useState } from 'react'
import { Alert, Button, DatePicker, Input, InputNumber, Popconfirm, Space, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { CheckCircleOutlined, EditOutlined, FileExcelOutlined, ReloadOutlined, UndoOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { supportPay, type SupportPayItem } from '../../api/recruit'
import { adminError } from '../../api/userAdmin'
import { AppModal } from '../../components/AppModal'
import { SignaturePad } from '../../components/SignaturePad'
import { useToast } from '../../hooks/useToast'

type Draft = { address?: string; km?: number | null; amount?: number | null; manual?: boolean }
/** Quy định: tới 100 km thì 100.000 đồng, trên 100 km thì 200.000 đồng (HR vẫn sửa được số tiền trước khi ứng viên ký). */
const supportAmount = (km: number | null | undefined) => (km != null && km > 100 ? 200_000 : 100_000)
const vnd = (n: number | null | undefined) => (n == null ? '' : n.toLocaleString('vi-VN'))

/** Tab "Ký nhận tiền hỗ trợ" của màn Lịch phỏng vấn: người đã điểm danh có mặt trong ngày; HR nhập địa chỉ / km / số tiền, ứng viên ký trên tablet, xuất Excel đúng mẫu bảng ký. */
export function SupportPayTab({ factory = '' }: { factory?: string }) {
  const { t } = useTranslation()
  const msg = useToast()
  const qc = useQueryClient()
  const [day, setDay] = useState<Dayjs>(dayjs())
  const date = day.format('YYYY-MM-DD')
  const [unit, setUnit] = useState(() => { try { return localStorage.getItem('rec.sp.unit') ?? '' } catch { return '' } })
  const [draft, setDraft] = useState<Record<number, Draft>>({})
  const [signing, setSigning] = useState<SupportPayItem | null>(null)
  const [bulk, setBulk] = useState<number | null>(null)
  const [exporting, setExporting] = useState(false)
  const errText = (e: unknown) => { const { detail, code } = adminError(e); return t(`rec.sp.err.${detail || code}`, { defaultValue: t('usr.err.generic') }) }

  const q = useQuery({ queryKey: ['recruit', 'supportPay', date], queryFn: () => supportPay.list(date), retry: false, refetchInterval: 60_000 })
  const items = (q.data ?? []).filter((r) => !factory || r.factory === factory)
  const [picked, setPicked] = useState<number[]>([])   // người được chọn để xuất Excel (không chọn = xuất tất cả đang hiện)
  const pickedIds = picked.filter((id) => items.some((r) => r.interviewId === id))
  const notReady = q.isError && adminError(q.error).detail === 'support_pay_table'
  const refresh = () => qc.invalidateQueries({ queryKey: ['recruit', 'supportPay'] })

  const val = <K extends keyof Draft>(r: SupportPayItem, k: K): NonNullable<SupportPayItem[K & keyof SupportPayItem]> | Draft[K] =>
    (draft[r.interviewId] && k in draft[r.interviewId] ? draft[r.interviewId][k] : r[k as keyof SupportPayItem]) as never
  const merged = (r: SupportPayItem) => ({ address: (val(r, 'address') as string | null) ?? null, km: (val(r, 'km') as number | null) ?? null, amount: (val(r, 'amount') as number | null) ?? null })

  const save = useMutation({
    mutationFn: (r: SupportPayItem) => { const m = merged(r); return supportPay.save(r.interviewId, { date, address: m.address?.trim() || null, km: m.km, amount: m.amount }) },
    onSuccess: (_d, r) => { setDraft((d) => { const n = { ...d }; delete n[r.interviewId]; return n }); refresh() },
    onError: (e) => msg.error(errText(e)),
  })
  const commit = (r: SupportPayItem) => { if (draft[r.interviewId] && !r.signed) save.mutate(r) }
  const patch = (r: SupportPayItem, p: Draft) => setDraft((d) => ({ ...d, [r.interviewId]: { ...d[r.interviewId], ...p } }))

  const sign = useMutation({
    mutationFn: (v: { id: number; png: string }) => supportPay.sign(v.id, date, v.png),
    onSuccess: () => { msg.success(t('rec.sp.signedOk')); setSigning(null); refresh() },
    onError: (e) => msg.error(errText(e)),
  })
  const unsign = useMutation({
    mutationFn: (id: number) => supportPay.clearSign(id),
    onSuccess: () => { msg.success(t('rec.sp.unsignedOk')); refresh() },
    onError: (e) => msg.error(errText(e)),
  })
  const applyBulk = useMutation({
    mutationFn: async (amount: number) => { for (const r of items.filter((x) => !x.signed)) await supportPay.save(r.interviewId, { date, address: merged(r).address?.trim() || null, km: merged(r).km, amount }) },
    onSuccess: () => { msg.success(t('rec.sp.bulkOk')); setDraft({}); refresh() },
    onError: (e) => msg.error(errText(e)),
  })
  const doExport = async () => {
    setExporting(true)
    try { try { localStorage.setItem('rec.sp.unit', unit) } catch { /* bỏ qua */ } await supportPay.exportXlsx(date, unit.trim(), pickedIds.length ? pickedIds : items.map((r) => r.interviewId)) } catch (e) { msg.error(errText(e)) } finally { setExporting(false) }
  }

  const total = items.reduce((n, r) => n + ((val(r, 'amount') as number | null) ?? 0), 0)
  const columns: ColumnsType<SupportPayItem> = [
    { title: t('rec.sp.stt'), width: 56, align: 'center', render: (_: unknown, __, i) => i + 1 },
    { title: t('rec.sp.time'), width: 70, render: (_: unknown, r) => dayjs(r.startAt).format('HH:mm') },
    { title: t('rec.sp.factory'), width: 110, render: (_: unknown, r) => r.factory ?? <span className="cell-muted">—</span> },
    { title: t('rec.sp.name'), render: (_: unknown, r) => <span><b>{r.fullName}</b><div className="cell-muted">{r.position}</div></span> },
    { title: t('rec.sp.address'), width: 260, render: (_: unknown, r) => <Input value={(val(r, 'address') as string | null) ?? ''} disabled={r.signed} maxLength={300} onChange={(e) => patch(r, { address: e.target.value })} onBlur={() => commit(r)} /> },
    { title: t('rec.sp.km'), width: 110, render: (_: unknown, r) => <InputNumber min={0} max={9999} step={0.5} style={{ width: '100%' }} value={(val(r, 'km') as number | null) ?? null} disabled={r.signed} onChange={(v) => patch(r, draft[r.interviewId]?.manual ?? (((val(r, 'amount') as number | null) ?? 0) !== supportAmount(val(r, 'km') as number | null)) ? { km: v } : { km: v, amount: supportAmount(v) })} onBlur={() => commit(r)} /> },
    { title: t('rec.sp.amount'), width: 160, render: (_: unknown, r) => <InputNumber min={0} max={100000000} step={10000} style={{ width: '100%' }} value={(val(r, 'amount') as number | null) ?? null} disabled={r.signed} formatter={(v) => (v == null ? '' : String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.'))} parser={(v) => Number((v ?? '').replace(/\./g, ''))} onChange={(v) => patch(r, { amount: v, manual: true })} onBlur={() => commit(r)} /> },
    { title: t('rec.sp.payer'), width: 160, render: (_: unknown, r) => r.signed ? (r.signedByName ?? <span className="cell-muted">—</span>) : <span className="cell-muted">—</span> },
    { title: t('rec.sp.sign'), width: 210, render: (_: unknown, r) => r.signed
      ? <Space size={6}><Tag color="green" icon={<CheckCircleOutlined />}>{t('rec.sp.signed')}{r.signedAt ? ` ${dayjs(r.signedAt).format('HH:mm')}` : ''}</Tag>
          <Popconfirm title={t('rec.sp.unsignAsk')} onConfirm={() => unsign.mutate(r.interviewId)}><Button size="small" icon={<UndoOutlined />}>{t('rec.sp.unsign')}</Button></Popconfirm></Space>
      : <Button type="primary" icon={<EditOutlined />} disabled={save.isPending || !((val(r, 'amount') as number | null) ?? 0) || !!draft[r.interviewId]} onClick={() => setSigning(r)}>{t('rec.sp.signBtn')}</Button> },
  ]

  return (
    <div>
      <Space wrap style={{ marginBottom: 12 }}>
        <DatePicker allowClear={false} value={day} onChange={(v) => { if (v) { setDay(v); setPicked([]) } }} format="DD/MM/YYYY" />
        <Button icon={<ReloadOutlined />} onClick={() => q.refetch()} loading={q.isFetching} />
        <Input style={{ width: 220 }} placeholder={t('rec.sp.unitPh')} value={unit} onChange={(e) => setUnit(e.target.value)} />
        <Button icon={<FileExcelOutlined />} loading={exporting} disabled={items.length === 0} onClick={doExport}>{pickedIds.length ? t('rec.sp.excelSel', { n: pickedIds.length }) : t('rec.sp.excelAll')}</Button>
        <InputNumber min={0} max={100000000} step={10000} placeholder={t('rec.sp.bulkPh')} value={bulk} onChange={setBulk} style={{ width: 190 }}
          formatter={(v) => (v == null ? '' : String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.'))} parser={(v) => Number((v ?? '').replace(/\./g, ''))} />
        <Popconfirm title={t('rec.sp.bulkAsk', { amount: vnd(bulk) })} disabled={!bulk} onConfirm={() => bulk && applyBulk.mutate(bulk)}>
          <Button disabled={!bulk || items.every((r) => r.signed)} loading={applyBulk.isPending}>{t('rec.sp.bulk')}</Button>
        </Popconfirm>
      </Space>
      {notReady && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message={t('rec.sp.notReady')} description={t('rec.sp.notReadyHint')} />}
      {q.isError && !notReady && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={errText(q.error)} />}
      <Alert type="info" showIcon style={{ marginBottom: 12 }} message={t('rec.sp.hint')} />
      <Table<SupportPayItem> rowKey="interviewId" size="middle" loading={q.isLoading} dataSource={items} columns={columns} pagination={false} rowSelection={{ selectedRowKeys: pickedIds, onChange: (k) => setPicked(k as number[]) }} scroll={{ x: 'max-content' }}
        locale={{ emptyText: t('rec.sp.empty') }}
        summary={() => items.length ? (
          <Table.Summary.Row>
            <Table.Summary.Cell index={0} colSpan={7} align="right"><b>{t('rec.sp.total')}</b></Table.Summary.Cell>
            <Table.Summary.Cell index={1}><b>{vnd(total)}</b></Table.Summary.Cell>
            <Table.Summary.Cell index={2} colSpan={2} />
          </Table.Summary.Row>
        ) : null} />
      <AppModal open={signing !== null} onClose={() => !sign.isPending && setSigning(null)} size="lg" icon={<EditOutlined />} title={signing ? t('rec.sp.signTitle', { name: signing.fullName }) : ''} subtitle={t('rec.sp.signSub')}>
        {signing && (
          <div>
            <div style={{ fontSize: 20, lineHeight: 1.6, marginBottom: 14 }}>
              {t('rec.sp.statement', { name: signing.fullName, amount: vnd(signing.amount) })}
            </div>
            <SignaturePad minStrokes={1} minWidthRatio={0.03} busy={sign.isPending} onConfirm={(png) => sign.mutate({ id: signing.interviewId, png })} />
          </div>
        )}
      </AppModal>
    </div>
  )
}
