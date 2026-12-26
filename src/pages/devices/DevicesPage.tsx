import { useEffect, useMemo, useState } from 'react'
import { filterTexts } from '../../components/ColumnFilter'
import { Alert, Avatar, Button, Checkbox, DatePicker, Form, Image, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Tabs, Tag, Upload } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { DeleteOutlined, DownloadOutlined, EditOutlined, ImportOutlined, PlusOutlined, PrinterOutlined, QrcodeOutlined, SettingOutlined, SkinOutlined, UploadOutlined, BarcodeOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../auth/AuthContext'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import dayjs from 'dayjs'
import { devices, type DeviceImportResult, type Device, type DeviceFilter, type DeviceInput, type DeviceLookups, type LookupItem, type MesItem } from '../../api/devices'
import { DataTable } from '../../components/DataTable'
import { PageBanner } from '../../components/PageBanner'
import { SearchBox } from '../../components/SearchBox'
import { SqlNotReady } from '../../components/SqlNotReady'
import { useToast } from '../../hooks/useToast'
import { foldFilter } from '../../utils/search'
import { LabelStudio } from './LabelStudio'
import { statusColor } from './status'

type Toast = ReturnType<typeof useToast>

const FACTORY_OPTS = (bn: string, hy: string) => [{ value: 'VVT_F1', label: `${bn} (VVT_F1)` }, { value: 'VVT_F5', label: `${hy} (VVT_F5)` }]

const EMPTY: DeviceInput = {
  barcodeSystem: '', factoryCode: null, deviceCode: null, expenseCode: null, locationCode: null, storeCode: null, statusCode: null, classifications: null, bpSdpm: null, bpDetail: null, seller: null, serialNo: null,
  nameEn: null, nameVn: null, nameKr: null, model: null, specifications: null, documentNo: null, quantity: null, purchaseDate: null, code: null, codeB250: null, isUsed: true, basePriceVnd: null, basePriceUsd: null,
}

/** Quản lý thiết bị (bảng lấy từ SmartFactoryV2): tìm không dấu, lọc vị trí / kho / trạng thái, thêm sửa + ảnh, xuất Excel, in tem (trình chỉnh tem ở LabelStudio). */
export default function DevicesPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const nav = useNavigate()
  const { user } = useAuth()
  const canEdit = !!user?.isAdmin || !!user?.grantedPages?.includes('deviceEdit')
  const [sp] = useSearchParams()
  const [f, setF] = useState<DeviceFilter>({ page: 1, pageSize: 5000, q: sp.get('q') ?? undefined })
  const [edit, setEdit] = useState<Device | 'new' | null>(null)
  const [cat, setCat] = useState(false)
  const [mes, setMes] = useState(false)
  const [studio, setStudio] = useState(false)
  const [xl, setXl] = useState(false)
  const [ps, setPs] = useState(50)
  const [shown, setShown] = useState<Device[] | null>(null)   // dòng còn lại sau bộ lọc cột (null = chưa lọc)
  const [picked, setPicked] = useState<Record<number, Device>>({})
  const [printRows, setPrintRows] = useState<Device[]>([])
  const q = useQuery({ queryKey: ['devices', 'list', f], queryFn: () => devices.list(f), retry: false, placeholderData: (p) => p })
  const lk = useQuery({ queryKey: ['devices', 'lookups'], queryFn: devices.lookups, retry: false })
  const errText = (e: unknown) => {
    const d = axios.isAxiosError(e) ? e.response?.data : undefined
    return t(`dev.err.${d?.detail ?? d?.title}`, { defaultValue: t('dev.err.generic') })
  }
  const refresh = () => qc.invalidateQueries({ queryKey: ['devices'] })
  const notReady = (q.isError && axios.isAxiosError(q.error) && q.error.response?.status === 503) || (lk.isError && axios.isAxiosError(lk.error) && lk.error.response?.status === 503)
  const banner = <PageBanner avatar={<Avatar size={56} icon={<SkinOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />} title={t('nav.deviceManage')} subtitle={t('nav.deviceManageDesc')} />
  // Hook phải gọi trước lệnh return sớm (rules-of-hooks)
  useEffect(() => { setShown(null) }, [q.data])
  if (notReady) return <div className="page wide">{banner}<SqlNotReady title={t('dev.notReady')} onRetry={() => { q.refetch(); lk.refetch() }} loading={q.isFetching} /></div>

  const lks: DeviceLookups = lk.data ?? { locations: [], stores: [], statuses: [] }
  const opt = (a: LookupItem[]) => a.map((x) => ({ value: x.code, label: x.name ? `${x.name} (${x.code})` : x.code }))
  const setFilter = (p: Partial<DeviceFilter>) => setF((o) => ({ ...o, ...p, page: 1 }))
  const rows = q.data?.rows ?? []
  const pickedList = Object.values(picked)
  const filtered = shown ?? rows
  const openPrint = (r: Device[]) => { setPrintRows(r); setStudio(true) }
  const printAll = () => openPrint(filtered)
  const delMany = () => Modal.confirm({
    title: t('dev.bulkDelAsk', { n: pickedList.length }), content: t('dev.bulkDelWarn'), okText: t('dev.bulkDel', { n: pickedList.length }), okButtonProps: { danger: true }, cancelText: t('dev.cancel'),
    onOk: async () => { try { const n = await devices.removeMany(pickedList.map((x) => x.id)); toast.success(t('dev.bulkDeleted', { n })); setPicked({}); refresh() } catch (e) { toast.error(errText(e)); throw e } },
  })

  const stTag = (r: Device) => (r.statusName ?? r.statusCode) ? <Tag variant="solid" color={statusColor(r.statusName, r.statusCode)} style={{ fontWeight: 600, marginInlineEnd: 0 }}>{r.statusName ?? r.statusCode}</Tag> : null
  const two = (a?: string | null, b?: string | null) => <div style={{ lineHeight: 1.3 }}><div>{a || <span className="cell-muted">—</span>}</div>{b ? <div className="cell-muted" style={{ fontSize: 12 }}>{b}</div> : null}</div>
  const columns: ColumnsType<Device> = [
    { title: '', width: 52, render: (_: unknown, r) => r.photoUrl ? <Image src={r.photoUrl} width={38} height={38} style={{ objectFit: 'cover', borderRadius: 4 }} /> : <Avatar shape="square" size={38} icon={<SkinOutlined />} /> },
    { title: t('dev.f.deviceCode'), width: 140, ...filterTexts<Device>((r) => [r.deviceCode || r.barcodeSystem]), render: (_: unknown, r) => <b>{r.deviceCode || r.barcodeSystem}</b> },
    { title: t('dev.f.factory'), width: 110, ...filterTexts<Device>((r) => [r.factoryCode === 'VVT_F1' ? t('dev.fac.bn') : r.factoryCode === 'VVT_F5' ? t('dev.fac.hy') : (r.factoryCode ?? '')]), render: (_: unknown, r) => r.factoryCode ? <Tag color={r.factoryCode === 'VVT_F1' ? 'blue' : 'orange'} style={{ marginInlineEnd: 0 }}>{t(r.factoryCode === 'VVT_F1' ? 'dev.fac.bn' : r.factoryCode === 'VVT_F5' ? 'dev.fac.hy' : 'dev.fac.other', { code: r.factoryCode })}</Tag> : <span className="cell-muted">—</span> },
    { title: t('dev.name'), ...filterTexts<Device>((r) => [r.nameEn ?? '', r.nameVn ?? '']), render: (_: unknown, r) => (r.nameEn && r.nameVn ? <div style={{ lineHeight: 1.35 }}><b>{r.nameEn}</b><div className="cell-muted">{r.nameVn}</div></div> : two(r.nameVn || r.nameEn, r.nameKr)) },
    { title: `${t('dev.f.model')} / ${t('dev.f.serialNo')}`, width: 170, ...filterTexts<Device>((r) => [r.model ?? '', r.serialNo ?? '']), render: (_: unknown, r) => two(r.model, r.serialNo) },
    { title: `${t('dev.f.locationName')} / ${t('dev.f.storeName')}`, width: 170, ...filterTexts<Device>((r) => [r.locationName ?? r.locationCode ?? '', r.storeName ?? r.storeCode ?? '']), render: (_: unknown, r) => two(r.locationName ?? r.locationCode, r.storeName ?? r.storeCode) },
    { title: t('dev.f.statusName'), width: 130, ...filterTexts<Device>((r) => [r.statusName ?? r.statusCode ?? '']), render: (_: unknown, r) => stTag(r) },
    { title: t('dev.f.purchaseDate'), dataIndex: 'purchaseDate', width: 100, render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '') },
    {
      title: '', width: canEdit ? 116 : 48, align: 'right', render: (_: unknown, r) => (
        <Space size={2}>
          <Button size="small" type="text" icon={<PrinterOutlined />} onClick={() => openPrint([r])} />
          {canEdit && <Button size="small" type="text" icon={<EditOutlined />} onClick={() => setEdit(r)} />}
          {canEdit && <Popconfirm title={t('dev.deleteAsk')} onConfirm={async () => { try { await devices.remove(r.id); toast.success(t('dev.deleted')); refresh() } catch (e) { toast.error(errText(e)) } }}><Button size="small" type="text" danger icon={<DeleteOutlined />} /></Popconfirm>}
        </Space>
      ),
    },
  ]

  return (
    <div className="page wide">
      {banner}
      {lks.statuses.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '4px 0 12px' }}>
          <Tag.CheckableTag checked={!f.status} onChange={() => setFilter({ status: undefined })} style={{ fontSize: 14, padding: '3px 12px' }}>{t('dev.all')} · {lks.statuses.reduce((n, x) => n + x.devices, 0)}</Tag.CheckableTag>
          {lks.statuses.map((x) => {
            const c = statusColor(x.name, x.code); const on = f.status === x.code
            return <Tag key={x.code} onClick={() => setFilter({ status: on ? undefined : x.code })} variant={on ? 'solid' : 'outlined'} color={c} style={{ cursor: 'pointer', fontSize: 14, padding: '3px 12px', fontWeight: 600 }}>{x.name ?? x.code} · {x.devices}</Tag>
          })}
        </div>
      )}
      <DataTable<Device>
        rowKey="id" columns={columns} dataSource={rows} loading={q.isFetching} size="small" scroll={{}} sticky={false}
        rowSelection={{
          selectedRowKeys: pickedList.map((x) => x.id), preserveSelectedRowKeys: true,
          onSelect: (r, on) => setPicked((p) => { const n = { ...p }; if (on) n[r.id] = r; else delete n[r.id]; return n }),
          onSelectAll: (on, _s, ch) => setPicked((p) => { const n = { ...p }; ch.forEach((r) => { if (on) n[r.id] = r; else delete n[r.id] }); return n }),
        }}
        pagination={{ pageSize: ps, pageSizeOptions: [20, 50, 100, 200, 500], size: 'small' }}
        onChange={(p, _f, _s, extra) => { if (p.pageSize) setPs(p.pageSize); setShown(extra.currentDataSource.length === rows.length ? null : [...extra.currentDataSource]) }}
        toolbar={(
          <Space wrap>
            <SearchBox allowClear defaultValue={f.q} style={{ width: 280 }} placeholder={t('dev.search')} onSearch={(v) => setFilter({ q: v })} />
            <Select allowClear style={{ width: 150 }} placeholder={t('dev.f.factory')} onChange={(v) => setFilter({ factory: v })} options={FACTORY_OPTS(t('dev.fac.bn'), t('dev.fac.hy'))} />
            <Select allowClear showSearch style={{ width: 170 }} placeholder={t('dev.f.locationName')} filterOption={foldFilter('label')} options={opt(lks.locations)} onChange={(v) => setFilter({ location: v })} />
            <Select allowClear showSearch style={{ width: 150 }} placeholder={t('dev.f.storeName')} filterOption={foldFilter('label')} options={opt(lks.stores)} onChange={(v) => setFilter({ store: v })} />
            <Select allowClear style={{ width: 140 }} placeholder={t('dev.used')} onChange={(v) => setFilter({ used: v })} options={[{ value: true, label: t('dev.usedYes') }, { value: false, label: t('dev.usedNo') }]} />
            {canEdit && <Button type="primary" icon={<PlusOutlined />} onClick={() => setEdit('new')}>{t('dev.add')}</Button>}
            <Button icon={<PrinterOutlined />} disabled={pickedList.length === 0} onClick={() => openPrint(pickedList)}>{t('dev.printPicked', { n: pickedList.length })}</Button>
            <Button icon={<BarcodeOutlined />} onClick={printAll}>{t('dev.printFiltered', { n: filtered.length })}</Button>
            <Button onClick={() => setPicked(Object.fromEntries(filtered.map((r) => [r.id, r])))}>{t('dev.pickAll', { n: filtered.length })}</Button>
            {canEdit && pickedList.length > 0 && <Button danger icon={<DeleteOutlined />} onClick={delMany}>{t('dev.bulkDel', { n: pickedList.length })}</Button>}
            {pickedList.length > 0 && <Button type="link" onClick={() => setPicked({})}>{t('dev.clearPick')}</Button>}
            <Button icon={<SettingOutlined />} onClick={() => { setPrintRows([]); setStudio(true) }}>{t('dev.studio')}</Button>
            <Button icon={<DownloadOutlined />} onClick={() => devices.exportExcel(f).catch((e) => toast.error(errText(e)))}>{t('dev.export')}</Button>
            <Button icon={<QrcodeOutlined />} onClick={() => nav('/devices/info')}>{t('dev.scan.btn')}</Button>
            {canEdit && <Button icon={<UploadOutlined />} onClick={() => setXl(true)}>{t('dev.xl.btn')}</Button>}
            {canEdit && <Button icon={<ImportOutlined />} onClick={() => setMes(true)}>{t('dev.mes.btn')}</Button>}
            {canEdit && <Button onClick={() => setCat(true)}>{t('dev.catalogs')}</Button>}
          </Space>
        )}
      />
      <DeviceForm item={edit} lookups={lks} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); refresh() }} errText={errText} toast={toast} />
      <ExcelImportModal open={xl} onClose={() => setXl(false)} onDone={refresh} errText={errText} toast={toast} />
      <MesImportModal open={mes} onClose={() => setMes(false)} onDone={refresh} errText={errText} toast={toast} />
      <CatalogModal open={cat} onClose={() => setCat(false)} lookups={lks} onSaved={refresh} errText={errText} toast={toast} />
      <LabelStudio canEdit={canEdit} open={studio} onClose={() => setStudio(false)} rows={printRows} sample={printRows[0] ?? rows[0] ?? null} />
    </div>
  )
}

