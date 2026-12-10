/** Xem trước và in PDF ngay trên web: vẽ từng trang bằng pdf.js (không dùng iframe/blob PDF vì nhiều cấu hình bảo mật chặn) và in qua hộp thoại in của trình duyệt. */
async function load(blob: Blob) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  if (!pdfjs.GlobalWorkerOptions.workerPort) {
    const Worker = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker')).default
    pdfjs.GlobalWorkerOptions.workerPort = new Worker()
  }
  return pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise
}

async function draw(blob: Blob, targetWidth: number, dpr: number, each: (canvas: HTMLCanvasElement, n: number) => void, isDead: () => boolean = () => false) {
  const doc = await load(blob)
  for (let n = 1; n <= doc.numPages && !isDead(); n++) {
    const page = await doc.getPage(n)
    const base = page.getViewport({ scale: 1 })
    const vp = page.getViewport({ scale: (targetWidth / base.width) * dpr })
    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height)
    await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise
    each(canvas, n)
  }
  return doc.numPages
}

export async function previewPdf(blob: Blob, host: HTMLElement, isDead: () => boolean) {
  host.replaceChildren()
  const width = Math.max(host.clientWidth - 24, 320)
  await draw(blob, width, 2, (c) => {
    c.style.cssText = `width:${width}px;height:auto;display:block;margin:8px auto;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.25)`
    host.appendChild(c)
  }, isDead)
}

export async function printPdf(blob: Blob) {
  const imgs: string[] = []
  await draw(blob, 1240, 2, (c) => imgs.push(c.toDataURL('image/jpeg', 0.92)))   // ~A4 ở 150 dpi × 2
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Biên bản</title><style>
@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff}
.pg{width:210mm;height:297mm;page-break-after:always;break-after:page;overflow:hidden}
.pg:last-child{page-break-after:auto;break-after:auto}.pg img{display:block;width:210mm;height:297mm}
</style></head><body>${imgs.map((s) => `<div class="pg"><img src="${s}" alt=""></div>`).join('')}</body></html>`
  const f = document.createElement('iframe')
  f.setAttribute('aria-hidden', 'true')
  f.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0'
  document.body.appendChild(f)
  const doc = f.contentDocument!
  doc.open(); doc.write(html); doc.close()
  await new Promise((r) => setTimeout(r, 600))
  f.contentWindow?.focus(); f.contentWindow?.print()
  setTimeout(() => f.remove(), 60000)
}
