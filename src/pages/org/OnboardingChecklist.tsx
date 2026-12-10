import { useState } from 'react'
import { Alert, Button, Checkbox, Empty, Input, Skeleton, Tag } from 'antd'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { onbForms, type OnbChecklistView, type OnbDetail } from '../../api/onboarding'
import { useToast } from '../../hooks/useToast'
import { onbErrorText } from './onboardingUtil'
import { detailKey, toSet } from './onboardingChecklistApi'

/** Checklist nhận đồ sửa trực tiếp: tick là lưu ngay (không có nút Lưu), ghi chú lưu khi rời ô. Dùng chung trong dòng mở rộng của bảng và trong chi tiết. */
export function OnbChecklistInline({ employeeId, isAdmin }: { employeeId: string; isAdmin: boolean }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: detailKey(employeeId), queryFn: () => onbForms.person(employeeId), retry: false })
  const [saving, setSaving] = useState(0)
  const items = q.data?.checklist ?? []

  const save = useMutation({
    mutationFn: (next: OnbChecklistView[]) => onbForms.setChecklist(employeeId, toSet(next)),
    onMutate: () => setSaving((n) => n + 1),
    onSettled: () => { setSaving((n) => n - 1); void qc.invalidateQueries({ queryKey: ['onb', 'people'] }) },
    onError: async (e) => { toast.error((await onbErrorText(t, e)).text); void qc.invalidateQueries({ queryKey: detailKey(employeeId) }) },
  })
  /** Lấy danh sách mới nhất từ cache (tránh ghi đè khi bấm nhanh nhiều ô), sửa một mục rồi lưu cả danh sách */
  const patch = (c: OnbChecklistView, change: Partial<OnbChecklistView>, persist = true) => {
    const cur = qc.getQueryData<OnbDetail>(detailKey(employeeId))
    if (!cur) return
    const next = cur.checklist.map((x) => (x.sheet === c.sheet && x.itemKey === c.itemKey ? { ...x, ...change } : x))
    qc.setQueryData<OnbDetail>(detailKey(employeeId), { ...cur, checklist: next })
    if (persist) save.mutate(next)
  }

  if (q.isLoading) return <Skeleton active paragraph={{ rows: 3 }} title={false} />
  if (q.isError) return <Alert type="error" showIcon message={t('onb.loadFail')} action={<Button size="small" onClick={() => q.refetch()}>{t('onb.retry')}</Button>} />
  if (items.length === 0) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('onb.none')} />

  const sheets = Array.from(new Set(items.map((c) => c.sheet)))
  // Tick / bỏ tick cả danh sách một lần (mục nhân viên đã xác nhận nhận thì chỉ Admin mới bỏ được)
  const editable = items.filter((c) => !c.received || isAdmin)
  const allOn = editable.length > 0 && editable.every((c) => c.delivered)
  const toggleAll = () => {
    const cur = qc.getQueryData<OnbDetail>(detailKey(employeeId))
    if (!cur) return
    const on = !allOn
    const next = cur.checklist.map((x) => (!x.received || isAdmin ? { ...x, delivered: on } : x))
    qc.setQueryData<OnbDetail>(detailKey(employeeId), { ...cur, checklist: next })
    save.mutate(next)
  }
  return (
    <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap', alignItems: 'flex-start' }}>
      <div style={{ flexBasis: '100%' }}>
        <Checkbox checked={allOn} indeterminate={!allOn && editable.some((c) => c.delivered)} disabled={editable.length === 0} onChange={toggleAll}>
          <b>{allOn ? t('onb.untickAll') : t('onb.tickAll')}</b>
        </Checkbox>
      </div>
      {sheets.map((sh) => (
        <div key={sh} style={{ flex: '1 1 380px', minWidth: 320 }}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>
            {sh}{' '}
            <span className="cell-muted" style={{ fontWeight: 400, fontSize: 12 }}>{items.filter((c) => c.sheet === sh && c.delivered).length}/{items.filter((c) => c.sheet === sh).length}</span>
          </div>
          {items.filter((c) => c.sheet === sh).map((c) => (
            <div key={c.itemKey} style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 6 }}>
              <Checkbox checked={c.delivered} disabled={c.received && !isAdmin} onChange={(e) => patch(c, { delivered: e.target.checked })} />
              <span style={{ flex: 1 }}>{c.label}</span>
              <Input size="small" style={{ width: 160 }} placeholder={t('onb.note')} maxLength={200} value={c.note ?? ''}
                onChange={(e) => patch(c, { note: e.target.value }, false)} onBlur={() => patch(c, {})} />
              {c.received && <Tag color="green" style={{ margin: 0 }}>{t('onb.received', { d: c.receivedAt ? dayjs(c.receivedAt).format('DD/MM/YYYY') : '' })}</Tag>}
            </div>
          ))}
        </div>
      ))}
      <div className="cell-muted" style={{ flexBasis: '100%', fontSize: 12 }}>{saving > 0 ? t('onb.autoSaving') : t('onb.autoSaved')}</div>
    </div>
  )
}
