import dayjs from 'dayjs'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { foodVote } from '../../api/foodVote'
import '../yearReview/yearReview.css'

/** Băng rôn trang chủ: kỳ bình chọn món ăn của nhà máy mình đang mở và mình chưa vote. Đã vote, hết hạn, lỗi hay trang bị tắt thì không hiện. */
export function FoodVoteBanner() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const q = useQuery({ queryKey: ['food-vote', 'banner'], queryFn: foodVote.banner, retry: false, staleTime: 5 * 60_000 })
  const d = q.data
  if (!d || !d.open || d.voted || !d.closeAt || !d.month) return null
  return (
    <button type="button" className="yr-banner mr-banner fresh" onClick={() => navigate('/meals/vote')}>
      <span className="yr-banner-ic" aria-hidden>🍱</span>
      <span className="yr-banner-tx">
        <em className="mr-new">{t('fv.bannerNew')}</em>
        {t('fv.banner', { m: `${d.month.slice(4)}/${d.month.slice(0, 4)}`, d: dayjs(d.closeAt).format('DD/MM') })}
      </span>
      <span className="yr-banner-go">{t('fv.bannerGo')}</span>
    </button>
  )
}
