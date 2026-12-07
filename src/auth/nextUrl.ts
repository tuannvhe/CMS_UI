/**
 * Đường dẫn quay lại sau đăng nhập (?next=). Chỉ nhận đường dẫn nội bộ ("/..." không phải "//" hay "/\"), không vòng về trang đăng nhập,
 * để link chia sẻ (ví dụ /meals/vote) đưa người chưa đăng nhập tới đăng nhập rồi về đúng trang mà không bị lợi dụng chuyển hướng ra ngoài.
 */
export function safeNext(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 300) return null
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\') || /[\r\n]/.test(raw)) return null
  if (raw === '/login' || raw.startsWith('/login?') || raw.startsWith('/login/')) return null
  return raw
}

/** Địa chỉ trang đăng nhập kèm ?next= cho trang hiện tại (rỗng nếu đang ở trang chủ). */
export function loginUrlFor(pathWithSearch: string): string {
  const n = safeNext(pathWithSearch)
  return !n || n === '/' ? '/login' : `/login?next=${encodeURIComponent(n)}`
}
