import { onbForms, type OnbChecklistView } from '../../api/onboarding'

export const detailKey = (id: string) => ['onb', 'detail', id]
export const toSet = (items: OnbChecklistView[]) => items.map((c) => ({ sheet: c.sheet, itemKey: c.itemKey, itemLabel: c.label, delivered: c.delivered, note: c.note?.trim() || null }))

/** Giao đồ hàng loạt: đánh dấu "đã giao" mọi mục chưa giao cho nhiều người một lúc. Trả về số người được cập nhật / lỗi. */
export async function deliverAll(ids: string[]): Promise<{ updated: number; failed: number }> {
  let updated = 0, failed = 0
  for (const id of ids) {
    try {
      const d = await onbForms.person(id)
      if (d.checklist.length === 0 || d.checklist.every((c) => c.delivered)) continue
      await onbForms.setChecklist(id, toSet(d.checklist.map((c) => ({ ...c, delivered: true }))))
      updated++
    } catch { failed++ }
  }
  return { updated, failed }
}