function DeviceForm({ item, lookups, onClose, onSaved, errText, toast }: { item: Device | 'new' | null; lookups: DeviceLookups; onClose: () => void; onSaved: () => void; errText: (e: unknown) => string; toast: Toast }) {
  const { t } = useTranslation()
  const [form] = Form.useForm()
  const [photo, setPhoto] = useState<string | null>(null)
  const isNew = item === 'new'
  const cur = item && item !== 'new' ? item : null
  useEffect(() => {
    if (!item) return
    setPhoto(cur?.photoUrl ?? null)
    form.resetFields()
    form.setFieldsValue(cur ? { ...cur, purchaseDate: cur.purchaseDate ? dayjs(cur.purchaseDate) : null } : EMPTY)
  }, [item])   // eslint-disable-line react-hooks/exhaustive-deps
  const save = useMutation({
    mutationFn: async (v: Record<string, unknown>) => {
      const b = { ...EMPTY, ...v, purchaseDate: v.purchaseDate ? (v.purchaseDate as dayjs.Dayjs).format('YYYY-MM-DD') : null } as DeviceInput
      if (cur) await devices.update(cur.id, b); else await devices.create(b)
    },
    onSuccess: () => { toast.success(t('dev.saved')); onSaved() }, onError: (e) => toast.error(errText(e)),
  })
  const sel = (a: LookupItem[]) => a.map((x) => ({ value: x.code, label: x.name ? `${x.name} (${x.code})` : x.code }))
  const txt = (name: keyof DeviceInput, rules?: object[]) => <Form.Item name={name} label={t(`dev.f.${name}`)} rules={rules}><Input allowClear /></Form.Item>
  const Sec = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section style={{ border: '1px solid var(--ant-color-border-secondary, #f0f0f0)', borderRadius: 12, padding: '14px 16px 2px', marginBottom: 12, background: 'var(--ant-color-bg-container, #fff)' }}>
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', color: 'var(--ant-color-primary, #d6336c)', marginBottom: 12 }}>{title}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', columnGap: 16 }}>{children}</div>
    </section>
  )
  const photoBox = cur ? (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: 12, borderRadius: 12, background: 'var(--ant-color-fill-quaternary, #fafafa)', marginBottom: 12 }}>
      {photo ? <Image src={photo} width={84} height={84} style={{ objectFit: 'cover', borderRadius: 10 }} /> : <Avatar shape="square" size={84} icon={<SkinOutlined />} style={{ borderRadius: 10 }} />}
      <Space wrap>
        <Upload accept="image/*" showUploadList={false} customRequest={async ({ file, onSuccess, onError }) => {
          try { const u = await devices.uploadPhoto(cur.id, file as File); setPhoto(u); onSuccess?.({}); toast.success(t('dev.saved')) } catch (e) { onError?.(e as Error); toast.error(errText(e)) }
        }}><Button icon={<UploadOutlined />}>{t('dev.photoUpload')}</Button></Upload>
        {photo && <Button danger onClick={async () => { await devices.removePhoto(cur.id); setPhoto(null) }}>{t('dev.photoRemove')}</Button>}
      </Space>
    </div>
  ) : <Alert type="info" showIcon message={t('dev.photoAfterSave')} style={{ marginBottom: 12, borderRadius: 12 }} />
  return (
    <Modal open={!!item} onCancel={onClose} width={860} centered title={<span style={{ fontSize: 18, fontWeight: 700 }}>{isNew ? t('dev.add') : t('dev.edit')}</span>} okText={t('dev.save')} confirmLoading={save.isPending} onOk={() => form.validateFields().then((v) => save.mutate(v))} destroyOnHidden
      styles={{ body: { maxHeight: '70vh', overflowY: 'auto', paddingTop: 8 } }}>
      {photoBox}
      <Form form={form} layout="vertical" size="large" requiredMark={false}>
        <Sec title={t('dev.sec.id')}>
          <Form.Item name="barcodeSystem" label={t('dev.f.barcodeSystem')} rules={isNew ? [] : [{ required: true, message: t('dev.required') }]} extra={isNew ? t('dev.autoHint') : undefined}>
            <Input allowClear placeholder={isNew ? t('dev.autoPh') : undefined} addonAfter={<a onClick={async () => { try { const cur = String(form.getFieldValue('barcodeSystem') ?? '').trim(); const m = cur.match(/^(.*?)\d*$/); form.setFieldValue('barcodeSystem', await devices.nextBarcode(m ? m[1] : undefined)) } catch (e) { toast.error(errText(e)) } }}>{t('dev.autoBtn')}</a>} />
          </Form.Item>
          {txt('deviceCode')}{txt('expenseCode')}{txt('code')}{txt('codeB250')}
        </Sec>
        <Sec title={t('dev.sec.name')}>
          {txt('nameEn')}{txt('nameVn')}{txt('nameKr')}{txt('model')}{txt('serialNo')}
        </Sec>
        <Sec title={t('dev.sec.where')}>
          <Form.Item name="factoryCode" label={t('dev.f.factory')}><Select allowClear options={FACTORY_OPTS(t('dev.fac.bn'), t('dev.fac.hy'))} /></Form.Item>
          <Form.Item name="locationCode" label={t('dev.f.locationName')}><Select allowClear showSearch filterOption={foldFilter('label')} options={sel(lookups.locations)} /></Form.Item>
          <Form.Item name="storeCode" label={t('dev.f.storeName')}><Select allowClear showSearch filterOption={foldFilter('label')} options={sel(lookups.stores)} /></Form.Item>
          <Form.Item name="statusCode" label={t('dev.f.statusName')}><Select allowClear showSearch filterOption={foldFilter('label')} options={sel(lookups.statuses)} /></Form.Item>
          <Form.Item name="isUsed" label={t('dev.used')} valuePropName="checked"><Switch /></Form.Item>
        </Sec>
        <Sec title={t('dev.sec.buy')}>
          {txt('classifications')}{txt('bpSdpm')}{txt('bpDetail')}{txt('seller')}{txt('documentNo')}
          <Form.Item name="purchaseDate" label={t('dev.f.purchaseDate')}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" /></Form.Item>
          <Form.Item name="quantity" label={t('dev.f.quantity')}><InputNumber style={{ width: '100%' }} min={0} /></Form.Item>
          <Form.Item name="basePriceVnd" label={t('dev.f.basePriceVnd')}><InputNumber style={{ width: '100%' }} min={0} /></Form.Item>
          <Form.Item name="basePriceUsd" label={t('dev.f.basePriceUsd')}><InputNumber style={{ width: '100%' }} min={0} /></Form.Item>
        </Sec>
        <Sec title={t('dev.f.specifications')}>
          <Form.Item name="specifications" style={{ gridColumn: '1 / -1' }}><Input.TextArea rows={3} maxLength={1000} showCount /></Form.Item>
        </Sec>
      </Form>
    </Modal>
  )
}

