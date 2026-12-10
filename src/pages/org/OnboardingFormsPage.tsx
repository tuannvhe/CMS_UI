import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Avatar, Button, Card, Checkbox, DatePicker, Descriptions, Empty, Input, Popconfirm, Space, Spin, Table, Tag, Typography, Upload } from 'antd'
import { CheckSquareOutlined, DownloadOutlined, FileExcelOutlined, FormOutlined, PrinterOutlined, SearchOutlined, TeamOutlined, UploadOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { OnbChecklistInline } from './OnboardingChecklist'
import { deliverAll } from './onboardingChecklistApi'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { onbForms, type OnbGenerated, type OnbGenRequest, type OnbPlanRow, type OnbRow, type OnbVerifyResult } from '../../api/onboarding'
import { AppModal } from '../../components/AppModal'
import { PageBanner } from '../../components/PageBanner'
import { PageTabs, usePageTab } from '../../components/PageTabs'
import { DataTable } from '../../components/DataTable'
import { filterTexts } from '../../components/ColumnFilter'
import { UserAvatar } from '../../components/UserAvatar'
import { useToast } from '../../hooks/useToast'
import { OnbFilterBar } from './OnboardingFilters'
import { useOnbFilter } from './useOnbFilter'
import { OnboardingPersonModal } from './OnboardingPersonModal'
import { OnboardingTemplatesTab } from './OnboardingTemplatesTab'
import { OnbStatusTags } from './OnboardingShared'
import { onbErrorText } from './onboardingUtil'
import { previewPdf, printPdf } from './onboardingPdf'
import { OnboardingEditModal } from './OnboardingEditModal'

const PAGE_SIZE = 50
const dt = (s: string | null | undefined, f = 'DD/MM/YYYY HH:mm') => (s ? dayjs(s).format(f) : '—')

/** Màn HR: danh sách nhân viên mới + chữ ký, in / tải 7 form, tra mã bản in, mẫu form (admin). */
export default function OnboardingFormsPage() {
  const { t } = useTranslation()
  const cfg = useQuery({ queryKey: ['onb', 'config'], queryFn: onbForms.config, retry: false, staleTime: 60_000 })
  const isAdmin = !!cfg.data?.isAdmin
  const items = useMemo(() => [
    { key: 'people', label: t('onb.tab.people') },
    { key: 'verify', label: t('onb.tab.verify') },
    ...(isAdmin ? [{ key: 'templates', label: t('onb.tab.templates') }] : []),
  ], [t, isAdmin])
  const [tab, setTab] = usePageTab(items)

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<FormOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />} title={t('onb.forms.title')} subtitle={t('onb.forms.subtitle')} />
      {cfg.isError && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={t('onb.loadFail')} action={<Button size="small" onClick={() => cfg.refetch()}>{t('onb.retry')}</Button>} />}
      <PageTabs items={items} active={tab} onChange={setTab} />
      <div>
        {tab === 'people' && <PeopleTab isAdmin={isAdmin} forms={cfg.data?.config.forms ?? []} pdf={!!cfg.data?.config.pdfAvailable} maxZip={cfg.data?.config.maxZipPeople ?? 200} maxPdf={cfg.data?.config.maxPdfPeople ?? 20} />}
        {tab === 'verify' && <VerifyTab />}
        {tab === 'templates' && isAdmin && <OnboardingTemplatesTab formDefs={cfg.data?.config.forms ?? []} />}
      </div>
    </div>
  )
}

