import { useCallback, useSyncExternalStore } from 'react'

/**
 * Độ dày hàng bảng (nhớ theo trình duyệt, 2026-12-11): 'comfortable' = mặc định, 'compact' = gọn để thấy nhiều dòng hơn.
 * Ghi vào <html data-density> để CSS (khối "Độ dày hàng bảng" cuối index.css) đổi padding mọi bảng .data-table.
 */
export type Density = 'comfortable' | 'compact'
const KEY = 'cmsvn.density'
const EVT = 'cmsvn:density'

const read = (): Density => { try { return localStorage.getItem(KEY) === 'compact' ? 'compact' : 'comfortable' } catch { return 'comfortable' } }
const apply = (d: Density) => { if (typeof document !== 'undefined') document.documentElement.dataset.density = d }
apply(read())

function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb)
  window.addEventListener('storage', cb)
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener('storage', cb) }
}

export function useDensity() {
  const density = useSyncExternalStore(subscribe, read, () => 'comfortable' as Density)
  const setDensity = useCallback((d: Density) => {
    try { localStorage.setItem(KEY, d) } catch { /* bỏ qua */ }
    apply(d)
    window.dispatchEvent(new Event(EVT))
  }, [])
  return { density, setDensity }
}