function CatalogModal({ open, onClose, lookups, onSaved, errText, toast }: { open: boolean; onClose: () => void; lookups: DeviceLookups; onSaved: () => void; errText: (e: unknown) => string; toast: Toast }) {
  const { t } = useTranslation()
  const [kind, setKind] = useState<'location' | 'store' | 'status'>('location')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const data = useMemo(() => (kind === 'location' ? lookups.locations : kind === 'store' ? lookups.stores : lookups.statuses), [kind, lookups])
  const save = useMutation({
    mutationFn: (v: { code: string; name: string }) => devices.saveLookup(kind, v.code, v.name),
    onSuccess: () => { toast.success(t('dev.saved')); setCode(''); setName(''); onSaved() }, onError: (e) => toast.error(errText(e)),
  })
  const cols: ColumnsType<LookupItem> = [
    { title: t('dev.cat.code'), dataIndex: 'code', width: 140 }, { title: t('dev.cat.name'), dataIndex: 'name' }, { title: t('dev.cat.devices'), dataIndex: 'devices', width: 100 },
    { title: '', width: 60, render: (_: unknown, r) => <Button size="small" icon={<EditOutlined />} onClick={() => { setCode(r.code); setName(r.name ?? '') }} /> },
  ]
  return (
    <Modal open={open} onCancel={onClose} footer={null} width={720} title={t('dev.catalogs')} destroyOnHidden>
      <Tabs activeKey={kind} onChange={(k) => { setKind(k as typeof kind); setCode(''); setName('') }} items={[{ key: 'location', label: t('dev.f.locationName') }, { key: 'store', label: t('dev.f.storeName') }, { key: 'status', label: t('dev.f.statusName') }]} />
      <Space.Compact style={{ marginBottom: 12, width: '100%' }}>
        <Input style={{ width: 160 }} placeholder={t('dev.cat.code')} value={code} onChange={(e) => setCode(e.target.value)} />
        <Input placeholder={t('dev.cat.name')} value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="primary" disabled={!code.trim()} loading={save.isPending} onClick={() => save.mutate({ code, name })}>{t('dev.save')}</Button>
      </Space.Compact>
      <div className="cell-muted" style={{ marginBottom: 8 }}>{t('dev.cat.hint')}</div>
      <DataTable<LookupItem> rowKey="code" size="small" columns={cols} dataSource={data} columnFilters={false} pagination={{ pageSize: 10 }} />
    </Modal>
  )
}

