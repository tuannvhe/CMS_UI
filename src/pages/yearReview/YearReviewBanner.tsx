import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { yearReview } from '../../api/yearReview'
import './yearReview.css'

/** Băng rôn ở trang chủ: trong năm thì là "Năm X của bạn tới hôm nay" (cộng dồn qua từng ngày), sau khi năm hết là "đã sẵn sàng". Hiện khi "Năm của tôi" đang mở (hoặc quản trị đang xem trước). Lỗi hay máy chủ chưa có API thì không hiện gì. */
export function YearReviewBanner() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const st = useQuery({ queryKey: ['year-review', 'status'], queryFn: yearReview.status, retry: false, staleTime: 10 * 60_000, refetchInterval: 60 * 60_000 })
  if (!st.data || (!st.data.open && !st.data.preview)) return null
  // Quản trị: băng rôn "Xem trước" chỉ hiện từ 15/12 của năm tổng kết (giữa năm không chiếm chỗ trang chủ; vẫn vào /year-review trực tiếp được).
  const now = new Date()
  if (!st.data.open && !(now.getFullYear() === st.data.year && now.getMonth() === 11 && now.getDate() >= 15)) return null
  const year = st.data.year
  return (
    <button type="button" className="yr-banner" onClick={() => navigate('/year-review')}>
      <span className="yr-banner-ic" aria-hidden>{st.data.live ? '📈' : '🎉'}</span>
      <span className="yr-banner-tx">{!st.data.open ? t('yr.bannerPreview', { year }) : st.data.live ? t('yr.bannerLive', { year, d: dayjs().format('DD/MM') }) : t('yr.banner', { year })}</span>
      <span className="yr-banner-go">{t('yr.open')}</span>
    </button>
  )
}
