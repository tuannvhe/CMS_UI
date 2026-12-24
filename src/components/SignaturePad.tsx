import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Space } from 'antd'
import { CheckOutlined, ClearOutlined, UndoOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'

/** Số nét tối thiểu để mở khoá nút Xác nhận (máy chủ kiểm lại bằng OnboardingForms:MinStrokes). */
export const SIGN_MIN_STROKES = 2
/** Khung bao của chữ ký tối thiểu so với chiều rộng khung ký (máy chủ kiểm lại bằng MinWidthRatio). */
export const SIGN_MIN_WIDTH_RATIO = 0.15

const W = 1200
const H = 400
const LINE = 5
type Pt = { x: number; y: number }

/**
 * Khung ký tự viết (canvas, pointer events: ngón tay, chuột, bút Android). Nét chỉ nằm trong bộ nhớ của trang; chỉ khi bấm Xác nhận mới trả PNG nền trong cho nơi gọi.
 * Không lưu ở localStorage / sessionStorage / IndexedDB.
 */
export function SignaturePad({ onConfirm, busy, disabled, minStrokes = SIGN_MIN_STROKES, minWidthRatio = SIGN_MIN_WIDTH_RATIO }: { onConfirm: (png: string, strokes: number) => void; busy?: boolean; disabled?: boolean; minStrokes?: number; minWidthRatio?: number }) {
  const { t } = useTranslation()
  const canvas = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Pt[][]>([])
  const drawing = useRef<number | null>(null)   // pointerId đang vẽ
  const [count, setCount] = useState(0)
  const [ratio, setRatio] = useState(0)

  const redraw = useCallback(() => {
    const c = canvas.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    ctx.clearRect(0, 0, W, H)
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111827'; ctx.fillStyle = '#111827'; ctx.lineWidth = LINE
    for (const s of strokes.current) {
      if (s.length === 1) { ctx.beginPath(); ctx.arc(s[0].x, s[0].y, LINE / 2, 0, Math.PI * 2); ctx.fill(); continue }
      ctx.beginPath(); ctx.moveTo(s[0].x, s[0].y)
      for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y)
      ctx.stroke()
    }
  }, [])

  const sync = useCallback(() => {
    const pts = strokes.current.flat()
    setCount(strokes.current.length)
    let lo = Infinity, hi = -Infinity
    for (const p of pts) { if (p.x < lo) lo = p.x; if (p.x > hi) hi = p.x }
    setRatio(pts.length ? (hi - lo) / W : 0)
  }, [])

  useEffect(() => { redraw() }, [redraw])

  const at = (e: React.PointerEvent): Pt => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
  }
  const down = (e: React.PointerEvent) => {
    if (disabled || busy || drawing.current !== null) return
    e.preventDefault()
    canvas.current?.setPointerCapture(e.pointerId)
    drawing.current = e.pointerId
    strokes.current.push([at(e)])
    redraw()
  }
  const move = (e: React.PointerEvent) => {
    if (drawing.current !== e.pointerId) return
    e.preventDefault()
    const s = strokes.current[strokes.current.length - 1]
    // Gom cả các điểm trung gian (bút / ngón tay nhanh) cho nét mượt
    const list = (e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]) as PointerEvent[]
    const r = canvas.current!.getBoundingClientRect()
    for (const p of list) s.push({ x: ((p.clientX - r.left) / r.width) * W, y: ((p.clientY - r.top) / r.height) * H })
    redraw()
  }
  const up = (e: React.PointerEvent) => {
    if (drawing.current !== e.pointerId) return
    drawing.current = null
    sync()
  }

  const clear = () => { strokes.current = []; drawing.current = null; redraw(); sync() }
  const undo = () => { strokes.current.pop(); redraw(); sync() }
  const ready = count >= minStrokes && ratio >= minWidthRatio
  const confirm = () => {
    if (!ready || !canvas.current) return
    onConfirm(canvas.current.toDataURL('image/png'), strokes.current.length)
  }

  return (
    <div>
      <div style={{ border: '2px dashed var(--ant-color-border, #d9d9d9)', borderRadius: 12, background: '#fff', position: 'relative', lineHeight: 0 }}>
        <canvas ref={canvas} width={W} height={H} aria-label={t('onb.pad.aria')}
          style={{ width: '100%', aspectRatio: `${W} / ${H}`, touchAction: 'none', cursor: 'crosshair', userSelect: 'none', WebkitUserSelect: 'none' }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()} />
        {count === 0 && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', color: '#9ca3af', fontSize: 22, lineHeight: 1.4 }}>{t('onb.pad.placeholder')}</div>}
      </div>
      <Space size="middle" wrap style={{ marginTop: 14, width: '100%', justifyContent: 'space-between' }}>
        <Space size="middle">
          <Button size="large" icon={<ClearOutlined />} onClick={clear} disabled={count === 0 || busy}>{t('onb.pad.clear')}</Button>
          <Button size="large" icon={<UndoOutlined />} onClick={undo} disabled={count === 0 || busy}>{t('onb.pad.undo')}</Button>
        </Space>
        <Space size="middle" align="center">
          {!ready && <span style={{ color: '#d97706', fontSize: 16 }}>{t('onb.pad.needSign')}</span>}
          <Button type="primary" size="large" icon={<CheckOutlined />} style={{ minWidth: 200, height: 52, fontSize: 18 }} disabled={!ready || disabled} loading={busy} onClick={confirm}>{t('onb.pad.confirm')}</Button>
        </Space>
      </Space>
    </div>
  )
}
