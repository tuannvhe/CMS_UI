import { useState } from 'react'
import { Alert, Avatar, Button, Card, Empty, Input, Tag, Typography } from 'antd'
import { QuestionCircleOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { cultureQueryErrorCode, getMyCultureQueries, submitCultureQuery } from '../../api/cultureQuery'
import { PageBanner } from '../../components/PageBanner'
import { useToast } from '../../hooks/useToast'

const KNOWN = ['not_ready', 'unsupported_site', 'forbidden', 'invalid_question', 'too_many_open']

/** Thắc mắc điểm văn hóa: nhân viên (mọi nhóm kể cả OP) gửi câu hỏi về điểm của chính mình và xem câu trả lời. */
export default function CultureQueryPage() {
  const { t } = useTranslation()
  const msg = useToast()
  const qc = useQueryClient()
  const [text, setText] = useState('')
  const q = useQuery({ queryKey: ['culture-queries-my'], queryFn: getMyCultureQueries, retry: false })
  const send = useMutation({
    mutationFn: () => submitCultureQuery(text.trim()),
    onSuccess: () => { setText(''); msg.success(t('cq.sent')); qc.invalidateQueries({ queryKey: ['culture-queries-my'] }) },
    onError: (e) => { const c = cultureQueryErrorCode(e); msg.error(t(`cq.err.${KNOWN.includes(c) ? c : 'generic'}`)) },
  })
  const loadCode = q.isError ? cultureQueryErrorCode(q.error) : ''

  return (
    <div className="page">
      <PageBanner avatar={<Avatar size={56} icon={<QuestionCircleOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.cultureQuery')} subtitle={t('nav.cultureQueryDesc')} />
      {q.isError && <Alert type="error" showIcon title={t(`cq.err.${KNOWN.includes(loadCode) ? loadCode : 'generic'}`)} style={{ marginBottom: 16 }} />}
      <Card style={{ marginBottom: 16 }}>
        <Typography.Text strong>{t('cq.newTitle')}</Typography.Text>
        <Input.TextArea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} showCount rows={4} placeholder={t('cq.ph')} style={{ marginTop: 8 }} />
        <Button type="primary" style={{ marginTop: 12 }} loading={send.isPending} disabled={text.trim().length < 5} onClick={() => send.mutate()}>{t('cq.send')}</Button>
      </Card>
      <Typography.Title level={5}>{t('cq.mine')}</Typography.Title>
      {q.data && q.data.length === 0 && <Card><Empty description={t('cq.empty')} /></Card>}
      {(q.data ?? []).map((x) => (
        <Card key={x.id} size="small" style={{ marginBottom: 12 }} loading={q.isLoading}
          title={<span>{dayjs(x.createdAt).format('DD/MM/YYYY HH:mm')} · {x.year}</span>}
          extra={<Tag color={x.answered ? 'green' : 'orange'} variant="filled">{t(x.answered ? 'cq.answered' : 'cq.open')}</Tag>}>
          <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: x.answered ? 12 : 0 }}>{x.question}</Typography.Paragraph>
          {x.answered && (
            <Alert type="success" showIcon title={<span style={{ whiteSpace: 'pre-wrap' }}>{x.answer}</span>}
              description={x.answeredAt ? `${t('cq.answeredAt')} ${dayjs(x.answeredAt).format('DD/MM/YYYY HH:mm')}` : undefined} />
          )}
        </Card>
      ))}
    </div>
  )
}