function PeopleTab({ isAdmin, forms, pdf, maxZip, maxPdf }: { isAdmin: boolean; forms: { code: string; name: string }[]; pdf: boolean; maxZip: number; maxPdf: number }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const f = useOnbFilter()
  const [sel, setSel] = useState<Record<string, string>>({})   // mã NV → họ tên, giữ qua các trang
  const [detail, setDetail] = useState<string | null>(null)
  const [witnessOpen, setWitnessOpen] = useState(false)
  const [printIds, setPrintIds] = useState<string[] | null>(null)   // người đang được chọn trong hộp thoại In / tải
  const [plan, setPlan] = useState<{ rows: OnbPlanRow[]; req: OnbGenRequest } | null>(null)
  const [result, setResult] = useState<OnbGenerated | null>(null)
  const [editReq, setEditReq] = useState<OnbGenRequest | null>(null)   // bước xem & chỉnh sửa trước khi in
  const [unsignedN, setUnsignedN] = useState(0)
  const pdfHost = useRef<HTMLDivElement>(null)
  const [pdfState, setPdfState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [printing, setPrinting] = useState(false)
  // Xem trước: vẽ từng trang PDF bằng pdf.js ngay trong hộp thoại
  useEffect(() => {
    const blob = result?.pdfBlob
    if (!blob) return
    let dead = false
    setPdfState('loading')
    const id = window.setTimeout(() => {
      const host = pdfHost.current
      if (!host) return
      previewPdf(blob, host, () => dead).then(() => { if (!dead) setPdfState('ready') }).catch(() => { if (!dead) setPdfState('error') })
    }, 50)
    return () => { dead = true; window.clearTimeout(id) }
  }, [result])
  /** In: hộp thoại in của trình duyệt (có xem trước, chọn máy in); lỗi thì mở PDF ở tab mới */
  const printHere = async () => {
    if (!result?.pdfBlob) return
    setPrinting(true)
    try { await printPdf(result.pdfBlob) }
    catch { if (result.fileUrl) window.open(result.fileUrl, '_blank', 'noopener') }
    finally { setPrinting(false) }
  }
  const saveHere = () => {
    if (!result?.fileUrl) return
    const a = document.createElement('a'); a.href = result.fileUrl; a.download = result.fileName
    document.body.appendChild(a); a.click(); a.remove()
  }

  const list = useQuery({ queryKey: ['onb', 'people', f.filter, f.page], queryFn: () => onbForms.people({ ...f.filter, page: f.page, pageSize: PAGE_SIZE }), placeholderData: keepPreviousData, retry: false })
  const ids = Object.keys(sel)
  const names = (list.data?.rows ?? []).reduce<Record<string, string>>((m, r) => { m[r.employeeId] = r.fullName; return m }, { ...sel })

  const makePlan = useMutation({
    mutationFn: async (v: { ids: string[]; forms: string[]; action: 'download' | 'print'; format: 'docx' | 'pdf' }) => {
      const req: OnbGenRequest = { items: v.ids.map((employeeId) => ({ employeeId, forms: v.forms.length ? v.forms : undefined })), format: v.format, action: v.action, useLatest: false }
      return { rows: await onbForms.plan(req), req }
    },
    // In: sinh PDF và mở xem trước ngay, không qua hộp thoại tóm tắt. Tải file: vẫn hiện tóm tắt để HR xem ai chưa ký.
    onSuccess: (r) => {
      setPrintIds(null)
      if (r.req.action === 'print' && r.rows.some((x) => x.templateId)) {
        setUnsignedN(r.rows.filter((x) => !x.withSignature).length)
        // In PDF: qua bước xem & chỉnh sửa trước; không có PDF thì sinh luôn
        if (r.req.format === 'pdf') setEditReq(r.req); else gen.mutate(r.req)
      }
      else setPlan(r)
    },
    onError: async (e) => toast.error((await onbErrorText(t, e)).text),
  })
  const gen = useMutation({
    mutationFn: (req: OnbGenRequest) => onbForms.generate(req),
    onSuccess: (r) => { if (plan) setUnsignedN(plan.rows.filter((x) => !x.withSignature).length); setPlan(null); setEditReq(null); setResult(r) },
    onError: async (e) => toast.error((await onbErrorText(t, e)).text),
  })
  const deliver = useMutation({
    mutationFn: (who: string[]) => deliverAll(who),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ['onb'] })
      if (r.failed > 0) toast.warning(t('onb.deliverPartial', { ok: r.updated, bad: r.failed }))
      else toast.success(t('onb.deliverDone', { n: r.updated }))
    },
    onError: async (e) => toast.error((await onbErrorText(t, e)).text),
  })
  const exp = useMutation({
    mutationFn: () => onbForms.exportXlsx(f.filter),
    onError: async (e) => toast.error((await onbErrorText(t, e)).text),
  })

  const go = (target: string[], picked: string[], action: 'download' | 'print') => {
    const format = action === 'print' && pdf ? 'pdf' : 'docx'
    const limit = format === 'pdf' ? maxPdf : maxZip
    if (target.length > limit) { toast.warning(t(format === 'pdf' ? 'onb.err.too_many_people_pdf' : 'onb.err.too_many_people', { n: limit })); return }
    makePlan.mutate({ ids: target, forms: picked, action, format })
  }
  const unsigned = plan?.rows.filter((r) => !r.withSignature) ?? []

  const columns = [
    { title: t('onb.col.employee'), dataIndex: 'fullName', ...filterTexts<OnbRow>((r) => [`${r.fullName} · ${r.employeeId}`]), render: (_: unknown, r: OnbRow) => (
      <Space><UserAvatar name={r.fullName} src={r.photoUrl} size={32} /><div><div style={{ fontWeight: 600 }}>{r.fullName}</div><div className="cell-muted" style={{ fontSize: 12 }}>{r.employeeId}</div></div></Space>
    ) },
    { title: t('onb.department'), dataIndex: 'department' },
    { title: t('onb.startDate'), dataIndex: 'startDate', render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '—') },
    { title: t('onb.col.status'), dataIndex: 'status', ...filterTexts<OnbRow>((r) => [t(`onb.status.${r.status}`)]), render: (_: unknown, r: OnbRow) => <OnbStatusTags row={r} /> },
    { title: t('onb.col.signedAt'), dataIndex: 'signedAt', render: (v: string | null) => dt(v) },
    { title: t('onb.col.checklist'), dataIndex: 'checklistDelivered', render: (_: unknown, r: OnbRow) => {
      const total = r.checklistTotal ?? 0, done = r.checklistDelivered ?? 0
      if (total === 0) return <Tag style={{ margin: 0 }}>{t('onb.checklistNone')}</Tag>
      return <Tag color={done >= total ? 'green' : 'orange'} style={{ margin: 0 }}>{done}/{total}</Tag>
    } },
    { title: t('onb.col.prints'), dataIndex: 'printCount', align: 'right' as const },
    { title: '', fixed: 'right' as const, render: (_: unknown, r: OnbRow) => (
      <Space size={6}>
        <Button size="small" onClick={() => setDetail(r.employeeId)}>{t('onb.detail')}</Button>
        <Button size="small" type="primary" ghost icon={<PrinterOutlined />} onClick={() => setPrintIds([r.employeeId])}>{t('onb.printRow')}</Button>
      </Space>
    ) },
  ]

  return (
    <div>
      {list.isError && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={t('onb.loadFail')} action={<Button size="small" onClick={() => list.refetch()}>{t('onb.retry')}</Button>} />}
      <DataTable<OnbRow> rowKey="employeeId" loading={list.isFetching} columns={columns} dataSource={list.data?.rows ?? []} scroll={{ x: 'max-content' }}
        locale={{ emptyText: <Empty description={t('onb.emptyPeople')} /> }}
        expandable={{ expandedRowRender: (r: OnbRow) => <OnbChecklistInline employeeId={r.employeeId} isAdmin={isAdmin} />, rowExpandable: () => true }}
        toolbar={(
          <OnbFilterBar f={f} actions={(
            <>
              <Button type="primary" icon={<PrinterOutlined />} disabled={ids.length === 0} onClick={() => setPrintIds(ids)}>{t('onb.printBtn')}{ids.length > 0 ? ` (${ids.length})` : ''}</Button>
              <Popconfirm title={t('onb.deliverAllAsk', { n: ids.length })} okText={t('onb.confirm')} cancelText={t('onb.cancel')} disabled={ids.length === 0} onConfirm={() => deliver.mutate(ids)}>
                <Button icon={<CheckSquareOutlined />} disabled={ids.length === 0} loading={deliver.isPending}>{t('onb.deliverAll')}</Button>
              </Popconfirm>
              {ids.length > 0 && <Button type="link" onClick={() => setSel({})}>{t('onb.clearSel')}</Button>}
              <span className="cell-muted" style={{ fontSize: 13 }}>{ids.length === 0 ? t('onb.printSel') : t('onb.selectedPeople', { n: ids.length })}</span>
              <span style={{ flex: 1 }} />
              <Button icon={<FileExcelOutlined />} loading={exp.isPending} onClick={() => exp.mutate()}>{t('onb.exportXlsx')}</Button>
              <Button icon={<TeamOutlined />} onClick={() => setWitnessOpen(true)}>{t('onb.witness.btn')}</Button>
            </>
          )} />
        )}
        pagination={{ current: f.page, pageSize: PAGE_SIZE, total: list.data?.total ?? 0, showSizeChanger: false, showTotal: (n) => t('onb.total', { n }), onChange: f.setPage }}
        rowSelection={{
          selectedRowKeys: ids,
          preserveSelectedRowKeys: true,
          onSelect: (r, on) => setSel((m) => { const n = { ...m }; if (on) n[r.employeeId] = r.fullName; else delete n[r.employeeId]; return n }),
          onSelectAll: (on, _rows, changed) => setSel((m) => { const n = { ...m }; for (const r of changed) { if (on) n[r.employeeId] = r.fullName; else delete n[r.employeeId] } return n }),
        }} />

      <OnboardingPersonModal employeeId={detail} isAdmin={isAdmin} onClose={() => setDetail(null)} onPrint={(id) => { setDetail(null); setPrintIds([id]) }} />
      <WitnessModal open={witnessOpen} onClose={() => setWitnessOpen(false)} />
      {printIds && (
        <PrintModal ids={printIds} names={names} forms={forms} pdf={pdf} maxZip={maxZip} maxPdf={maxPdf} loading={makePlan.isPending} variables={makePlan.variables?.action}
          onClose={() => setPrintIds(null)} onGo={(picked, action) => go(printIds, picked, action)} />
      )}

      {editReq && <OnboardingEditModal req={editReq} busy={gen.isPending} onClose={() => setEditReq(null)} onConfirm={(r) => gen.mutate(r)} />}

      <AppModal open={!!plan} onClose={() => setPlan(null)} title={t('onb.plan.title')} icon={<PrinterOutlined />} size="lg" okText={t('onb.plan.go')} okLoading={gen.isPending}
        okDisabled={!plan || plan.rows.every((r) => !r.templateId) } onOk={() => plan && gen.mutate(plan.req)}>
        {plan && (
          <div>
            <Alert type={unsigned.length ? 'warning' : 'success'} showIcon style={{ marginBottom: 10 }}
              message={t('onb.plan.summary', { total: plan.rows.length, signed: plan.rows.length - unsigned.length, unsigned: unsigned.length })} />
            {unsigned.length > 0 && (
              <Table size="small" rowKey={(r) => `${r.employeeId}|${r.formCode}`} pagination={{ pageSize: 10, showSizeChanger: false }} dataSource={unsigned}
                columns={[
                  { title: t('onb.col.employee'), render: (_: unknown, r: OnbPlanRow) => `${r.employeeId} ${r.fullName.replace(/\s*_V\d+$/i, '')}` },
                  { title: t('onb.col.form'), dataIndex: 'formCode', render: (v: string) => v ? t(`onb.form.${v}`, { defaultValue: v }) : '—' },
                  { title: t('onb.col.reason'), dataIndex: 'noSignReason', render: (v: string | null) => <Tag color="orange">{t(`onb.noSign.${v ?? ''}`, { defaultValue: v ?? '' })}</Tag> },
                ]} />
            )}
            <div className="cell-muted" style={{ marginTop: 8 }}>{t('onb.plan.hint')}</div>
          </div>
        )}
      </AppModal>

      <AppModal open={!!result} onClose={() => setResult(null)} title={result?.fileUrl ? t('onb.result.printTitle') : t('onb.result.title')} icon={result?.fileUrl ? <PrinterOutlined /> : <DownloadOutlined />} size={result?.fileUrl ? 'xl' : 'sm'}
        footer={result?.fileUrl ? (
          <Space>
            <Button icon={<DownloadOutlined />} onClick={saveHere}>{t('onb.result.saveFile')}</Button>
            <Button type="primary" icon={<PrinterOutlined />} loading={printing} disabled={pdfState === 'error'} onClick={printHere}>{t('onb.result.printNow')}</Button>
          </Space>
        ) : null}>
        {result && (
          <div>
            {result.warning && <Alert type="warning" showIcon style={{ marginBottom: 10 }} message={t(`onb.warn.${result.warning}`, { defaultValue: result.warning })} />}
            {result.fileUrl
              ? <Alert type={unsignedN ? 'warning' : 'success'} showIcon style={{ marginBottom: 10 }} message={t('onb.result.printReady')} description={unsignedN ? t('onb.plan.unsignedNote', { n: unsignedN }) : undefined} />
              : <Alert type="success" showIcon style={{ marginBottom: 10 }} message={t('onb.result.saved', { name: result.fileName })} description={t('onb.result.printHint')} />}
            {result.fileUrl && (
              <div style={{ position: 'relative', marginBottom: 10 }}>
                <div ref={pdfHost} style={{ height: '60vh', overflow: 'auto', background: '#e5e5e5', border: '1px solid #d9d9d9', borderRadius: 6 }} />
                {pdfState === 'loading' && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}><Spin /></div>}
                {pdfState === 'error' && <Alert type="error" showIcon style={{ position: 'absolute', left: 12, right: 12, top: 12 }} message={t('onb.result.previewFail')} />}
              </div>
            )}
            <div style={{ marginBottom: 6 }}>{t('onb.result.codes', { n: result.codes.length })}</div>
            <Typography.Paragraph copyable={{ text: result.codes.join(', ') }} style={{ maxHeight: 220, overflow: 'auto', marginBottom: 0 }}>
              {result.codes.map((c) => <Tag key={c} style={{ marginBottom: 4 }}>{c}</Tag>)}
            </Typography.Paragraph>
          </div>
        )}
      </AppModal>
    </div>
  )
}

