import { mix } from './occasions'

/** Độ tương phản WCAG giữa hai màu hex (#RRGGBB). Tối thiểu 4.5 cho chữ thường, 3 cho chữ lớn / biểu tượng. */
function lum(hex: string): number {
  const h = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(a: string, b: string): number {
  const x = lum(a), y = lum(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

const INK_DARK = '#101828', INK_LIGHT = '#FFFFFF'

/** Màu chữ đọc rõ nhất trên nền `bg` (nút / ô màu chủ đạo): trắng hoặc gần đen, tuỳ màu nào tương phản cao hơn. */
export function inkOn(bg: string): string {
  return contrast(INK_LIGHT, bg) >= contrast(INK_DARK, bg) ? INK_LIGHT : INK_DARK
}

/**
 * Màu chữ cùng tông `color` nhưng đủ tương phản (≥ min) trên nền `bg`: nền sáng thì pha đen dần, nền tối thì pha trắng dần.
 * Dùng cho chữ / biểu tượng màu chủ đạo đặt trên nền nhạt cùng màu (thẻ, tab đang chọn) khi dịp lễ có màu chủ đạo quá sáng.
 */
export function readableOn(color: string, bg: string, min = 4.5): string {
  if (contrast(color, bg) >= min) return color
  const toward = lum(bg) > 0.4 ? '#000000' : '#FFFFFF'
  for (let t = 0.1; t <= 1.0001; t += 0.1) {
    const c = mix(color, toward, Math.min(t, 1))
    if (contrast(c, bg) >= min) return c
  }
  return toward
}
