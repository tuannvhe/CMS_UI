import { useState } from 'react'
import { Alert, Input, Radio, Space } from 'antd'
import { EditOutlined } from '@ant-design/icons'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { march, MARCH_OTHER_PREFIX, type MarchEvent, type MarchMember, type MarchQuestion } from '../../api/march'
import { AppModal } from '../../components/AppModal'
import { useToast } from '../../hooks/useToast'
import { marchError, sectionsOf } from './marchShared'

const filled = (v: string | undefined) => !!v?.trim() && v.trim() !== MARCH_OTHER_PREFIX

/** HR sửa câu trả lời của một người đã gửi đánh giá (người đi không tự sửa được). */
export function MarchAnswersEdit({ event, member, onClose }: { event: MarchEvent; member: MarchMember; onClose: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const [ans, setAns] = useState<Record<string, string>>(member.answers)
  const [tried, setTried] = useState(false)
  const set = (id: string, v: string) => setAns((a) => ({ ...a, [id]: v }))
  const save = useMutation({
    mutationFn: () => march.editAnswers(event.id, member.personKey, Object.fromEntries(Object.entries(ans).filter(([, v]) => filled(v)))),
    onSuccess: () => { toast.success(t('mc.saved')); qc.invalidateQueries({ queryKey: ['march'] }); onClose() },
    onError: (e) => toast.error(marchError(t, e)),
  })
  const onOk = () => {
    if (event.survey.some((x) => x.required && !filled(ans[x.id]))) { setTried(true); toast.error(t('mc.err.required')) } else save.mutate()
  }
  const field = (x: MarchQuestion) => {
    const v = ans[x.id]
    if (x.type === 'text') return <Input.TextArea autoSize={{ minRows: 2, maxRows: 8 }} maxLength={2000} value={v ?? ''} aria-label={x.text} onChange={(e) => set(x.id, e.target.value)} />
    if (x.type === 'rating') return <Radio.Group value={v} aria-label={x.text} onChange={(e) => set(x.id, e.target.value)} options={['1', '2', '3', '4', '5'].map((n) => ({ value: n, label: n }))} />
    const other = !!v?.startsWith(MARCH_OTHER_PREFIX)
    return (
      <Space orientation="vertical" size={6} style={{ width: '100%' }}>
        <Radio.Group value={other ? MARCH_OTHER_PREFIX : v} aria-label={x.text} onChange={(e) => set(x.id, e.target.value)}
          options={[...(x.options ?? []).map((o) => ({ value: o, label: o })), ...(x.allowOther ? [{ value: MARCH_OTHER_PREFIX, label: t('mc.form.other') }] : [])]} />
        {other && <Input maxLength={500} placeholder={t('mc.form.otherPh')} aria-label={t('mc.form.otherPh')} value={v.slice(MARCH_OTHER_PREFIX.length)} onChange={(e) => set(x.id, MARCH_OTHER_PREFIX + e.target.value)} />}
      </Space>
    )
  }
  return (
    <AppModal open onClose={onClose} size="md" icon={<EditOutlined />} title={t('mc.m.editAnswers')} subtitle={`${member.fullName ?? member.personKey} (${member.personKey})`}
      okText={t('mc.save')} cancelText={t('mc.close')} okLoading={save.isPending} onOk={onOk}>
      <Alert type="info" showIcon title={t('mc.m.editNote')} style={{ marginBottom: 12 }} />
      {sectionsOf(event.survey).map((s, i) => (
        <div key={i}>
          {s.title && <div className="mc-sec">{s.title}</div>}
          {s.items.map((x) => {
            const miss = tried && x.required && !filled(ans[x.id])
            return <div key={x.id} className="mc-text"><div className={miss ? 'mc-bad' : undefined} style={{ marginBottom: 6 }}><b>{x.text}{x.required && ' *'}</b></div>{field(x)}</div>
          })}
        </div>
      ))}
    </AppModal>
  )
}
