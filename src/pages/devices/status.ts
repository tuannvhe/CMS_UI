import { foldText } from '../../utils/search'

const PALETTE = ['#1677ff', '#13a8a8', '#722ed1', '#eb2f96', '#fa8c16', '#2f54eb', '#08979c', '#d4380d']
/** Màu trạng thái: nhận theo từ khoá thường gặp (hỏng đỏ, đang dùng xanh lá, kho vàng...), còn lại lấy màu cố định theo mã để cùng trạng thái luôn cùng màu. */
export function statusColor(name?: string | null, code?: string | null): string {
  const f = foldText(`${name ?? ''} ${code ?? ''}`)
  if (/hong|broken|damage|loi|fault|repair|sua chua|bao hanh/.test(f)) return '#cf1322'
  if (/thanh ly|scrap|dispos|huy|mat\b|lost|ngung/.test(f)) return '#595959'
  if (/muon|cho muon|loan|borrow|dieu chuyen|transfer/.test(f)) return '#096dd9'
  if (/\bkho\b|store|spare|du phong|ranh|idle|chua dung|unused|moi/.test(f)) return '#d48806'
  if (/dang dung|su dung|hoat dong|active|in use|tot|ok\b|binh thuong|normal/.test(f)) return '#389e0d'
  let h = 0; for (const c of `${code ?? name ?? ''}`) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}
