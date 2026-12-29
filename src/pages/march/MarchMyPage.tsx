import { Avatar, Button, Empty, Skeleton, Tag } from 'antd'
import { TrophyOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { march, type MarchMine } from '../../api/march'
import { PageBanner } from '../../components/PageBanner'
import { SqlNotReady } from '../../components/SqlNotReady'
import { dateRange, isNotReady } from './marchShared'
import './march.css'

const COLOR: Record<MarchMine['survey'], string> = { off: 'default', waiting: 'blue', open: 'red', closed: 'default', answered: 'green' }

/** Các đợt hành quân của tôi và tình trạng form đánh giá từng đợt. */
export default function MarchMyPage() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const q = useQuery({ queryKey: ['march', 'mine'], queryFn: march.mine, retry: false })
  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<TrophyOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />} title={t('nav.marchMy')} subtitle={t('nav.marchMyDesc')} />
      {q.isLoading ? <Skeleton active />
        : q.isError ? <SqlNotReady title={isNotReady(q.error) ? t('mc.notReady') : t('mc.err.generic')} onRetry={() => q.refetch()} loading={q.isFetching} />
        : !q.data?.length ? <Empty description={t('mc.my.empty')} />
        : (
          <div className="mc-list">
            {q.data.map((r) => (
              <div key={r.eventId} className="mc-trip">
                <div>
                  <b>{r.title}</b>
                  <p>{[r.roundNo ? t('mc.round', { n: r.roundNo }) : '', dateRange(r.startDate, r.endDate), r.location].filter(Boolean).join(' · ')}</p>
                </div>
                <Tag color={COLOR[r.survey]}>{t(`mc.st.${r.survey}`)}</Tag>
                {r.survey === 'open' && <Button type="primary" onClick={() => nav(`/march/survey/${r.eventId}`)}>{t('mc.my.fill')}</Button>}
                {r.survey === 'answered' && <Button onClick={() => nav(`/march/survey/${r.eventId}`)}>{t('mc.my.view')}</Button>}
              </div>
            ))}
          </div>
        )}
    </div>
  )
}
