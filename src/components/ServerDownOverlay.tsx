import { useEffect, useRef, useState } from 'react'
import { onServerDown } from '../api/serverDown'

const DOWN = [502, 503, 504]

/**
 * Lớp phủ "Máy chủ đang bảo trì" khi máy chủ tắt giữa chừng. Trang bảo trì lấy từ chính nginx (trả về khi IIS tắt) và hiện trong khung toàn màn hình;
 * cứ vài giây hỏi /api/health, máy chủ trả lời lại thì gỡ lớp phủ, không tải lại trang nên dữ liệu đang nhập vẫn còn.
 * Lỗi lẻ (một lời gọi chậm / lỗi 500) không làm hiện lớp phủ: phải kiểm tra trang gốc xác nhận máy chủ đang tắt.
 */
export function ServerDownOverlay() {
  const [html, setHtml] = useState<string | null>(null)
  const probing = useRef(false)
  const lastProbe = useRef(0)

  useEffect(() => onServerDown(async () => {
    if (probing.current || Date.now() - lastProbe.current < 10_000) return
    probing.current = true; lastProbe.current = Date.now()
    try {
      const r = await fetch('/', { cache: 'no-store' })
      if (DOWN.includes(r.status)) {
        const text = await r.text()
        if (/<html/i.test(text)) setHtml(text)
      }
    } catch {
      /* nginx cũng không trả lời: không có trang bảo trì để hiện, để giao diện báo lỗi như cũ */
    } finally { probing.current = false }
  }), [])

  useEffect(() => {
    if (html === null) return
    const id = setInterval(async () => {
      try {
        const r = await fetch('/api/health', { cache: 'no-store', credentials: 'include' })
        if (r.ok) setHtml(null)
      } catch { /* vẫn đang bảo trì */ }
    }, 8_000)
    return () => clearInterval(id)
  }, [html])

  if (html === null) return null
  return (
    <iframe
      title="maintenance"
      srcDoc={html}
      sandbox="allow-scripts allow-same-origin"
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, zIndex: 3000, background: '#fff' }}
    />
  )
}
