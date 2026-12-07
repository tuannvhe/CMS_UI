import { useMemo, useState } from 'react'
import { Select } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { lookups } from '../api/requests'
import { useDebouncedValue } from '../hooks/useDebounce'

export const HANDOVER_SEP = '; '
/** Chuỗi lưu trong đơn → danh sách người (đơn cũ nhập tay là một chuỗi, giữ nguyên làm một mục). */
export const splitHandover = (v?: string | null) => (v ?? '').split(';').map((x) => x.trim()).filter(Boolean)
export const joinHandover = (list: string[]) => list.join(HANDOVER_SEP)
const plain = (label: string) => label.split(' · ')[0]   // "mã - tên" (bỏ phần bộ phận)

/** Chọn một hoặc nhiều người nhận bàn giao công việc, tìm trong nhân viên của mọi bộ phận (theo mã hoặc tên, không dấu). */
export function HandoverSelect({ value, onChange, style }: { value: string[]; onChange: (v: string[]) => void; style?: React.CSSProperties }) {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const dq = useDebouncedValue(q.trim())
  const found = useQuery({ queryKey: ['req', 'employee-search', dq], queryFn: () => lookups.employeeSearch(dq), enabled: dq.length >= 2, staleTime: 60000 })
  const options = useMemo(() => {
    const list = (found.data ?? []).map((e) => ({ value: plain(e.label), label: e.label }))
    const extra = value.filter((v) => !list.some((o) => o.value === v)).map((v) => ({ value: v, label: v }))
    return [...extra, ...list]
  }, [found.data, value])
  return (
    <Select mode="multiple" allowClear showSearch filterOption={false} style={style} placeholder={t('leave.personPick')} value={value} options={options}
      onSearch={setQ} onChange={(v) => { onChange(v); setQ('') }} loading={found.isFetching} notFoundContent={dq.length < 2 ? t('leave.personHint') : undefined} />
  )
}
