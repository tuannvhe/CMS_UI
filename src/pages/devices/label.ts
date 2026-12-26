import QRCode from 'qrcode'
import type { Device } from '../../api/devices'

/** Mẫu tem: mọi toạ độ / kích thước tính bằng mm, cỡ chữ bằng pt. Lưu nguyên dạng JSON ở Tbl_DeviceLabelTemplate.Json. */
export type LabelFieldKey = 'barcodeSystem' | 'nameVn' | 'nameEn' | 'nameKr' | 'model' | 'serialNo' | 'locationName' | 'storeName' | 'statusName' | 'classifications' | 'specifications' | 'purchaseDate' | 'deviceCode' | 'expenseCode' | 'code' | 'codeB250' | 'seller' | 'documentNo' | 'quantity'
export const LABEL_FIELDS: LabelFieldKey[] = ['barcodeSystem', 'nameVn', 'nameEn', 'nameKr', 'model', 'serialNo', 'locationName', 'storeName', 'statusName', 'classifications', 'specifications', 'purchaseDate', 'deviceCode', 'expenseCode', 'code', 'codeB250', 'seller', 'documentNo', 'quantity']
export type LabelItemType = 'text' | 'qr' | 'barcode' | 'image'
export interface LabelItem {
  id: string; type: LabelItemType
  field?: LabelFieldKey      // text: trường lấy từ thiết bị; qr / barcode: nội dung mã (mặc định barcodeSystem)
  text?: string              // chữ cố định (type text, không chọn trường)
  prefix?: string            // chữ đứng trước giá trị, ví dụ "S/N: "
  x: number; y: number; w: number; h: number
  fontSize: number; bold?: boolean; align: 'left' | 'center' | 'right'
  rotate: 0 | 90 | 180 | 270
  wrap?: boolean             // true: xuống dòng khi dài; false: một dòng, cắt phần thừa
  showText?: boolean         // barcode: in chữ số dưới vạch
  qrMode?: 'url' | 'text'    // qr: 'url' (mặc định) = liên kết mở trang thông tin thiết bị khi quét; 'text' = chỉ mã
}
export interface LabelTemplate { widthMm: number; heightMm: number; pageRotate: 0 | 90; items: LabelItem[] }

export const DEFAULT_SIZE = { w: 80, h: 10 }   // khổ tem mặc định 80 x 10 mm (người dùng chốt 04/12/2026), đổi được trong trình chỉnh

export function defaultTemplate(w = DEFAULT_SIZE.w, h = DEFAULT_SIZE.h): LabelTemplate {
  const qr = Math.min(h - 1, 9)
  const left = qr + 1.5
  const mid = Math.max(20, (w - left) * 0.62)
  const rest = w - left - mid - 1
  return {
    widthMm: w, heightMm: h, pageRotate: 0,
    items: [
      { id: 'qr', type: 'qr', field: 'barcodeSystem', x: 0.5, y: (h - qr) / 2, w: qr, h: qr, fontSize: 6, align: 'center', rotate: 0 },
      { id: 'vn', type: 'text', field: 'nameVn', x: left, y: 0.4, w: mid, h: h * 0.4, fontSize: 7, bold: true, align: 'left', rotate: 0 },
      { id: 'en', type: 'text', field: 'nameEn', x: left, y: h * 0.42, w: mid, h: h * 0.3, fontSize: 5.5, align: 'left', rotate: 0 },
      { id: 'bc', type: 'text', field: 'barcodeSystem', x: left, y: h * 0.72, w: mid, h: h * 0.26, fontSize: 5.5, bold: true, align: 'left', rotate: 0 },
      { id: 'md', type: 'text', field: 'model', prefix: 'Model: ', x: left + mid + 0.5, y: 0.4, w: rest, h: h * 0.3, fontSize: 5, align: 'left', rotate: 0 },
      { id: 'sn', type: 'text', field: 'serialNo', prefix: 'S/N: ', x: left + mid + 0.5, y: h * 0.36, w: rest, h: h * 0.3, fontSize: 5, align: 'left', rotate: 0 },
      { id: 'lc', type: 'text', field: 'locationName', x: left + mid + 0.5, y: h * 0.7, w: rest, h: h * 0.28, fontSize: 5, align: 'left', rotate: 0 },
    ].map((i) => ({ ...i, x: r1(i.x), y: r1(i.y), w: r1(i.w), h: r1(i.h) })) as LabelItem[],
  }
}

