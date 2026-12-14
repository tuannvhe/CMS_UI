import { useState } from 'react'
import { Empty, Skeleton, Tag } from 'antd'
import { CheckOutlined } from '@ant-design/icons'
import type { TFunction } from 'i18next'
import dayjs from 'dayjs'
import type { AttendanceDay, ColumnSums } from '../api/attendance'
import { num } from '../utils/format'
import { trServer } from '../utils/serverText'
import { DayToggle, formsExpandable } from './attendanceColumns'

type Num = keyof AttendanceDay & ('dayWorkHours' | 'nightWorkHours' | 'otSunday' | 'otSundayNight' | 'otHoliday' | 'otHolidayNight' | 'otBefore22' | 'otAfter22' | 'otNight' | 'leaveAnnual' | 'leaveUnpaid' | 'leaveInsurance' | 'leaveMaternity' | 'leaveSpecial')
const WORK: Num[] = ['dayWorkHours', 'nightWorkHours']
const OT: Num[] = ['otSunday', 'otSundayNight', 'otHoliday', 'otHolidayNight', 'otBefore22', 'otAfter22', 'otNight']
const LEAVE: Num[] = ['leaveAnnual', 'leaveUnpaid', 'leaveInsurance', 'leaveMaternity', 'leaveSpecial']
const LABEL: Record<Num, string> = {
  dayWorkHours: 'att.dayWork', nightWorkHours: 'att.nightWork', otSunday: 'att.otSunday', otSundayNight: 'att.otSundayNight', otHoliday: 'att.otHoliday', otHolidayNight: 'att.otHolidayNight',
  otBefore22: 'att.otBefore22', otAfter22: 'att.otAfter22', otNight: 'att.otNight', leaveAnnual: 'att.leaveAnnual', leaveUnpaid: 'att.leaveUnpaid', leaveInsurance: 'att.leaveInsurance',
  leaveMaternity: 'att.leaveMaternity', leaveSpecial: 'att.leaveSpecial',
}
const TONE = { work: { bg: '#EEF4FF', fg: '#1D4ED8' }, ot: { bg: '#FFF4E5', fg: '#B45309' }, leave: { bg: '#ECFDF3', fg: '#067647' } }

function Chip({ label, value, tone }: { label: string; value: number; tone: keyof typeof TONE }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6, padding: '3px 9px', borderRadius: 999, background: TONE[tone].bg, color: TONE[tone].fg, fontSize: 12.5, lineHeight: 1.5 }}>
      {label}<b style={{ fontSize: 14 }}>{num(value)}</b>
    </span>
  )
}

const edge = (r: AttendanceDay) => (r.dayKind === 'Ngày Lễ' ? '#F04438' : r.dayKind === 'Ngày nghỉ' ? '#98A2B3' : r.status === 'Không đi làm' ? '#F79009' : 'var(--c-primary, #D6336C)')

