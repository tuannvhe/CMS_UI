import { useState } from 'react'
import { Button, Card, Tag } from 'antd'
import { BulbOutlined, RightOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { requestSuggestions, type RequestSuggestion } from '../api/requests'
import { useAuth } from '../auth/AuthContext'

const PATH: Record<RequestSuggestion['kind'], string> = { finger: '/finger-forms', overtime: '/overtime', leave: '/leave' }
const SHOW = 4

/**
 * "Gợi ý đơn" cho nhân viên từ Staff trở lên (OP không có): hệ thống thấy thiếu giờ vào / ra, vắng không đơn nghỉ, hoặc làm thêm giờ chưa có đơn tăng ca
 * thì soạn sẵn đơn (ngày, loại, giờ gợi ý từ lượt quét). Bấm "Mở đơn" để mở màn đăng ký đã điền sẵn, chỉnh rồi tự gửi. Không tự gửi gì.
 * Ngày thuộc kỳ đã khoá đăng ký không được gợi ý. Không có gợi ý (hoặc lỗi) thì không hiện gì.
 */
export function RequestSuggestCard() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [all, setAll] = useState(false)
  const q = useQuery({ queryKey: ['req', 'suggestions'], queryFn: requestSuggestions, enabled: !!user?.employeeId, staleTime: 5 * 60 * 1000, retry: false })
  const items = q.data?.eligible ? q.data.items : []
  if (items.length === 0) return null

  const day = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return `${new Date(y, m - 1, d).toLocaleDateString(i18n.language, { weekday: 'short' })} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
  }
  const open = (s: RequestSuggestion) => {
    const p = new URLSearchParams({ suggest: '1', date: s.date.slice(0, 10), employee: user?.employeeId ?? '' })
    if (s.from) p.set('timeA', s.from)
    if (s.to) p.set('timeB', s.to)
    if (s.shift) p.set('shiftHint', s.shift)
    navigate(`${PATH[s.kind]}?${p.toString()}`)
  }
  const shown = all ? items : items.slice(0, SHOW)
  return (
    <Card size="small" className="rsg-card" title={<span><BulbOutlined style={{ color: '#d97706', marginRight: 8 }} />{t('rsg.title', { n: items.length })}</span>}>
      <div className="rsg-hint">{t('rsg.hint')}</div>
      {shown.map((s) => (
        <div key={`${s.kind}-${s.date}`} className="rsg-row">
          <Tag color={s.kind === 'leave' ? 'blue' : s.kind === 'overtime' ? 'purple' : 'gold'}>{t(`rsg.kind.${s.kind}`)}</Tag>
          <b>{day(s.date)}</b>
          <span className="rsg-why">{t(`rsg.reason.${s.reason}`, { from: s.from ?? '', to: s.to ?? '' })}</span>
          <Button size="small" type="primary" ghost icon={<RightOutlined />} onClick={() => open(s)}>{t('rsg.open')}</Button>
        </div>
      ))}
      {items.length > SHOW && <Button type="link" size="small" onClick={() => setAll(!all)}>{all ? t('rsg.less') : t('rsg.more', { n: items.length - SHOW })}</Button>}
    </Card>
  )
}
