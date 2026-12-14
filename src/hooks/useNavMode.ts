import { useCallback, useSyncExternalStore } from 'react'

/**
 * Kiểu thanh menu bên trái (nhớ theo trình duyệt):
 *   'compact' = cột gọn có ghim sao + thu gọn (mặc định, 2026-12-11)
 *   'classic' = kiểu cũ: cột icon + cột danh sách màn
 */
export type NavMode = 'compact' | 'classic'
const KEY = 'cmsvn.navMode'
const EVT = 'cmsvn:navmode'

const read = (): NavMode => { try { return localStorage.getItem(KEY) === 'classic' ? 'classic' : 'compact' } catch { return 'compact' } }

function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb)
  window.addEventListener('storage', cb)
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener('storage', cb) }
}

export function useNavMode() {
  const mode = useSyncExternalStore(subscribe, read, () => 'compact' as NavMode)
  const setMode = useCallback((m: NavMode) => {
    try { localStorage.setItem(KEY, m) } catch { /* bỏ qua */ }
    window.dispatchEvent(new Event(EVT))
  }, [])
  return { mode, setMode }
}