export const r1 = (n: number) => Math.round(n * 10) / 10

export function parseTemplate(json: string | null | undefined, w: number, h: number): LabelTemplate {
  try {
    const o = JSON.parse(json ?? '') as Partial<LabelTemplate>
    if (o && Array.isArray(o.items)) return { widthMm: w, heightMm: h, pageRotate: o.pageRotate === 90 ? 90 : 0, items: o.items as LabelItem[] }
  } catch { /* mẫu hỏng: dùng mẫu mặc định */ }
  return defaultTemplate(w, h)
}

export function fieldValue(d: Device, f: LabelFieldKey): string {
  const v = f === 'deviceCode' ? (d.deviceCode || d.barcodeSystem) : d[f]   // thiết bị chưa có Mã thiết bị thì in mã vạch, giống cột Mã thiết bị ở bảng
  if (v == null || v === '') return ''
  if (f === 'purchaseDate') { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v)); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v) }
  return String(v)
}

/** Đường dẫn trang thông tin thiết bị mà QR trên tem mở ra (điện thoại quét bằng camera là mở được, đăng nhập CMS xong sẽ thấy thông tin). */
export const infoUrl = (barcode: string) => `${window.location.origin}/devices/info?c=${encodeURIComponent(barcode)}`
/** Nội dung mã QR / barcode của một phần tử. */
export const codeOf = (d: Device, it: LabelItem) => {
  const v = fieldValue(d, it.field ?? 'barcodeSystem') || d.barcodeSystem
  return it.type === 'qr' && it.qrMode !== 'text' && (it.field ?? 'barcodeSystem') === 'barcodeSystem' ? infoUrl(v) : v
}

// ---- Code 128 (bộ B: ký tự ASCII 32-126), tự cài để khỏi thêm thư viện ----
const C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112']
export { C128 as CODE128_TABLE }

/** Dãy độ rộng vạch / khoảng trắng (bắt đầu bằng vạch đen) của chuỗi ASCII; null nếu có ký tự ngoài 32-126. */
export function code128Modules(text: string): number[] | null {
  if (!text || /[^\x20-\x7e]/.test(text)) return null
  const codes = [104, ...Array.from(text, (c) => c.charCodeAt(0) - 32)]
  const sum = codes.reduce((s, c, i) => s + c * (i === 0 ? 1 : i), 0)
  codes.push(sum % 103, 106)
  return codes.flatMap((c) => Array.from(C128[c], Number))
}

