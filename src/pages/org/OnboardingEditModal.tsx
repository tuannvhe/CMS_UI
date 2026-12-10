import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Button, Form, Input, Select, Space, Spin } from 'antd'
import { EditOutlined, ReloadOutlined, UndoOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { onbForms, type OnbGenRequest } from '../../api/onboarding'
import { AppModal } from '../../components/AppModal'
import { onbErrorText } from './onboardingUtil'
import { previewPdf } from './onboardingPdf'

const ORDER = ['HoTen', 'MaNV', 'BoPhan', 'Part', 'ViTri', 'NgaySinh', 'GioiTinh', 'SoCCCD', 'NgayCap', 'NoiCap', 'DiaChiThuongTru', 'TamTru', 'NgayVaoLam', 'NoiSinh', 'MST', 'NgheNghiep', 'TrinhDo', 'DiaDanh', 'TenCongTy']
const LONG = new Set(['DiaChiThuongTru', 'TamTru'])

/** Bước xem & chỉnh sửa trước khi in: HR sửa giá trị điền vào form (chỉ cho lần in này), xem trước PDF rồi mới tạo bản in. */
export function OnboardingEditModal({ req, onClose, onConfirm, busy }: { req: OnbGenRequest; onClose: () => void; onConfirm: (req: OnbGenRequest) => void; busy: boolean }) {
  const { t } = useTranslation()
  const ids = useMemo(() => req.items.map((i) => i.employeeId), [req])
  const q = useQuery({ queryKey: ['onb', 'values', ids], queryFn: () => onbForms.values(ids), retry: false, staleTime: 0, gcTime: 0 })
  const [edits, setEdits] = useState<Record<string, Record<string, string>>>({})
  const [active, setActive] = useState<string>(ids[0])
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [err, setErr] = useState<string | null>(null)
  const host = useRef<HTMLDivElement>(null)
  const seq = useRef(0)

  const rows = q.data ?? []
  const cur = rows.find((r) => r.employeeId === active) ?? rows[0]
  const val = (emp: string, k: string, orig: string) => edits[emp]?.[k] ?? orig
  const changedCount = (emp: string) => Object.keys(edits[emp] ?? {}).length

  /** Yêu cầu có kèm phần đã sửa (chỉ gửi ô khác bản gốc) */
  const buildReq = useCallback((only?: string): OnbGenRequest => ({
    ...req,
    items: req.items.filter((i) => !only || i.employeeId === only).map((i) => ({ ...i, overrides: edits[i.employeeId] && Object.keys(edits[i.employeeId]).length ? edits[i.employeeId] : undefined })),
  }), [req, edits])

  const refresh = useCallback(async (emp: string) => {
    const my = ++seq.current
    setState('loading'); setErr(null)
    try {
      const g = await onbForms.generate({ ...buildReq(emp), action: 'preview' })
      if (my !== seq.current || !g.pdfBlob || !host.current) return
      await previewPdf(g.pdfBlob, host.current, () => my !== seq.current)
      if (my === seq.current) setState('ready')
    } catch (e) {
      if (my !== seq.current) return
      setErr((await onbErrorText(t, e)).text); setState('error')
    }
  }, [buildReq, t])

  // Lần đầu: dựng bản xem trước ngay khi có dữ liệu
  const first = useRef(false)
  useEffect(() => {
    if (!q.data || first.current || !cur) return
    first.current = true
    const id = window.setTimeout(() => void refresh(cur.employeeId), 50)
    return () => window.clearTimeout(id)
  }, [q.data, cur, refresh])

  const switchTo = (emp: string) => { setActive(emp); first.current = true; window.setTimeout(() => void refresh(emp), 0) }
  const reset = (emp: string) => setEdits((m) => { const n = { ...m }; delete n[emp]; return n })
  const total = Object.keys(edits).reduce((s, k) => s + changedCount(k), 0)

  return (
    <AppModal open onClose={onClose} size="xl" icon={<EditOutlined />} title={t('onb.edit.title')} okText={t('onb.edit.make')} okLoading={busy} okDisabled={q.isLoading || rows.length === 0} onOk={() => onConfirm(buildReq())}
      extra={total > 0 ? <span className="cell-muted">{t('onb.edit.edited', { n: total })}</span> : undefined}>
      <Alert type="info" showIcon style={{ marginBottom: 10 }} message={t('onb.edit.hint')} />
      {q.isError && <Alert type="error" showIcon message={t('onb.loadFail')} />}
      {q.isLoading && <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>}
      {!q.isLoading && !q.isError && rows.length === 0 && <Alert type="warning" showIcon message={t('onb.edit.empty')} />}
      {cur && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 380px) 1fr', gap: 14, alignItems: 'start' }}>
          <div style={{ maxHeight: '62vh', overflow: 'auto', paddingRight: 6 }}>
            {rows.length > 1 && (
              <Select style={{ width: '100%', marginBottom: 10 }} value={cur.employeeId} onChange={switchTo}
                options={rows.map((r) => ({ value: r.employeeId, label: `${r.fullName.replace(/\s*_V\d+$/i, '')} · ${r.employeeId}${changedCount(r.employeeId) ? ` ✎${changedCount(r.employeeId)}` : ''}` }))} />
            )}
            <Form layout="vertical" size="small">
              {ORDER.filter((k) => k in cur.values).map((k) => {
                const orig = cur.values[k] ?? ''
                const v = val(cur.employeeId, k, orig)
                const dirty = v !== orig
                const set = (nv: string) => setEdits((m) => {
                  const n = { ...m, [cur.employeeId]: { ...(m[cur.employeeId] ?? {}) } }
                  if (nv === orig) delete n[cur.employeeId][k]; else n[cur.employeeId][k] = nv
                  return n
                })
                return (
                  <Form.Item key={k} label={t(`onb.edit.f.${k}`, { defaultValue: k })} style={{ marginBottom: 8 }} validateStatus={dirty ? 'warning' : undefined}>
                    {LONG.has(k) ? <Input.TextArea autoSize={{ minRows: 1, maxRows: 3 }} maxLength={300} value={v} onChange={(e) => set(e.target.value)} />
                      : <Input maxLength={300} value={v} onChange={(e) => set(e.target.value)} />}
                  </Form.Item>
                )
              })}
            </Form>
            <Space style={{ position: 'sticky', bottom: 0, background: 'var(--ant-color-bg-container, #fff)', padding: '6px 0' }}>
              <Button type="primary" ghost icon={<ReloadOutlined />} loading={state === 'loading'} onClick={() => void refresh(cur.employeeId)}>{t('onb.edit.refresh')}</Button>
              <Button icon={<UndoOutlined />} disabled={changedCount(cur.employeeId) === 0} onClick={() => { reset(cur.employeeId); window.setTimeout(() => void refresh(cur.employeeId), 0) }}>{t('onb.edit.reset')}</Button>
            </Space>
          </div>
          <div style={{ position: 'relative' }}>
            <div ref={host} style={{ height: '62vh', overflow: 'auto', background: '#e5e5e5', border: '1px solid #d9d9d9', borderRadius: 6 }} />
            {state === 'loading' && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,0.5)' }}><Space><Spin /><span>{t('onb.edit.previewing')}</span></Space></div>}
            {state === 'error' && <Alert type="error" showIcon style={{ position: 'absolute', left: 12, right: 12, top: 12 }} message={err ?? t('onb.result.previewFail')} />}
          </div>
        </div>
      )}
    </AppModal>
  )
}
