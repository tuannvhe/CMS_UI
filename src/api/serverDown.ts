/**
 * Máy chủ tắt hoặc đang bảo trì: giao diện đã nạp sẵn trong trình duyệt nên vẫn chuyển tab được, chỉ các lời gọi API lỗi.
 * Khi lời gọi API lỗi kiểu "máy chủ không trả lời" (mất kết nối / 502 / 503 / 504), báo cho lớp phủ bảo trì (ServerDownOverlay) kiểm tra lại.
 */
const EVENT = 'cmsvn:server-down'

export function reportServerDown() {
  window.dispatchEvent(new Event(EVENT))
}

export function onServerDown(handler: () => void) {
  window.addEventListener(EVENT, handler)
  return () => window.removeEventListener(EVENT, handler)
}
