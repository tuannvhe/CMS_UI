import { useEffect } from 'react'

/**
 * Bỏ khỏi danh sách đã tick những khoá không còn trong dữ liệu hiện tại
 * (đơn vừa duyệt / từ chối / xoá rồi tải lại) để tick không bị "dính" và không bị gửi nhầm vào thao tác hàng loạt.
 * `valid` = undefined khi dữ liệu chưa tải xong (khi đó không làm gì).
 */
export function usePruneSelection<K extends string | number>(picked: K[], setPicked: (f: (p: K[]) => K[]) => void, valid: K[] | undefined) {
  useEffect(() => {
    if (!valid || picked.length === 0) return
    const ok = new Set(valid)
    if (picked.some((k) => !ok.has(k))) setPicked((p) => p.filter((k) => ok.has(k)))
  }, [valid, picked, setPicked])
}
