import type { ReactNode } from 'react'
import { DatePicker, Input, Select } from 'antd'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { FilterBar, FilterRow, PillFilter } from '../../components/FilterBar'
import { SearchBox } from '../../components/SearchBox'
import { STATUS_LIST } from './onboardingUtil'
import type { OnbFilterState } from './useOnbFilter'

/** Thanh lọc chuẩn (FilterBar): hàng trạng thái dạng pill, hàng tìm & lọc (tìm tên / mã đứng đầu), hàng thao tác tuỳ ý (`actions`). */
export function OnbFilterBar({ f, actions, noFuture }: { f: OnbFilterState; actions?: ReactNode; noFuture?: boolean }) {
  const { t } = useTranslation()
  const reset = () => f.setPage(1)
  return (
    <FilterBar>
      <FilterRow kind="status">
        <PillFilter value={f.status} onChange={(k) => { f.setStatus(k); reset() }}
          options={[{ key: '', label: t('onb.allStatus') }, ...STATUS_LIST.map((s) => ({ key: s, label: t(`onb.status.${s}`) }))]} />
      </FilterRow>
      <FilterRow kind="find">
        <SearchBox allowClear style={{ width: 280 }} placeholder={t('onb.searchPh')} onSearch={(x) => { f.setSearch(x.trim()); reset() }} />
        <DatePicker.RangePicker value={f.range} format="DD/MM/YYYY" placeholder={[t('onb.startFrom'), t('onb.startTo')]}
          disabledDate={noFuture ? (d) => d.isAfter(dayjs().endOf('day')) : undefined}
          onChange={(r) => { f.setRange(r && r[0] && r[1] ? [r[0], r[1]] : null); reset() }} />
        <Select allowClear placeholder={t('onb.factory')} style={{ width: 120 }} value={f.factory} onChange={(x) => { f.setFactory(x); reset() }} options={[{ value: 'BN', label: 'BN' }, { value: 'HY', label: 'HY' }]} />
        <Input allowClear style={{ width: 190 }} placeholder={t('onb.department')} value={f.deptInput} onChange={(e) => { f.setDeptInput(e.target.value); reset() }} />
        {!f.range && <span className="cell-muted" style={{ fontSize: 13 }}>{t('onb.defaultRange')}</span>}
      </FilterRow>
      {actions && <FilterRow kind="actions">{actions}</FilterRow>}
    </FilterBar>
  )
}