function barcodeSvg(text: string, showText: boolean, fontPt: number): string {
  const m = code128Modules(text)
  if (!m) return `<div style="font-size:5pt;color:#c00">?</div>`
  const total = m.reduce((a, b) => a + b, 0) + 20   // 10 module vùng trống mỗi bên
  let x = 10; let rects = ''
  m.forEach((w, i) => { if (i % 2 === 0) rects += `<rect x="${x}" y="0" width="${w}" height="100"/>`; x += w })
  const bars = `<svg viewBox="0 0 ${total} 100" preserveAspectRatio="none" style="display:block;width:100%;height:${showText ? '70%' : '100%'}" shape-rendering="crispEdges" fill="#000">${rects}</svg>`
  return showText ? `${bars}<div style="height:30%;font-size:${fontPt}pt;line-height:1;text-align:center;white-space:nowrap;overflow:hidden">${esc(text)}</div>` : bars
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const qrCache = new Map<string, string>()
/** Tạo (và nhớ) ảnh QR dạng data URL. */
export async function qrUrl(value: string): Promise<string> {
  const hit = qrCache.get(value); if (hit) return hit
  const u = await QRCode.toDataURL(value, { margin: 0, errorCorrectionLevel: 'M', width: 400, color: { dark: '#000000', light: '#ffffff' } })
  qrCache.set(value, u); return u
}
export const qrCached = (value: string) => qrCache.get(value)

export async function preloadQr(devs: Device[], tpl: LabelTemplate) {
  const vals = new Set<string>()
  for (const d of devs) for (const it of tpl.items) if (it.type === 'qr') vals.add(codeOf(d, it))
  await Promise.all([...vals].map((v) => qrUrl(v).catch(() => '')))
}

/** HTML các phần tử của một tem (toạ độ tuyệt đối theo mm), dùng chung cho xem trước, trình chỉnh và in. */
export function itemHtml(it: LabelItem, d: Device): string {
  const rot = it.rotate ? `transform:rotate(${it.rotate}deg);transform-origin:50% 50%;` : ''
  const box = `position:absolute;left:${it.x}mm;top:${it.y}mm;width:${it.w}mm;height:${it.h}mm;overflow:hidden;${rot}box-sizing:border-box;`
  if (it.type === 'qr') {
    const u = qrCached(codeOf(d, it))
    return `<div style="${box}">${u ? `<img src="${u}" style="width:100%;height:100%;object-fit:contain;display:block;image-rendering:pixelated" alt="">` : ''}</div>`
  }
  if (it.type === 'barcode') return `<div style="${box}">${barcodeSvg(codeOf(d, it), !!it.showText, Math.max(3, it.fontSize))}</div>`
  if (it.type === 'image') return `<div style="${box}">${d.photoUrl ? `<img src="${esc(d.photoUrl)}" style="width:100%;height:100%;object-fit:contain;display:block" alt="">` : ''}</div>`
  const val = it.field ? fieldValue(d, it.field) : (it.text ?? '')
  const text = it.field ? (val ? (it.prefix ?? '') + val : '') : (it.prefix ?? '') + (it.text ?? '')
  const just = it.align === 'center' ? 'center' : it.align === 'right' ? 'flex-end' : 'flex-start'
  const style = `${box}display:flex;align-items:center;justify-content:${just};font-family:Arial,'Segoe UI',sans-serif;font-size:${it.fontSize}pt;font-weight:${it.bold ? 700 : 400};line-height:1.05;text-align:${it.align};color:#000;`
  const inner = `<span style="${it.wrap ? 'white-space:normal;word-break:break-word' : 'white-space:nowrap'};max-width:100%;overflow:hidden">${esc(text)}</span>`
  return `<div style="${style}">${inner}</div>`
}

export const labelInnerHtml = (tpl: LabelTemplate, d: Device) => tpl.items.map((it) => itemHtml(it, d)).join('')

/** Mở hộp thoại in: mỗi tem một trang đúng khổ (CSS @page). Khổ xoay 90° khi máy in nhận tem theo chiều dọc. */
// ---- Vẽ tem thành ảnh đen trắng độ phân giải cao (driver máy in tem xử lý ảnh ổn định hơn chữ vector cỡ nhỏ) ----
const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src })

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = []; let cur = ''
  for (const w of text.split(/\s+/)) {
    const t = cur ? cur + ' ' + w : w
    if (cur && ctx.measureText(t).width > maxW) { lines.push(cur); cur = w } else cur = t
  }
  if (cur) lines.push(cur)
  return lines
}

