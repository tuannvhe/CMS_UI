import { useEffect } from 'react'
import { Button, Card, Form, Input, Space } from 'antd'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { recruit, SCORE_CRITERIA, unpackHrNote, packHrNote, type HrReview, type RecruitScores } from '../../api/recruit'
import { adminError } from '../../api/userAdmin'
import { useToast } from '../../hooks/useToast'
import { ScorePicker, ScoreTag } from './RecruitCommon'

type Values = { scores?: Partial<RecruitScores>; strengths?: string; weaknesses?: string; comment?: string }

/** Một dòng ý kiến của nhân sự (điểm mạnh / điểm yếu / nhận xét). */
export function HrNoteLines({ note }: { note?: string | null }) {
  const n = unpackHrNote(note)
  return <>{n.strengths && <div>+ {n.strengths}</div>}{n.weaknesses && <div>− {n.weaknesses}</div>}{n.comment && <div>{n.comment}</div>}</>
}

/**
 * Phiếu đánh giá của nhân sự (HR / người được cấp quyền quản lý tuyển dụng) cho một lượt phỏng vấn: 4 điểm + điểm mạnh / điểm yếu / nhận xét,
 * giống phiếu hội đồng. Không cần vào hội đồng; điểm được tính chung vào điểm trung bình của lượt.
 */
export function HrReviewCard({ interviewId, reviews, me, bare }: { interviewId: number; reviews?: HrReview[]; me?: string; bare?: boolean }) {
  const { t } = useTranslation()
  const msg = useToast()
  const qc = useQueryClient()
  const mineRev = reviews?.find((r) => r.userId === me)
  const [form] = Form.useForm<Values>()
  useEffect(() => { form.setFieldsValue({ scores: mineRev?.scores ?? undefined, ...unpackHrNote(mineRev?.note) }) }, [form, mineRev])
  const save = useMutation({
    mutationFn: (v: Values) => {
      const sc = v.scores && SCORE_CRITERIA.every((k) => v.scores![k]) ? (v.scores as RecruitScores) : null
      if (v.scores && Object.values(v.scores).some(Boolean) && !sc) return Promise.reject(new Error('scores'))
      return recruit.hrReview(interviewId, sc, packHrNote(v))
    },
    onSuccess: () => { msg.success(t('usr.saved')); qc.invalidateQueries({ queryKey: ['recruit'] }) },
    onError: (e) => { const { detail, code } = adminError(e); msg.error(t(`rec.err.${detail || code || (e as Error).message}`, { defaultValue: t('usr.err.generic') })) },
  })
  // Ở Quản lý CV (bare) các phiếu HR đã hiện ngay trên form, không liệt kê lại
  const others = bare ? [] : (reviews ?? []).filter((r) => r.userId !== me)
  const body = (
    <>
      <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)}>
        {SCORE_CRITERIA.map((k) => <Form.Item key={k} name={['scores', k]} label={t(`rec.sc.${k}`)} style={{ marginBottom: 8 }}><ScorePicker /></Form.Item>)}
        <Form.Item name="strengths" label={t('rec.strengths')} rules={[{ max: 300 }]} style={{ marginBottom: 8 }}><Input.TextArea rows={2} maxLength={300} /></Form.Item>
        <Form.Item name="weaknesses" label={t('rec.weaknesses')} rules={[{ max: 300 }]} style={{ marginBottom: 8 }}><Input.TextArea rows={2} maxLength={300} /></Form.Item>
        <Form.Item name="comment" label={t('rec.bgkComment')} rules={[{ max: 300 }]}><Input.TextArea rows={2} maxLength={300} showCount /></Form.Item>
        <Button type="primary" htmlType="submit" loading={save.isPending}>{t('rec.hrReviewSave')}</Button>
      </Form>
      {others.length > 0 && (
        <Space direction="vertical" style={{ width: '100%', marginTop: 14 }}>
          {others.map((r) => <div key={r.userId}><b>{r.name ?? r.userId}</b> {r.scores && <ScoreTag scores={r.scores} />}<HrNoteLines note={r.note} /></div>)}
        </Space>
      )}
    </>
  )
  return bare ? <div style={{ padding: '0 14px 10px' }}>{body}</div> : <Card title={t('rec.hrReview')} style={{ marginBottom: 16 }}>{body}</Card>
}
