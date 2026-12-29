import { useMemo, useState } from 'react'
import { Alert, Button, Empty, Progress, Skeleton, Space, Tabs } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { BarChartOutlined, DownloadOutlined, EditOutlined } from '@ant-design/icons'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { march, MARCH_OTHER, type MarchEvent, type MarchMember, type MarchQuestionResult } from '../../api/march'
import { AppModal } from '../../components/AppModal'
import { DataTable } from '../../components/DataTable'
import { StatTiles } from '../../components/StatTiles'
import { useToast } from '../../hooks/useToast'
import { MarchAnswersEdit } from './MarchAnswersEdit'
import { answerText, marchError } from './marchShared'

/** Kết quả đánh giá của một đợt: tổng hợp theo câu hỏi và xem câu trả lời của từng người. */
export function MarchResultsModal({ event, onClose }: { event: MarchEvent; onClose: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const q = useQuery({ queryKey: ['march', 'results', event.id], queryFn: () => march.results(event.id), retry: false })
  const people = useQuery({ queryKey: ['march', 'members', event.id], queryFn: () => march.members(event.id), retry: false })
  const excel = useMutation({ mutationFn: () => march.exportEvent(event.id), onError: (e) => toast.error(marchError(t, e)) })
  const rated = (q.data?.questions ?? []).filter((x) => x.average != null)
  const votes = rated.reduce((n, x) => n + x.answers, 0)
  const avg = votes ? rated.reduce((s, x) => s + x.average! * x.answers, 0) / votes : null
  return (
    <AppModal open onClose={onClose} size="xl" icon={<BarChartOutlined />} title={t('mc.m.reviews')} subtitle={event.title}>
      {q.isError ? <Alert type="error" showIcon title={marchError(t, q.error)} /> : !q.data ? <Skeleton active /> : (
        <Space orientation="vertical" size={12} style={{ width: '100%' }}>
          <StatTiles items={[
            { label: t('mc.m.answered'), value: `${q.data.responses}/${q.data.expected}`, color: '#16a34a' },
            { label: t('mc.m.notAnswered'), value: Math.max(0, q.data.expected - q.data.responses), color: '#dc2626' },
            { label: t('mc.m.average'), value: avg?.toFixed(2) ?? '—', unit: '/5', color: '#2563eb' },
          ]} />
          <div style={{ textAlign: 'right' }}><Button icon={<DownloadOutlined />} loading={excel.isPending} onClick={() => excel.mutate()}>{t('mc.m.export')}</Button></div>
          {q.data.responses === 0 ? <Empty description={t('mc.m.noAnswers')} /> : (
            <Tabs items={[
              { key: 'q', label: t('mc.m.byQuestion'), children: q.data.questions.map((r, i, a) => <div key={r.question.id}>{r.question.section && r.question.section !== a[i - 1]?.question.section && <div className="mc-sec">{r.question.section}</div>}<QuestionResult n={i + 1} r={r} /></div>) },
              { key: 'p', label: t('mc.m.byPerson'), children: <ByPerson event={event} rows={(people.data ?? []).filter((m) => m.answeredAt)} loading={people.isLoading} /> },
            ]} />
          )}
        </Space>
      )}
    </AppModal>
  )
}

function QuestionResult({ n, r }: { n: number; r: MarchQuestionResult }) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const bar = (key: string, label: string) => (
    <div key={key} className="mc-bar"><span>{label}</span><Progress percent={r.answers ? Math.round((100 * (r.counts[key] ?? 0)) / r.answers) : 0} size="small" showInfo={false} aria-label={label} /><b>{r.counts[key] ?? 0}</b></div>
  )
  const { question: x } = r
  return (
    <div className="mc-q">
      <b>{n}. {x.text}</b> <span className="cell-muted">({t('mc.m.nAnswers', { n: r.answers })})</span>
      {x.type === 'rating' && <><div>{t('mc.m.average')}: <span className="mc-avg">{r.average?.toFixed(2) ?? '—'}</span>/5</div>{[5, 4, 3, 2, 1].map((v) => bar(String(v), String(v)))}</>}
      {x.type === 'choice' && <>{(x.options ?? []).map((o) => bar(o, o))}{x.allowOther && bar(MARCH_OTHER, t('mc.form.other'))}</>}
      {(all ? r.texts : r.texts.slice(0, 5)).map((a) => <div key={a.personKey} className="mc-text">{a.text}<div className="cell-muted">{a.name ?? a.personKey}{a.department ? ` · ${a.department}` : ''}</div></div>)}
      {r.texts.length > 5 && !all && <Button type="link" style={{ paddingInline: 0 }} onClick={() => setAll(true)}>{t('mc.m.all')} ({r.texts.length})</Button>}
    </div>
  )
}

function ByPerson({ event, rows, loading }: { event: MarchEvent; rows: MarchMember[]; loading: boolean }) {
  const { t } = useTranslation()
  const [edit, setEdit] = useState<MarchMember | null>(null)
  const ratingIds = useMemo(() => event.survey.filter((x) => x.type === 'rating').map((x) => x.id), [event.survey])
  const avg = (m: MarchMember) => { const v = ratingIds.map((k) => Number(m.answers[k])).filter((n) => n > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }
  const columns: ColumnsType<MarchMember> = [
    { title: t('mc.code'), dataIndex: 'personKey', width: 120 },
    { title: t('mc.name'), dataIndex: 'fullName', render: (v: string | null, r) => v ?? r.personKey },
    { title: t('mc.dept'), dataIndex: 'department', width: 200 },
    { title: t('mc.m.average'), key: 'avg', width: 160, sorter: (a, b) => avg(a) - avg(b), render: (_: unknown, r) => <b>{avg(r) ? avg(r).toFixed(2) : '—'}</b> },
    { title: t('mc.m.at'), dataIndex: 'answeredAt', width: 160, render: (v: string) => dayjs(v).format('HH:mm DD/MM/YYYY') },
    { title: '', key: 'act', width: 90, render: (_: unknown, r) => <Button size="small" icon={<EditOutlined />} title={t('mc.m.editAnswers')} onClick={(e) => { e.stopPropagation(); setEdit(r) }}>{t('mc.m.btnEdit')}</Button> },
  ]
  return (
    <>
    {edit && <MarchAnswersEdit event={event} member={edit} onClose={() => setEdit(null)} />}
    <DataTable<MarchMember> rowKey="personKey" size="small" loading={loading} columns={columns} dataSource={rows} pagination={{ pageSize: 20, showSizeChanger: false }} mobileCards={false}
      expandable={{ expandRowByClick: true, expandedRowRender: (m) => <div>{event.survey.map((x, i) => <div key={x.id} className="mc-text"><span className="cell-muted">{i + 1}. {x.text}</span><div><b>{answerText(t, m.answers[x.id]) || '—'}{x.type === 'rating' && m.answers[x.id] ? '/5' : ''}</b></div></div>)}</div> }} />
    </>
  )
}