/** Bảng công cá nhân trên điện thoại: mỗi ngày một thẻ (ngày, ca, giờ vào / ra, các khoản giờ khác 0), không phải kéo ngang. */
export function AttendanceCards({ rows, sums, loading, t }: { rows: AttendanceDay[]; sums?: ColumnSums; loading: boolean; t: TFunction }) {
  const [open, setOpen] = useState<React.Key[]>([])
  const expand = formsExpandable(t, open, setOpen)
  if (loading && rows.length === 0) return <Skeleton active paragraph={{ rows: 6 }} />
  const groups = () => [['work', WORK], ['ot', OT], ['leave', LEAVE]] as const
  const total = (keys: Num[]) => keys.reduce((a, k) => a + (Number(sums?.[k as keyof ColumnSums]) || 0), 0)
  return (
    <div style={{ display: 'grid', gap: 10, paddingBottom: 96 }}>
      {sums && (
        <div style={{ position: 'sticky', top: 0, zIndex: 5, background: 'var(--c-surface, #fff)', color: 'var(--c-text, #101828)', border: '1px solid var(--c-border, #EAECF0)', borderRadius: 12, padding: '10px 12px', boxShadow: '0 2px 8px rgba(16,24,40,.06)' }}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>{rows.length} {t('att.date').toLowerCase()}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {total(WORK) > 0 && <Chip label={t('att.groupWork')} value={total(WORK)} tone="work" />}
            {total(OT) > 0 && <Chip label={t('att.groupOt')} value={total(OT)} tone="ot" />}
            {total(LEAVE) > 0 && <Chip label={t('att.groupLeave')} value={total(LEAVE)} tone="leave" />}
            {(sums.hungYenDays ?? 0) > 0 && <Chip label={t('att.hungYen')} value={sums.hungYenDays ?? 0} tone="work" />}
          </div>
        </div>
      )}
      {rows.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />}
      {rows.map((r) => {
        const d = dayjs(r.date)
        const isOpen = open.includes(r.date)
        return (
          <div key={r.date} style={{ border: '1px solid var(--c-border, #EAECF0)', borderLeft: `4px solid ${edge(r)}`, borderRadius: 12, padding: '10px 12px', background: r.dayKind === 'Ngày nghỉ' ? 'var(--c-surface-2, #F9FAFB)' : 'var(--c-surface, #fff)', color: 'var(--c-text, #101828)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ minWidth: 44, flex: 'none', textAlign: 'center', lineHeight: 1.15 }}>
                <div style={{ fontSize: 22, fontWeight: 700 }}>{d.format('DD')}</div>
                <div style={{ fontSize: 11, color: 'var(--c-muted, #667085)' }}>{d.format('MM/YYYY')}</div>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{trServer(r.dayName, t)}{r.shift ? ` · ${trServer(r.shift, t)}` : ''}</div>
                <div style={{ fontSize: 12, color: 'var(--c-muted, #667085)' }}>{trServer(r.dayKind, t)}{r.status === 'Không đi làm' ? ` · ${trServer(r.status, t)}` : ''}</div>
              </div>
              <div style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: .2 }}>{r.timeIn ?? '--:--'} <span style={{ color: '#98A2B3', fontWeight: 400 }}>→</span> {r.timeOut ?? '--:--'}</div>
                <div style={{ fontSize: 11, color: 'var(--c-muted, #667085)' }}>{t('att.timeIn')} · {t('att.timeOut')}</div>
              </div>
            </div>
            {(groups().some(([, keys]) => keys.some((k) => Number(r[k]) > 0)) || r.hungYen || r.hyScan || r.swapDay) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {groups().flatMap(([tone, keys]) => keys.filter((k) => Number(r[k]) > 0).map((k) => <Chip key={k} label={t(LABEL[k])} value={Number(r[k])} tone={tone} />))}
                {(r.hungYen || r.hyScan) && <Tag color="green" style={{ margin: 0 }}><CheckOutlined /> {t('att.hungYen')}</Tag>}
                {r.swapDay && <Tag color="orange" style={{ margin: 0 }}>{t('att.swapDay', { defaultValue: 'Làm bù' })}</Tag>}
              </div>
            )}
            {(r.otFrom || r.otTo || r.overnightExitOf || (r.otRegs?.length ?? 0) > 0) && (
              <div style={{ marginTop: 6, fontSize: 12.5, color: 'var(--c-muted, #667085)', display: 'grid', gap: 2 }}>
                {(r.otRegs?.length ?? 0) > 1 || (r.otRegs ?? []).some((o) => o.state === 'pending')
                  ? r.otRegs!.map((o) => <div key={o.id} style={{ opacity: o.state === 'pending' ? 0.55 : 1 }}>{t('att.groupOt')}: <b>{o.from ?? '--:--'} → {o.to ?? '--:--'}</b>{o.state === 'pending' ? ` · ${t('att.forms.pending')}` : ''}</div>)
                  : (r.otFrom || r.otTo) && <div>{t('att.groupOt')}: <b>{r.otFrom ?? '--:--'} → {r.otTo ?? '--:--'}</b></div>}
                {r.overnightExitOf && <div>{t('att.overnightExit', { date: dayjs(r.overnightExitOf).format('DD/MM') })}</div>}
              </div>
            )}
            <div style={{ marginTop: 6 }}><DayToggle r={r} keys={open} setKeys={setOpen} rowKey={(x) => x.date} t={t} /></div>
            {isOpen && expand.rowExpandable(r) && <div style={{ marginTop: 8, overflowX: 'auto' }}>{expand.expandedRowRender(r)}</div>}
          </div>
        )
      })}
    </div>
  )
}
