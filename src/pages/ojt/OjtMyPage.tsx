import { useState } from 'react'
import { Button, Dropdown, Empty, Progress, Skeleton } from 'antd'
import { CheckCircleFilled, CoffeeOutlined, EditOutlined, InfoCircleOutlined, InfoCircleFilled, WarningFilled } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { useToast } from '../../hooks/useToast'
import { adminError } from '../../api/userAdmin'
import { ojt, type OjtDay } from '../../api/ojt'
import { OjtAvatar, OjtStatusTag, dmy, useOjtAvatars } from './OjtCommon'
import { MyReviews } from './OjtReviews'
import { ojtLocale } from './OjtDayCard'
import { OjtBook } from './OjtBook'
import './ojt.css'
import './ojt-my.css'
import './ojt-my2.css'

/**
 * Nhật ký OJT của nhân viên mới: cả màn hình là một cuốn sổ lật trang (viết nhật ký ngay trên trang).
 * Phía trên chỉ có một dòng trạng thái gọn: hôm nay, tiến độ, ngày chưa viết (bấm để nhảy tới trang đó) và nút Thông tin (mentor, nhận xét tuần, quy tắc).
 */
export default function OjtMyPage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['ojt-mine'], queryFn: ojt.mine })
  const [focus, setFocus] = useState<{ date: string; edit?: boolean; nonce: number } | undefined>()
  const save = useMutation({
    mutationFn: (v: { date: string; content: string; difficulty: string }) => ojt.saveLog(v.date, { content: v.content, difficulty: v.difficulty }),
    onSuccess: () => { toast.success(t('ojt.saved')); qc.invalidateQueries({ queryKey: ['ojt-mine'] }) },
    onError: (e) => { const { detail, code } = adminError(e); toast.error(t(`ojt.err.${detail || code}`, { defaultValue: t('ojt.err.generic') })) },
  })
  const loc = ojtLocale(i18n.language)
  const d = q.data
  const today = dayjs().format('YYYY-MM-DD')
  const todayDay = d?.days.find((x) => x.date === today)
  const stateOf = (x: OjtDay) => (x.log ? 'done' : x.onLeave ? 'leave' : x.date === today ? 'today' : 'miss')
  const missDays = (d?.days ?? []).filter((x) => stateOf(x) === 'miss').sort((a, b) => a.date.localeCompare(b.date))
  const pct = d?.due ? Math.min(100, Math.round((d.plan.written / d.due) * 100)) : 0
  const leaders = d?.leaders ?? []
  const mentors = d?.mentors?.length ? d.mentors : d?.plan.mentorId ? [{ id: d.plan.mentorId, name: d.plan.mentorName ?? d.plan.mentorId }] : []
  const photos = useOjtAvatars([...mentors.map((m) => m.id), ...leaders.map((l) => l.id)])
  const jump = (date: string, edit: boolean) => setFocus({ date, edit, nonce: Date.now() })

  if (q.isLoading) return <div className="page wide"><Skeleton active /></div>
  if (!d) return <div className="page wide"><Empty description={t('ojt.noPlan')} /></div>
  return (
    <div className="page wide ojt-root ojt-my2">
      {d.days.length === 0 && <div className="ojt-statusbar">
        <div className={`ojt-st-today ${todayDay ? stateOf(todayDay) : 'off'}`}>
          {!todayDay ? <><CoffeeOutlined /> {t('ojt.todayOff')}</>
            : todayDay.log ? <><CheckCircleFilled /> {t('ojt.todayDone')}</>
              : todayDay.onLeave ? <><CoffeeOutlined /> {t('ojt.todayLeave')}</> : <b>{t('ojt.todayTodo')}</b>}
        </div>
        {todayDay?.canWrite && !todayDay.onLeave && (
          <Button type={todayDay.log ? 'default' : 'primary'} icon={<EditOutlined />} onClick={() => jump(todayDay.date, true)}>{todayDay.log ? t('ojt.edit') : t('ojt.writeToday')}</Button>
        )}
        <div className="ojt-st-prog" title={t('ojt.progress', { done: d.plan.written, due: d.due })}>
          <Progress percent={pct} size="small" showInfo={false} strokeColor="var(--c-primary)" />
          <span>{d.plan.written}/{d.due}</span>
        </div>
        {missDays.length > 0 && (
          <Dropdown trigger={['click']} menu={{
            items: missDays.map((x) => ({ key: x.date, label: <span>{dayjs(x.date).locale(loc).format('ddd DD/MM')} · {x.canWrite ? t('ojt.catchUp') : t('ojt.tooLate')}</span>, icon: x.canWrite ? <EditOutlined /> : undefined })),
            onClick: ({ key }) => { const x = missDays.find((m) => m.date === key); if (x) jump(x.date, x.canWrite) },
          }}>
            <Button danger icon={<WarningFilled />}>{t('ojt.missWarn', { n: missDays.length })}</Button>
          </Dropdown>
        )}
        <span className="ojt-st-sp" />
        <OjtStatusTag status={d.plan.status} />
      </div>}
      <div className="ojt-pp-dock">
      <div className="ojt-pp-main">
      {d.days.length === 0 ? <Empty description={t('ojt.noDays')} style={{ padding: 40 }} /> : (
        <OjtBook detail={d} focus={focus} onSaveLog={(date, v) => save.mutateAsync({ date, ...v })} leading={<>
        <div className={`ojt-st-today ${todayDay ? stateOf(todayDay) : 'off'}`}>
          {!todayDay ? <><CoffeeOutlined /> {t('ojt.todayOff')}</>
            : todayDay.log ? <><CheckCircleFilled /> {t('ojt.todayDone')}</>
              : todayDay.onLeave ? <><CoffeeOutlined /> {t('ojt.todayLeave')}</> : <b>{t('ojt.todayTodo')}</b>}
        </div>
        {todayDay?.canWrite && !todayDay.onLeave && (
          <Button type={todayDay.log ? 'default' : 'primary'} icon={<EditOutlined />} onClick={() => jump(todayDay.date, true)}>{todayDay.log ? t('ojt.edit') : t('ojt.writeToday')}</Button>
        )}
        <div className="ojt-st-prog" title={t('ojt.progress', { done: d.plan.written, due: d.due })}>
          <Progress percent={pct} size="small" showInfo={false} strokeColor="var(--c-primary)" />
          <span>{d.plan.written}/{d.due}</span>
        </div>
        {missDays.length > 0 && (
          <Dropdown trigger={['click']} menu={{
            items: missDays.map((x) => ({ key: x.date, label: <span>{dayjs(x.date).locale(loc).format('ddd DD/MM')} · {x.canWrite ? t('ojt.catchUp') : t('ojt.tooLate')}</span>, icon: x.canWrite ? <EditOutlined /> : undefined })),
            onClick: ({ key }) => { const x = missDays.find((m) => m.date === key); if (x) jump(x.date, x.canWrite) },
          }}>
            <Button danger icon={<WarningFilled />}>{t('ojt.missWarn', { n: missDays.length })}</Button>
          </Dropdown>
        )}
        <span className="ojt-st-sp" />
        <OjtStatusTag status={d.plan.status} />
      </>} />
      )}
      </div>
      <aside className="ojt-pp-aside om-info">
        <div className="ojt-pp-aside-head"><b>{t('ojt.book.info')}</b></div>
        <div className="ojt-pp-aside-in">
        <p className="om-period"><InfoCircleFilled /> {dmy(d.plan.startDate)} → {dmy(d.plan.endDate)}</p>
        <div className="ojt-side-card">
          <div className="ojt-side-title">{t('ojt.mentorTitle')}</div>
          {mentors.length > 0 ? (
            <div className="ojt-persons">{mentors.map((m) => (
              <div key={m.id} className="ojt-person"><OjtAvatar name={m.name} src={photos[m.id]} size={44} /><div><b>{m.name}</b><span>{m.id}</span></div></div>
            ))}</div>
          ) : <p className="ojt-muted">{t('ojt.waitingMentor')}</p>}
          {leaders.length > 0 && (
            <>
              <div className="ojt-side-title ojt-side-title-2">{t('ojt.leadersLabel')}</div>
              <div className="ojt-people">{leaders.map((l) => <span key={l.id} className="ojt-person-chip" title={l.id}><OjtAvatar name={l.name} src={photos[l.id]} size={22} />{l.name}</span>)}</div>
            </>
          )}
        </div>
        <MyReviews reviews={d.reviews ?? []} />
        <div className="ojt-side-card ojt-rule"><InfoCircleOutlined /> {t('ojt.rule', { days: 3 })}</div>
      </div>
      </aside>
      </div>
    </div>
  )
}
