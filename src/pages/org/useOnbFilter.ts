import { useState } from 'react'
import { type Dayjs } from 'dayjs'
import { useDebouncedValue } from '../../hooks/useDebounce'

/** Trạng thái bộ lọc dùng chung cho màn HR (Form NV mới) và màn ký trên tablet: cùng bộ lọc, cùng cách tìm. */
export function useOnbFilter() {
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null)
  const [factory, setFactory] = useState<string | undefined>()
  const [deptInput, setDeptInput] = useState('')
  const department = useDebouncedValue(deptInput.trim())
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const filter = { from: range?.[0].format('YYYY-MM-DD'), to: range?.[1].format('YYYY-MM-DD'), factory, department, q: search, status: status || undefined }
  return { range, setRange, factory, setFactory, deptInput, setDeptInput, search, setSearch, status, setStatus, page, setPage, filter }
}
export type OnbFilterState = ReturnType<typeof useOnbFilter>