function ExcelImportModal({ open, onClose, onDone, errText, toast }: { open: boolean; onClose: () => void; onDone: () => void; errText: (e: unknown) => string; toast: Toast }) {
  const { t } = useTranslation()
  const [file, setFile] = useState<File | null>(null)
  const [update, setUpdate] = useState(false)
  const [res, setRes] = useState<DeviceImportResult | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (!open) { setFile(null); setRes(null); setUpdate(false) } }, [open])
  const run = async (dryRun: boolean, f = file, u = update) => {
    if (!f) return
    setBusy(true)
    try {
      const r = await devices.importExcel(f, dryRun, u)
      setRes(r)
      if (!dryRun) { toast.success(t('dev.xl.done', { ...r })); onDone() }
    } catch (e) { toast.error(errText(e)) } finally { setBusy(false) }
  }
  const issue = (c: string, d: string | null) => t(`dev.xl.issue.${c}`, { defaultValue: c }) + (d ? ` (${d})` : '')
  const canRun = !!res && res.dryRun && res.created + res.updated > 0
  return (
    <Modal open={open} onCancel={onClose} width={720} title={t('dev.xl.title')} destroyOnHidden footer={(
      <Space>
        <Button onClick={onClose}>{t('dev.xl.close')}</Button>
        <Button type="primary" disabled={!canRun} loading={busy} onClick={() => run(false)}>{t('dev.xl.run')}</Button>
      </Space>
    )}>
      <Space direction="vertical" style={{ width: '100%' }} size={12}>
        <Space wrap>
          <Button icon={<DownloadOutlined />} onClick={() => devices.importTemplate().catch((e) => toast.error(errText(e)))}>{t('dev.xl.template')}</Button>
          <Upload accept=".xlsx" maxCount={1} showUploadList={false} beforeUpload={(f) => { setFile(f); setRes(null); run(true, f); return false }}>
            <Button icon={<UploadOutlined />} loading={busy}>{file ? file.name : t('dev.xl.pick')}</Button>
          </Upload>
        </Space>
        <Checkbox checked={update} onChange={(e) => { setUpdate(e.target.checked); if (file) run(true, file, e.target.checked) }}>{t('dev.xl.update')}</Checkbox>
        <div className="cell-muted">{t('dev.xl.hint')}</div>
        {res && (
          <div>
            <Alert type={res.created + res.updated > 0 ? 'info' : 'warning'} showIcon message={t(res.dryRun ? 'dev.xl.preview' : 'dev.xl.result', { ...res })} />
            {res.issues.length > 0 && (
              <div style={{ maxHeight: 220, overflow: 'auto', marginTop: 8 }}>
                {res.issues.map((i, k) => <div key={k} className="cell-muted">{t('dev.xl.row', { n: i.row })}: {issue(i.code, i.detail)}</div>)}
              </div>
            )}
          </div>
        )}
      </Space>
    </Modal>
  )
}