/** Hộp thoại In / tải: chọn form rồi "Tải file" (Word / Excel / ZIP) hoặc "In" (PDF gộp, mở ra để in). Mở từ nút ở thanh lọc, từng dòng hoặc trong chi tiết nhân viên. */
function PrintModal({ ids, names, forms, pdf, maxZip, maxPdf, loading, variables, onClose, onGo }: {
  ids: string[]; names: Record<string, string>; forms: { code: string; name: string }[]; pdf: boolean; maxZip: number; maxPdf: number
  loading: boolean; variables?: 'download' | 'print'; onClose: () => void; onGo: (forms: string[], action: 'download' | 'print') => void
}) {
  const { t } = useTranslation()
  const [picked, setPicked] = useState<string[]>(forms.map((x) => x.code))
  const all = picked.length === forms.length
  return (
    <AppModal open onClose={onClose} size="md" icon={<PrinterOutlined />} title={t('onb.printTitle')}
      footer={(
        <>
          <div className="am-extra" />
          <div className="am-actions">
            <Button onClick={onClose}>{t('onb.cancel')}</Button>
            <Button icon={<DownloadOutlined />} loading={loading && variables === 'download'} disabled={ids.length === 0} onClick={() => onGo(all ? [] : picked, 'download')}>{t('onb.printDl')}</Button>
            <Button type="primary" icon={<PrinterOutlined />} loading={loading && variables === 'print'} disabled={ids.length === 0} onClick={() => onGo(all ? [] : picked, 'print')}>{t('onb.printGo')}</Button>
          </div>
        </>
      )}>
      <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('onb.printWho', { n: ids.length })}</div>
      <div style={{ marginBottom: 14, maxHeight: 96, overflow: 'auto' }}>
        {ids.length === 0 ? <span className="cell-muted">{t('onb.noPeople')}</span> : ids.map((id) => <Tag key={id} style={{ marginBottom: 4 }}>{names[id] ? `${names[id]} · ${id}` : id}</Tag>)}
      </div>
      <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('onb.printPick')}</div>
      <Checkbox.Group value={picked} onChange={(v) => setPicked(v as string[])} style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 6 }}
        options={forms.map((x) => ({ value: x.code, label: t(`onb.form.${x.code}`, { defaultValue: x.name }) }))} />
      <Button size="small" type="link" style={{ paddingLeft: 0, marginBottom: 10 }} onClick={() => setPicked(all ? [] : forms.map((x) => x.code))}>{all ? t('onb.clearSel') : t('onb.allForms')}</Button>
      <div className="cell-muted" style={{ fontSize: 13, display: 'grid', gap: 4 }}>
        <span>{t('onb.printDlHint')}</span>
        <span>{pdf ? t('onb.printGoHintPdf') : t('onb.printGoHintNoPdf')}</span>
        <span>{t('onb.limitHint', { zip: maxZip, pdf: maxPdf })}</span>
      </div>
    </AppModal>
  )
}

function WitnessModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const [range, setRange] = useState<[Dayjs, Dayjs]>([dayjs().subtract(30, 'day'), dayjs()])
  const from = range[0].format('YYYY-MM-DD'), to = range[1].format('YYYY-MM-DD')
  const q = useQuery({ queryKey: ['onb', 'witness', from, to], queryFn: () => onbForms.witness(from, to), enabled: open, retry: false })
  return (
    <AppModal open={open} onClose={onClose} title={t('onb.witness.title')} size="md" footer={null}>
      <DatePicker.RangePicker allowClear={false} value={range} format="DD/MM/YYYY" onChange={(r) => r && r[0] && r[1] && setRange([r[0], r[1]])} style={{ marginBottom: 10 }} />
      {q.isError && <Alert type="error" showIcon message={t('onb.loadFail')} />}
      <Table size="small" rowKey={(r) => `${r.day}|${r.witnessUserId}`} loading={q.isLoading} dataSource={q.data ?? []} pagination={{ pageSize: 15, showSizeChanger: false }} locale={{ emptyText: t('onb.none') }}
        columns={[
          { title: t('onb.witness.day'), dataIndex: 'day', render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
          { title: t('onb.col.witness'), dataIndex: 'witnessUserId' },
          { title: t('onb.witness.sigs'), dataIndex: 'signatures', align: 'right' as const },
          { title: t('onb.witness.reconfirms'), dataIndex: 'reconfirms', align: 'right' as const },
        ]} />
    </AppModal>
  )
}

