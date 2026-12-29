import { useState } from 'react'
import { Alert, Button, Checkbox, Input, Select } from 'antd'
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, FormOutlined, PlusOutlined } from '@ant-design/icons'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { march, type MarchEvent, type MarchQuestion } from '../../api/march'
import { AppModal } from '../../components/AppModal'
import { useToast } from '../../hooks/useToast'
import { marchError } from './marchShared'

/** Soạn câu hỏi của form đánh giá. Khi đã có người gửi thì chỉ sửa được câu chữ, phần và bắt buộc hay không. */
export function MarchFormModal({ event, onClose }: { event: MarchEvent; onClose: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const [qs, setQs] = useState<MarchQuestion[]>(event.survey)
  const [intro, setIntro] = useState(event.surveyIntro ?? '')
  const locked = event.responses > 0
  const upd = (i: number, p: Partial<MarchQuestion>) => setQs(qs.map((q, k) => (k === i ? { ...q, ...p } : q)))
  const move = (i: number, d: number) => { const a = [...qs]; [a[i], a[i + d]] = [a[i + d], a[i]]; setQs(a) }
  const save = useMutation({
    mutationFn: () => march.saveSurvey(event.id, intro, qs.map((q) => ({ ...q, options: q.type === 'choice' ? (q.options ?? []).map((o) => o.trim()).filter(Boolean) : null, allowOther: q.type === 'choice' && q.allowOther }))),
    onSuccess: () => { toast.success(t('mc.saved')); qc.invalidateQueries({ queryKey: ['march'] }); onClose() },
    onError: (e) => toast.error(marchError(t, e)),
  })
  return (
    <AppModal open onClose={onClose} size="xl" icon={<FormOutlined />} title={t('mc.m.formEdit')} subtitle={event.title} okText={t('mc.save')} cancelText={t('mc.close')} okLoading={save.isPending} okDisabled={!qs.length} onOk={() => save.mutate()}
      extra={<Button icon={<PlusOutlined />} disabled={locked || qs.length >= 60} onClick={() => setQs([...qs, { id: '', section: qs[qs.length - 1]?.section ?? '', type: 'rating', text: '', required: true, options: null, allowOther: false }])}>{t('mc.m.addQ')}</Button>}>
      <Alert type={locked ? 'warning' : 'info'} showIcon title={locked ? t('mc.m.formLocked') : t('mc.m.formHint')} style={{ marginBottom: 12 }} />
      <b>{t('mc.m.intro')}</b>
      <Input.TextArea value={intro} onChange={(e) => setIntro(e.target.value)} autoSize={{ minRows: 3, maxRows: 8 }} maxLength={2000} aria-label={t('mc.m.intro')} style={{ margin: '8px 0 12px' }} />
      {qs.map((q, i) => (
        <div key={i} className="mc-q">
          <div className="mc-q-row">
            <b>{i + 1}.</b>
            <Input value={q.text} maxLength={500} placeholder={t('mc.m.qText')} aria-label={t('mc.m.qText')} onChange={(e) => upd(i, { text: e.target.value })} />
            <Select style={{ width: 180 }} value={q.type} disabled={locked} onChange={(v) => upd(i, { type: v })} options={(['rating', 'choice', 'text'] as const).map((v) => ({ value: v, label: t(`mc.m.type.${v}`) }))} />
            <Checkbox checked={q.required} onChange={(e) => upd(i, { required: e.target.checked })}>{t('mc.m.req')}</Checkbox>
          </div>
          <div className="mc-q-row" style={{ marginTop: 8 }}>
            <Input value={q.section ?? ''} maxLength={150} size="small" placeholder={t('mc.m.section')} aria-label={t('mc.m.section')} onChange={(e) => upd(i, { section: e.target.value })} />
            <Button size="small" icon={<ArrowUpOutlined />} aria-label={t('mc.m.up')} disabled={locked || i === 0} onClick={() => move(i, -1)} />
            <Button size="small" icon={<ArrowDownOutlined />} aria-label={t('mc.m.down')} disabled={locked || i === qs.length - 1} onClick={() => move(i, 1)} />
            <Button size="small" danger icon={<DeleteOutlined />} aria-label={t('mc.m.del')} disabled={locked} onClick={() => setQs(qs.filter((_, k) => k !== i))} />
          </div>
          {q.type === 'choice' && (
            <div style={{ marginTop: 8 }}>
              <Input.TextArea disabled={locked} autoSize={{ minRows: 2 }} placeholder={t('mc.m.optionsPh')} aria-label={t('mc.m.optionsPh')} value={(q.options ?? []).join('\n')} onChange={(e) => upd(i, { options: e.target.value.split('\n') })} />
              <Checkbox style={{ marginTop: 6 }} disabled={locked} checked={q.allowOther} onChange={(e) => upd(i, { allowOther: e.target.checked })}>{t('mc.m.allowOther')}</Checkbox>
            </div>
          )}
        </div>
      ))}
    </AppModal>
  )
}
