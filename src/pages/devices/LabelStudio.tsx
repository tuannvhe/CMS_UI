import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Button, Checkbox, Divider, Form, Input, InputNumber, Modal, Popconfirm, Select, Slider, Space, Tooltip } from 'antd'
import { CopyOutlined, DeleteOutlined, FileImageOutlined, FontSizeOutlined, PrinterOutlined, QrcodeOutlined, SaveOutlined, BarcodeOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { devices, type Device, type LabelTemplateRow } from '../../api/devices'
import { useToast } from '../../hooks/useToast'
import { foldFilter } from '../../utils/search'
import { DEFAULT_SIZE, LABEL_FIELDS, defaultTemplate, labelInnerHtml, parseTemplate, preloadQr, printLabels, r1, type LabelItem, type LabelTemplate } from './label'

const PX_MM = 96 / 25.4   // 1 mm = 3,78 px (CSS)
const newId = () => 'i' + Math.random().toString(36).slice(2, 8)

interface Props { canEdit: boolean; open: boolean; onClose: () => void; /** Thiết bị sẽ in (rỗng = chỉ chỉnh mẫu) */ rows: Device[]; /** Thiết bị mẫu để xem trước khi chưa chọn dòng nào */ sample: Device | null }

/** Trình chỉnh tem + in hàng loạt: kéo / thả / đổi cỡ từng phần tử trên khung đúng khổ tem, lưu thành mẫu, in mỗi tem một trang (CSS @page). */
export function LabelStudio({ canEdit, open, onClose, rows, sample }: Props) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const tpls = useQuery({ queryKey: ['devices', 'templates'], queryFn: devices.templates, enabled: open, retry: false })
  const [tplId, setTplId] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [isDefault, setIsDefault] = useState(false)
  const [tpl, setTpl] = useState<LabelTemplate>(() => defaultTemplate())
  const [sel, setSel] = useState<string | null>(null)
  const [zoom, setZoom] = useState(3)
  const [copies, setCopies] = useState(1)
  const [dirty, setDirty] = useState(false)
  const [qrTick, setQrTick] = useState(0)
  const [printing, setPrinting] = useState(false)
  const [asImage, setAsImage] = useState(true)
  const [dpi, setDpi] = useState(203)
  const [previewIdx, setPreviewIdx] = useState(0)
  const loaded = useRef(false)

  const list: LabelTemplateRow[] = tpls.data ?? []
  const pick = useCallback((r: LabelTemplateRow | null) => {
    if (!r) { setTplId(null); setName(''); setIsDefault(false); setTpl(defaultTemplate()); setSel(null); setDirty(false); return }
    setTplId(r.id); setName(r.name); setIsDefault(r.isDefault); setTpl(parseTemplate(r.json, r.widthMm, r.heightMm)); setSel(null); setDirty(false)
  }, [])
  useEffect(() => { if (!open) { loaded.current = false; return } }, [open])
  useEffect(() => {
    if (!open || loaded.current || !tpls.data) return
    loaded.current = true
    pick(tpls.data.find((x) => x.isDefault) ?? tpls.data[0] ?? null)
  }, [open, tpls.data, pick])

  const dev: Device | null = rows[Math.min(previewIdx, Math.max(0, rows.length - 1))] ?? sample
  useEffect(() => { if (open && dev) preloadQr([dev], tpl).then(() => setQrTick((n) => n + 1)) }, [open, dev, tpl.items.filter((i) => i.type === 'qr').map((i) => `${i.field}`).join('|')])   // eslint-disable-line react-hooks/exhaustive-deps

  const update = (id: string, patch: Partial<LabelItem>) => { setTpl((p) => ({ ...p, items: p.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })); setDirty(true) }
  const add = (type: LabelItem['type']) => {
    const it: LabelItem = type === 'text' ? { id: newId(), type, field: 'nameVn', x: 1, y: 1, w: 30, h: Math.min(4, tpl.heightMm), fontSize: 6, align: 'left', rotate: 0 }
      : type === 'barcode' ? { id: newId(), type, field: 'barcodeSystem', x: 1, y: 1, w: Math.min(30, tpl.widthMm - 2), h: Math.min(8, tpl.heightMm - 1), fontSize: 4, align: 'center', rotate: 0, showText: false }
        : { id: newId(), type, field: 'barcodeSystem', x: 1, y: 0.5, w: Math.min(9, tpl.heightMm - 1), h: Math.min(9, tpl.heightMm - 1), fontSize: 6, align: 'center', rotate: 0 }
    setTpl((p) => ({ ...p, items: [...p.items, it] })); setSel(it.id); setDirty(true)
  }
  const selected = tpl.items.find((i) => i.id === sel) ?? null
  const remove = () => { if (!sel) return; setTpl((p) => ({ ...p, items: p.items.filter((i) => i.id !== sel) })); setSel(null); setDirty(true) }
  const duplicate = () => { if (!selected) return; const c = { ...selected, id: newId(), x: r1(selected.x + 1), y: r1(selected.y + 1) }; setTpl((p) => ({ ...p, items: [...p.items, c] })); setSel(c.id); setDirty(true) }

  // Kéo / đổi cỡ: toạ độ chuột quy ra mm theo mức phóng đại, làm tròn 0,1 mm
  const drag = useRef<{ id: string; mode: 'move' | 'size'; sx: number; sy: number; ox: number; oy: number; ow: number; oh: number } | null>(null)
  const onDown = (e: React.PointerEvent, it: LabelItem, mode: 'move' | 'size') => {
    e.stopPropagation(); e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setSel(it.id); drag.current = { id: it.id, mode, sx: e.clientX, sy: e.clientY, ox: it.x, oy: it.y, ow: it.w, oh: it.h }
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return
    const dx = (e.clientX - d.sx) / (zoom * PX_MM), dy = (e.clientY - d.sy) / (zoom * PX_MM)
    if (d.mode === 'move') update(d.id, { x: r1(d.ox + dx), y: r1(d.oy + dy) })
    else update(d.id, { w: Math.max(1, r1(d.ow + dx)), h: Math.max(1, r1(d.oh + dy)) })
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (!selected || (e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return
    const step = e.shiftKey ? 1 : 0.1
    const m: Record<string, Partial<LabelItem>> = { ArrowLeft: { x: r1(selected.x - step) }, ArrowRight: { x: r1(selected.x + step) }, ArrowUp: { y: r1(selected.y - step) }, ArrowDown: { y: r1(selected.y + step) } }
    if (m[e.key]) { e.preventDefault(); update(selected.id, m[e.key]) }
    else if (e.key === 'Delete') remove()
  }

  const html = useMemo(() => (dev ? labelInnerHtml(tpl, dev) : ''), [tpl, dev, qrTick])   // eslint-disable-line react-hooks/exhaustive-deps
  const save = useMutation({
    mutationFn: (asNew: boolean) => devices.saveTemplate({ id: asNew ? undefined : tplId ?? undefined, name: name.trim() || t('dev.tpl.untitled'), widthMm: tpl.widthMm, heightMm: tpl.heightMm, json: JSON.stringify({ pageRotate: tpl.pageRotate, items: tpl.items }), isDefault }),
    onSuccess: async (r) => { toast.success(t('dev.tpl.saved')); setTplId(r.id); setDirty(false); await qc.invalidateQueries({ queryKey: ['devices', 'templates'] }) },
    onError: () => toast.error(t('dev.err.generic')),
  })
  const del = useMutation({
    mutationFn: () => devices.removeTemplate(tplId!),
    onSuccess: async () => { toast.success(t('dev.tpl.deleted')); loaded.current = false; setTplId(null); await qc.invalidateQueries({ queryKey: ['devices', 'templates'] }) },
    onError: () => toast.error(t('dev.err.generic')),
  })
  const doPrint = async () => {
    if (rows.length === 0) return
    setPrinting(true)
    try { await printLabels(tpl, rows, copies, { asImage, dpi }) } catch { toast.error(t('dev.err.generic')) } finally { setPrinting(false) }
  }
  const setSize = (w: number, h: number) => { setTpl((p) => ({ ...p, widthMm: w, heightMm: h })); setDirty(true) }
  const fieldOpts = LABEL_FIELDS.map((f) => ({ value: f, label: t(`dev.f.${f}`) }))
  const pw = tpl.widthMm * PX_MM * zoom, ph = tpl.heightMm * PX_MM * zoom

  return (
    <Modal open={open} onCancel={onClose} width={1180} footer={null} destroyOnHidden title={t('dev.studio')} styles={{ body: { paddingTop: 8 } }}>
      <Space wrap style={{ marginBottom: 12 }}>
        <Select style={{ width: 240 }} value={tplId ?? 'new'} onChange={(v) => pick(v === 'new' ? null : list.find((x) => x.id === v) ?? null)} loading={tpls.isLoading}
          options={[{ value: 'new', label: t('dev.tpl.new') }, ...list.map((x) => ({ value: x.id, label: `${x.name} (${x.widthMm}×${x.heightMm})${x.isDefault ? ' ★' : ''}` }))]} />
        <Input style={{ width: 200 }} placeholder={t('dev.tpl.name')} value={name} onChange={(e) => { setName(e.target.value); setDirty(true) }} />
        <Space.Compact>
          <InputNumber min={5} max={300} step={1} value={tpl.widthMm} addonBefore={t('dev.tpl.width')} addonAfter="mm" onChange={(v) => v && setSize(v, tpl.heightMm)} style={{ width: 160 }} />
          <InputNumber min={5} max={300} step={1} value={tpl.heightMm} addonBefore={t('dev.tpl.height')} addonAfter="mm" onChange={(v) => v && setSize(tpl.widthMm, v)} style={{ width: 160 }} />
        </Space.Compact>
        <Select style={{ width: 190 }} value={tpl.pageRotate} onChange={(v) => { setTpl((p) => ({ ...p, pageRotate: v })); setDirty(true) }} options={[{ value: 0, label: t('dev.tpl.rot0') }, { value: 90, label: t('dev.tpl.rot90') }]} />
        {canEdit && <Checkbox checked={isDefault} onChange={(e) => { setIsDefault(e.target.checked); setDirty(true) }}>{t('dev.tpl.default')}</Checkbox>}
        {canEdit && <Button type="primary" icon={<SaveOutlined />} loading={save.isPending} onClick={() => save.mutate(false)} disabled={!dirty && tplId != null}>{t('dev.tpl.save')}</Button>}
        {canEdit && tplId != null && <Button icon={<CopyOutlined />} onClick={() => save.mutate(true)}>{t('dev.tpl.saveAs')}</Button>}
        {canEdit && tplId != null && <Popconfirm title={t('dev.tpl.deleteAsk')} onConfirm={() => del.mutate()}><Button danger icon={<DeleteOutlined />} /></Popconfirm>}
      </Space>
      {tpls.isError && <Alert type="warning" showIcon message={t('dev.tpl.noTable')} style={{ marginBottom: 12 }} />}
      {(tpl.widthMm !== DEFAULT_SIZE.w || tpl.heightMm !== DEFAULT_SIZE.h) && <div className="cell-muted" style={{ marginBottom: 8 }}>{t('dev.tpl.sizeNote', { w: DEFAULT_SIZE.w, h: DEFAULT_SIZE.h })}</div>}

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 640px', minWidth: 0 }}>
          <Space wrap style={{ marginBottom: 8 }}>
            <Button icon={<FontSizeOutlined />} onClick={() => add('text')}>{t('dev.tpl.addText')}</Button>
            <Button icon={<QrcodeOutlined />} onClick={() => add('qr')}>QR</Button>
            <Button icon={<BarcodeOutlined />} onClick={() => add('barcode')}>{t('dev.tpl.addBarcode')}</Button>
            <Button icon={<FileImageOutlined />} onClick={() => add('image')}>{t('dev.tpl.addImage')}</Button>
            <span className="cell-muted">{t('dev.tpl.zoom')}</span>
            <Slider min={1} max={10} step={0.5} value={zoom} onChange={setZoom} style={{ width: 140, margin: '0 8px' }} />
          </Space>
          <div style={{ overflow: 'auto', padding: 16, background: 'repeating-conic-gradient(#f3f4f6 0% 25%, #fff 0% 50%) 0 0/16px 16px', border: '1px solid var(--ant-color-border, #d9d9d9)', borderRadius: 8 }}
            tabIndex={0} onKeyDown={onKey} onPointerDown={() => setSel(null)}>
            <div style={{ position: 'relative', width: pw, height: ph, background: '#fff', boxShadow: '0 0 0 1px #888', margin: '0 auto' }} onPointerMove={onMove} onPointerUp={() => { drag.current = null }}>
              <div style={{ position: 'absolute', left: 0, top: 0, width: `${tpl.widthMm}mm`, height: `${tpl.heightMm}mm`, transform: `scale(${zoom})`, transformOrigin: '0 0', pointerEvents: 'none' }}
                dangerouslySetInnerHTML={{ __html: html }} />
              {tpl.items.map((it) => (
                <div key={it.id} onPointerDown={(e) => onDown(e, it, 'move')}
                  style={{ position: 'absolute', left: it.x * PX_MM * zoom, top: it.y * PX_MM * zoom, width: it.w * PX_MM * zoom, height: it.h * PX_MM * zoom, cursor: 'move', touchAction: 'none',
                    outline: it.id === sel ? '2px solid #1677ff' : '1px dashed rgba(22,119,255,.45)', transform: it.rotate ? `rotate(${it.rotate}deg)` : undefined }}>
                  {it.id === sel && <div onPointerDown={(e) => onDown(e, it, 'size')} style={{ position: 'absolute', right: -5, bottom: -5, width: 10, height: 10, background: '#1677ff', cursor: 'nwse-resize', borderRadius: 2 }} />}
                </div>
              ))}
            </div>
          </div>
          <div className="cell-muted" style={{ marginTop: 6 }}>{t('dev.tpl.hint')}</div>
          {!dev && <Alert style={{ marginTop: 8 }} type="info" showIcon message={t('dev.tpl.noSample')} />}
        </div>

        <div style={{ flex: '0 0 300px', maxWidth: '100%' }}>
          {selected ? (
            <Form layout="vertical" size="small">
              <Space.Compact block style={{ marginBottom: 8 }}>
                <Tooltip title={t('dev.tpl.dup')}><Button icon={<CopyOutlined />} onClick={duplicate} /></Tooltip>
                <Tooltip title={t('dev.tpl.del')}><Button danger icon={<DeleteOutlined />} onClick={remove} /></Tooltip>
              </Space.Compact>
              {(selected.type === 'text' || selected.type === 'qr' || selected.type === 'barcode') && (
                <Form.Item label={selected.type === 'text' ? t('dev.tpl.field') : t('dev.tpl.codeOf')}>
                  <Select showSearch allowClear={selected.type === 'text'} value={selected.field} filterOption={foldFilter('label')} options={fieldOpts} placeholder={t('dev.tpl.fixedText')}
                    onChange={(v) => update(selected.id, { field: v })} />
                </Form.Item>
              )}
              {selected.type === 'qr' && <Form.Item label={t('dev.tpl.qrMode')}><Select value={selected.qrMode ?? 'url'} onChange={(v) => update(selected.id, { qrMode: v })} options={[{ value: 'url', label: t('dev.tpl.qrUrl') }, { value: 'text', label: t('dev.tpl.qrText') }]} /></Form.Item>}
              {selected.type === 'text' && !selected.field && <Form.Item label={t('dev.tpl.text')}><Input value={selected.text} onChange={(e) => update(selected.id, { text: e.target.value })} /></Form.Item>}
              {selected.type === 'text' && <Form.Item label={t('dev.tpl.prefix')}><Input value={selected.prefix} placeholder="S/N: " onChange={(e) => update(selected.id, { prefix: e.target.value })} /></Form.Item>}
              <Space wrap>
                {(['x', 'y', 'w', 'h'] as const).map((k) => (
                  <Form.Item key={k} label={t(`dev.tpl.${k}`)} style={{ marginBottom: 8 }}><InputNumber style={{ width: 130 }} step={0.1} min={k === 'w' || k === 'h' ? 1 : -50} addonAfter="mm" value={selected[k]} onChange={(v) => v != null && update(selected.id, { [k]: r1(v) })} /></Form.Item>
                ))}
              </Space>
              {(selected.type === 'text' || (selected.type === 'barcode' && selected.showText)) && (
                <Space wrap>
                  <Form.Item label={t('dev.tpl.fontSize')} style={{ marginBottom: 8 }}><InputNumber style={{ width: 130 }} step={0.5} min={2} max={60} addonAfter="pt" value={selected.fontSize} onChange={(v) => v && update(selected.id, { fontSize: v })} /></Form.Item>
                  {selected.type === 'text' && <Form.Item label={t('dev.tpl.align')} style={{ marginBottom: 8 }}><Select style={{ width: 130 }} value={selected.align} onChange={(v) => update(selected.id, { align: v })} options={[{ value: 'left', label: t('dev.tpl.left') }, { value: 'center', label: t('dev.tpl.center') }, { value: 'right', label: t('dev.tpl.right') }]} /></Form.Item>}
                </Space>
              )}
              <Form.Item label={t('dev.tpl.rotate')} style={{ marginBottom: 8 }}><Select value={selected.rotate} onChange={(v) => update(selected.id, { rotate: v })} options={[0, 90, 180, 270].map((v) => ({ value: v, label: `${v}°` }))} /></Form.Item>
              {selected.type === 'text' && <Space direction="vertical"><Checkbox checked={!!selected.bold} onChange={(e) => update(selected.id, { bold: e.target.checked })}>{t('dev.tpl.bold')}</Checkbox><Checkbox checked={!!selected.wrap} onChange={(e) => update(selected.id, { wrap: e.target.checked })}>{t('dev.tpl.wrap')}</Checkbox></Space>}
              {selected.type === 'barcode' && <Checkbox checked={!!selected.showText} onChange={(e) => update(selected.id, { showText: e.target.checked })}>{t('dev.tpl.showText')}</Checkbox>}
            </Form>
          ) : <div className="cell-muted">{t('dev.tpl.pickItem')}</div>}
        </div>
      </div>

      <Divider style={{ margin: '14px 0' }} />
      <Space wrap>
        {rows.length > 1 && <Space.Compact><Button disabled={previewIdx <= 0} onClick={() => setPreviewIdx((i) => i - 1)}>‹</Button><Button disabled>{previewIdx + 1}/{rows.length}</Button><Button disabled={previewIdx >= rows.length - 1} onClick={() => setPreviewIdx((i) => i + 1)}>›</Button></Space.Compact>}
        <span>{t('dev.print.count', { n: rows.length })}</span>
        <InputNumber min={1} max={100} value={copies} onChange={(v) => setCopies(v ?? 1)} addonBefore={t('dev.print.copies')} style={{ width: 150 }} />
        <Checkbox checked={asImage} onChange={(e) => setAsImage(e.target.checked)}>{t('dev.print.asImage')}</Checkbox>
        {asImage && <Select style={{ width: 110 }} value={dpi} onChange={setDpi} options={[203, 300, 600].map((v) => ({ value: v, label: `${v} dpi` }))} />}
        <Button type="primary" icon={<PrinterOutlined />} loading={printing} disabled={rows.length === 0} onClick={doPrint}>{t('dev.print.go', { n: rows.length * copies })}</Button>
      </Space>
      <div className="cell-muted" style={{ marginTop: 6 }}>{t('dev.print.tip', { w: tpl.widthMm, h: tpl.heightMm })}</div>
    </Modal>
  )
}