/** Nạp lại thiết bị từ MES: liệt kê thiết bị có bên MES mà CMS đang thiếu, người dùng tích chọn rồi thêm. Không sửa thiết bị đang có. */
function MesImportModal({ open, onClose, onDone, errText, toast }: { open: boolean; onClose: () => void; onDone: () => void; errText: (e: unknown) => string; toast: Toast }) {
  const { t } = useTranslation()
  const [sel, setSel] = useState<number[]>([])
  const q = useQuery({ queryKey: ['devices-mes', 'missing'], queryFn: () => devices.importMes(true), enabled: open, retry: false, gcTime: 0, staleTime: 0 })
  useEffect(() => { if (!open) setSel([]) }, [open])
  const run = useMutation({
    mutationFn: () => devices.importMes(false, sel),
    onSuccess: (r) => { toast.success(t('dev.mes.done', { n: r.newDevices })); onDone(); onClose() }, onError: (e) => toast.error(errText(e)),
  })
  const cols: ColumnsType<MesItem> = [
    { title: t('dev.f.deviceCode'), dataIndex: 'deviceCode', width: 150, render: (_: unknown, r) => <b>{r.deviceCode || r.barcode}</b> },
    { title: t('dev.f.barcodeSystem'), dataIndex: 'barcode', width: 170, render: (_: unknown, r) => <>{r.barcode}{r.barcodeExists && <div><Tag color="warning">{t('dev.mes.exists')}</Tag></div>}</> },
    { title: t('dev.name'), dataIndex: 'nameEn', render: (_: unknown, r) => <><b>{r.nameEn || r.nameVn}</b>{r.nameEn && r.nameVn ? <div className="cell-muted">{r.nameVn}</div> : null}</> },
    { title: t('dev.f.model'), dataIndex: 'model', width: 130 },
    { title: t('dev.f.statusName'), dataIndex: 'status', width: 130 },
  ]
  return (
    <Modal open={open} onCancel={onClose} width={1000} title={t('dev.mes.title')} destroyOnHidden cancelText={t('dev.cancel')} okText={t('dev.mes.run', { n: sel.length })}
      okButtonProps={{ disabled: sel.length === 0 }} confirmLoading={run.isPending} onOk={() => run.mutate()}>
      <Alert type={q.isError ? 'error' : 'info'} showIcon style={{ marginBottom: 12 }} message={q.isError ? errText(q.error) : q.data ? t('dev.mes.found', { n: q.data.newDevices, total: q.data.sourceDevices }) : t('dev.mes.loading')} />
      <DataTable<MesItem> rowKey="sourceId" size="small" columns={cols} dataSource={q.data?.items ?? []} loading={q.isFetching} sticky={false} scroll={{ y: 420 }}
        rowSelection={{ selectedRowKeys: sel, onChange: (k) => setSel(k.map(Number)) }} />
    </Modal>
  )
}