/** Vẽ một tem ra PNG (data URL), mọi phần tử giống bản HTML; đã ép về đen / trắng thuần để vạch và chữ sắc nét. */
export async function renderLabelPng(tpl: LabelTemplate, d: Device, dpi: number): Promise<string> {
  const k = dpi / 25.4   // px trên mm
  const cv = document.createElement('canvas')
  cv.width = Math.max(1, Math.round(tpl.widthMm * k)); cv.height = Math.max(1, Math.round(tpl.heightMm * k))
  const ctx = cv.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height)
  for (const it of tpl.items) {
    const x = it.x * k, y = it.y * k, w = it.w * k, h = it.h * k
    ctx.save()
    ctx.translate(x + w / 2, y + h / 2); if (it.rotate) ctx.rotate((it.rotate * Math.PI) / 180); ctx.translate(-w / 2, -h / 2)
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip()
    ctx.fillStyle = '#000'
    if (it.type === 'qr') {
      const img = await loadImg(await qrUrl(codeOf(d, it)))
      if (img) { const s = Math.min(w, h); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, (w - s) / 2, (h - s) / 2, s, s) }
    } else if (it.type === 'barcode') {
      const text = codeOf(d, it); const m = code128Modules(text)
      if (m) {
        const total = m.reduce((a, b) => a + b, 0) + 20; const mw = w / total; const bh = it.showText ? h * 0.7 : h
        let bx = 10 * mw; m.forEach((n, i) => { if (i % 2 === 0) ctx.fillRect(bx, 0, n * mw, bh); bx += n * mw })
        if (it.showText) { ctx.font = `${Math.max(3, it.fontSize) * dpi / 72}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, w / 2, h * 0.85, w) }
      }
    } else if (it.type === 'image') {
      const img = d.photoUrl ? await loadImg(d.photoUrl) : null
      if (img) { const s = Math.min(w / img.width, h / img.height); ctx.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s) }
    } else {
      const val = it.field ? fieldValue(d, it.field) : (it.text ?? '')
      const text = it.field ? (val ? (it.prefix ?? '') + val : '') : (it.prefix ?? '') + (it.text ?? '')
      if (text) {
        const px = it.fontSize * dpi / 72
        ctx.font = `${it.bold ? '700' : '400'} ${px}px Arial, "Segoe UI", sans-serif`
        ctx.textBaseline = 'middle'; ctx.textAlign = it.align
        const ax = it.align === 'center' ? w / 2 : it.align === 'right' ? w : 0
        const lines = it.wrap ? wrapLines(ctx, text, w) : [text]
        const lh = px * 1.05; const top = (h - lh * lines.length) / 2 + lh / 2
        lines.forEach((ln, i) => ctx.fillText(ln, ax, top + i * lh))
      }
    }
    ctx.restore()
  }
  const im = ctx.getImageData(0, 0, cv.width, cv.height); const a = im.data
  for (let i = 0; i < a.length; i += 4) { const v = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11 < 170 ? 0 : 255; a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255 }
  ctx.putImageData(im, 0, 0)
  return cv.toDataURL('image/png')
}

export interface PrintOptions { asImage: boolean; dpi: number }

export async function printLabels(tpl: LabelTemplate, devs: Device[], copies: number, opts: PrintOptions = { asImage: true, dpi: 300 }) {
  // Mở cửa sổ ngay lúc bấm (trước khi await) để trình duyệt không chặn popup
  const win = window.open('', '_blank', 'width=900,height=500')
  try {
    await preloadQr(devs, tpl)
    const pngs = opts.asImage ? await Promise.all(devs.map((d) => renderLabelPng(tpl, d, opts.dpi))) : []
    const W = tpl.widthMm, H = tpl.heightMm, rot = tpl.pageRotate === 90
    const pw = rot ? H : W, ph = rot ? W : H
    const one = (d: Device) => {
      const png = opts.asImage ? pngs[devs.indexOf(d)] : null
      const inner = `<div class="lb" style="width:${W}mm;height:${H}mm">${png ? `<img src="${png}" style="display:block;width:${W}mm;height:${H}mm" alt="">` : labelInnerHtml(tpl, d)}</div>`
      return `<div class="pg">${rot ? `<div style="position:absolute;left:${H}mm;top:0;transform:rotate(90deg);transform-origin:0 0">${inner}</div>` : inner}</div>`
    }
    const pages = devs.flatMap((d) => Array.from({ length: Math.max(1, copies) }, () => one(d))).join('')
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Tem thiết bị</title><style>
@page{size:${pw}mm ${ph}mm;margin:0}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
html,body{margin:0;padding:0;background:#fff}
.pg{position:relative;width:${pw}mm;height:${ph}mm;overflow:hidden;page-break-after:always;break-after:page}
.pg:last-child{page-break-after:auto;break-after:auto}
.lb{position:relative;overflow:hidden}
@media screen{body{background:#ddd}.pg{background:#fff;margin:6px auto;box-shadow:0 0 0 1px #999}}
</style></head><body>${pages}</body></html>`
    if (win) {
      win.document.open(); win.document.write(html); win.document.close()
      await new Promise((r) => setTimeout(r, 500 + (opts.asImage ? Math.min(3000, devs.length * 5) : 0)))   // chờ ảnh nạp xong
      win.focus(); win.print()
      return
    }
    // Popup bị chặn: in bằng iframe (đặt ngoài màn hình, đúng khổ giấy để trình duyệt không in trang trắng)
    const f = document.createElement('iframe')
    f.setAttribute('aria-hidden', 'true')
    f.style.cssText = `position:fixed;left:-10000px;top:0;width:${pw}mm;height:${ph}mm;border:0`
    document.body.appendChild(f)
    const doc = f.contentDocument!
    doc.open(); doc.write(html); doc.close()
    await new Promise((r) => setTimeout(r, 600))
    f.contentWindow?.focus(); f.contentWindow?.print()
    setTimeout(() => f.remove(), 60000)
  } catch (e) { win?.close(); throw e }
}
