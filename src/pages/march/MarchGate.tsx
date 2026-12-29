import { Modal } from 'antd'
import { ArrowRightOutlined, ClockCircleOutlined, TrophyOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { march, type MarchPending } from '../../api/march'
import '../meals/foodVote.css'
import '../meals/fvGate.css'

/** Form đánh giá hành quân mình đang nợ (đã đi, đã về, chưa gửi). AppShell dùng để khoá các màn khác. Không lấy được dữ liệu thì không khoá. */
export function useMarchLock(enabled: boolean): MarchPending | null {
  const q = useQuery({ queryKey: ['march', 'pending'], queryFn: march.pending, retry: false, staleTime: 60_000, enabled })
  return enabled && q.data?.pending && q.data.eventId ? q.data : null
}

/** Hộp nhắc BẮT BUỘC sau ngày hành quân, cùng kiểu với bình chọn món ăn: không có nút đóng, gửi đánh giá xong thì tự biến mất. */
export function MarchGate({ due }: { due: MarchPending }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <Modal open centered footer={null} closable={false} maskClosable={false} keyboard={false} width={460} className="fvg" classNames={{ mask: 'fvg-mask' }} zIndex={2000}>
      <div className="fvg-hero">
        <div className="fvg-ic" aria-hidden><TrophyOutlined /></div>
        <div className="fvg-kicker">{t('mc.gate.kicker')}</div>
        <h2 className="fvg-title">{t('mc.gate.title')}</h2>
        <span className="fvg-due"><ClockCircleOutlined /> {due.closeDate ? t('mc.form.due', { d: dayjs(due.closeDate).format('DD/MM/YYYY') }) : t('mc.gate.back', { d: dayjs(due.endDate).format('DD/MM/YYYY') })}</span>
      </div>
      <div className="fvg-body">
        <p>{t('mc.gate.body', { title: due.title, interpolation: { escapeValue: false } })}</p>
        <ol className="fvg-steps">
          <li><b>1</b>{t('mc.gate.s1')}</li>
          <li><b>2</b>{t('mc.gate.s2')}</li>
          <li><b>3</b>{t('mc.gate.s3')}</li>
        </ol>
        <button type="button" className="fvg-go" autoFocus onClick={() => navigate(`/march/survey/${due.eventId}`)}>{t('mc.gate.go')} <ArrowRightOutlined /></button>
        <div className="fvg-note">{t('mc.gate.note')}</div>
      </div>
    </Modal>
  )
}
