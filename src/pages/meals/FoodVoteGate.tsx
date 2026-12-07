import { Modal } from 'antd'
import { ArrowRightOutlined, ClockCircleOutlined, CoffeeOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext'
import { foodVote } from '../../api/foodVote'
import './fvGate.css'

/** Đang phải bình chọn món ăn (kỳ nhà máy mình mở, chưa vote)? AppShell dùng để khoá toàn bộ các màn khác. Không lấy được dữ liệu thì không khoá. */
export function useFoodVoteLock(enabled: boolean) {
  const q = useQuery({ queryKey: ['food-vote', 'banner'], queryFn: foodVote.banner, retry: false, staleTime: 60_000, enabled })
  const d = q.data
  return enabled && !!d && d.open && !d.voted && !!d.closeAt && !!d.month
}

/**
 * Nhắc BẮT BUỘC khi vào CMS (2026-12-02, user yêu cầu): kỳ bình chọn món ăn của nhà máy mình đang mở mà mình chưa vote thì chặn mọi thao tác khác
 * bằng hộp thoại không có nút đóng / "Để sau" / phím Esc / bấm nền. Chỉ có nút "Bình chọn ngay"; vote xong (hoặc hết hạn) hộp tự biến mất.
 * AppShell không vẽ hộp này ở trang /meals/vote để người dùng làm được phiếu.
 */
export function FoodVoteGate() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const q = useQuery({ queryKey: ['food-vote', 'banner'], queryFn: foodVote.banner, retry: false, staleTime: 60_000, enabled: !!user })
  const d = q.data
  if (!d || !d.open || d.voted || !d.closeAt || !d.month) return null
  return (
    <Modal open centered footer={null} closable={false} maskClosable={false} keyboard={false} width={460} className="fvg" classNames={{ mask: 'fvg-mask' }} zIndex={2000}>
      <div className="fvg-hero">
        <div className="fvg-ic" aria-hidden><CoffeeOutlined /></div>
        <div className="fvg-kicker">{t('fv.gate.kicker')}</div>
        <h2 className="fvg-title">{t('fv.gate.title', { m: `${d.month.slice(4)}/${d.month.slice(0, 4)}` })}</h2>
        <span className="fvg-due"><ClockCircleOutlined /> {t('fv.gate.due', { d: dayjs(d.closeAt).format('DD/MM') })}</span>
      </div>
      <div className="fvg-body">
        <p>{t('fv.gate.body')}</p>
        <ol className="fvg-steps">
          <li><b>1</b>{t('fv.gate.s1')}</li>
          <li><b>2</b>{t('fv.gate.s2')}</li>
          <li><b>3</b>{t('fv.gate.s3')}</li>
        </ol>
        <button type="button" className="fvg-go" autoFocus onClick={() => navigate('/meals/vote')}>{t('fv.gate.go')} <ArrowRightOutlined /></button>
        <div className="fvg-note">{t('fv.gate.secret')}</div>
      </div>
    </Modal>
  )
}