function VerifyTab() {
  const { t } = useTranslation()
  const toast = useToast()
  const [code, setCode] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [res, setRes] = useState<OnbVerifyResult | null>(null)
  const [notFound, setNotFound] = useState(false)
  const run = useMutation({
    mutationFn: () => onbForms.verify(code.trim(), file),
    onSuccess: (r) => { setRes(r); setNotFound(false) },
    onError: async (e) => {
      const r = await onbErrorText(t, e)
      setRes(null)
      if (r.code === 'not_found') setNotFound(true); else toast.error(r.text)
    },
  })
  const l = res?.log
  return (
    <Card>
      <Space wrap size={[12, 12]} align="start">
        <Input style={{ width: 260 }} size="large" placeholder={t('onb.verify.code')} value={code} maxLength={20} onChange={(e) => setCode(e.target.value)} onPressEnter={() => code.trim() && run.mutate()} prefix={<SearchOutlined />} />
        <Upload maxCount={1} beforeUpload={(f) => { setFile(f); return false }} onRemove={() => setFile(null)}>
          <Button size="large" icon={<UploadOutlined />}>{t('onb.verify.file')}</Button>
        </Upload>
        <Button type="primary" size="large" disabled={!code.trim()} loading={run.isPending} onClick={() => run.mutate()}>{t('onb.verify.go')}</Button>
      </Space>
      <div className="cell-muted" style={{ marginTop: 8 }}>{t('onb.verify.hint')}</div>
      {notFound && <Alert style={{ marginTop: 16 }} type="warning" showIcon message={t('onb.verify.notFound')} />}
      {l && (
        <div style={{ marginTop: 16 }}>
          {res?.match === true && <Alert type="success" showIcon style={{ marginBottom: 10 }} message={t('onb.verify.match')} />}
          {res?.match === false && <Alert type="error" showIcon style={{ marginBottom: 10 }} message={t('onb.verify.noMatch')} />}
          <Descriptions bordered size="small" column={1} items={[
            { key: 'c', label: t('onb.col.printCode'), children: l.printCode },
            { key: 'p', label: t('onb.col.printedBy'), children: l.printedBy },
            { key: 't', label: t('onb.col.printedAt'), children: dt(l.printedAt) },
            { key: 'e', label: t('onb.col.employee'), children: l.employeeId },
            { key: 'f', label: t('onb.col.form'), children: `${t(`onb.form.${l.formCode}`, { defaultValue: l.formCode })} (v${l.templateVersion}, ${l.fileKind})` },
            { key: 's', label: t('onb.col.withSig'), children: l.withSignature ? t('onb.yes') : `${t('onb.no')} · ${t(`onb.noSign.${l.noSignReason ?? ''}`, { defaultValue: l.noSignReason ?? '' })}` },
            { key: 'h', label: 'SHA-256', children: <Typography.Text code copyable style={{ wordBreak: 'break-all' }}>{l.fileSha256}</Typography.Text> },
            { key: 'a', label: t('onb.col.action'), children: l.action },
          ]} />
        </div>
      )}
    </Card>
  )
}
