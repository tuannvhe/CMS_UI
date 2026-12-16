import { useState } from 'react'
import { Alert, Avatar, Button, Input, Segmented, Space, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { MessageOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { answerCultureQuery, cultureQueryErrorCode, getCultureQueries, type CultureQueryItem, type CultureQueryStatus } from '../../api/cultureQuery'
import { AppModal } from '../../components/AppModal'
import { DataTable } from '../../components/DataTable'
import { PageBanner } from '../../components/PageBanner'
import { SearchBox } from '../../components/SearchBox'
import { StatTiles } from '../../components/StatTiles'
import { useToast } from '../../hooks/useToast'

const KNOWN = ['not_ready', 'unsupported_site', 'forbidden', 'invalid_answer', 'not_found']

/** Trả lời thắc mắc điểm văn hóa: danh sách, lọc trạng thái, tìm không dấu, mở hộp trả lời. */
export default function CultureAnswerPage() {
  const { t } = useTranslation()
  const msg = useToast()
  const qc = useQueryClient()
  const [status, setStatus] = useState<CultureQueryStatus>('open')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [target, setTarget] = useState<CultureQueryItem | null>(null)
  const [answer, setAnswer] = useState('')

  const q = useQuery({
    queryKey: ['culture-queries-admin', status, search, page, pageSize],
    queryFn: () => getCultureQueries(status, search, page, pageSize),
    retry: false, placeholderData: (prev) => prev,
  })
  const errCode = q.isError ? cultureQueryErrorCode(q.error) : ''
  const save = useMutation({
    mutationFn: () => answerCultureQuery(target!.id, answer.trim()),
    onSuccess: () => { msg.success(t('ca.saved')); setTarget(null); qc.invalidateQueries({ queryKey: ['culture-queries-admin'] }) },
    onError: (e) => { const c = cultureQueryErrorCode(e); msg.error(t(`cq.err.${KNOWN.includes(c) ? c : 'generic'}`)) },
  })
  const openAnswer = (r: CultureQueryItem) => { setTarget(r); setAnswer(r.answer ?? '') }

  const cols: ColumnsType<CultureQueryItem> = [
    { title: t('ca.date'), width: 140, render: (_: unknown, r) => dayjs(r.createdAt).format('DD/MM/YYYY HH:mm') },
    { title: t('sys.colEmp'), dataIndex: 'employeeId', width: 110 },
    { title: t('cu.name'), dataIndex: 'name', width: 170 },
    { title: t('cu.dep'), dataIndex: 'department', width: 150 },
    { title: t('cq.year'), dataIndex: 'year', width: 80 },
    { title: t('ca.question'), dataIndex: 'question', width: 340, ellipsis: { showTitle: true } },
    { title: t('ca.status'), width: 120, align: 'center', render: (_: unknown, r) => <Tag color={r.answered ? 'green' : 'orange'} variant="filled" style={{ margin: 0 }}>{t(r.answered ? 'cq.answered' : 'cq.open')}</Tag> },
    { title: '', width: 120, render: (_: unknown, r) => <Button size="small" type={r.answered ? 'default' : 'primary'} onClick={() => openAnswer(r)}>{t(r.answered ? 'ca.edit' : 'ca.reply')}</Button> },
  ]

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<MessageOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.cultureAnswer')} subtitle={t('nav.cultureAnswerDesc')} />
      {q.isError && <Alert type="error" showIcon title={t(`cq.err.${KNOWN.includes(errCode) ? errCode : 'generic'}`)} style={{ marginBottom: 16 }} />}
      {q.data && <StatTiles items={[{ label: t('ca.pending'), value: q.data.pending.toLocaleString(), color: q.data.pending ? '#D48806' : '#98A2B3' }]} />}
      <div className="list-table">
        <Space wrap style={{ marginBottom: 12 }}>
          <Segmented<CultureQueryStatus> value={status} onChange={(v) => { setStatus(v); setPage(1) }}
            options={[{ value: 'open', label: t('cq.open') }, { value: 'answered', label: t('cq.answered') }, { value: '', label: t('ca.all') }]} />
          <SearchBox allowClear style={{ width: 300 }} placeholder={t('ca.searchPh')} onSearch={(v) => { setSearch(v); setPage(1) }} />
        </Space>
        <DataTable<CultureQueryItem> rowKey="id" size="small" sticky={false} scroll={{ x: 1200 }} loading={q.isFetching} columns={cols} dataSource={q.data?.rows ?? []}
          locale={{ emptyText: t('cq.empty') }}
          pagination={{ current: page, pageSize, total: q.data?.total ?? 0, showSizeChanger: true, pageSizeOptions: [20, 50, 100], showTotal: (n: number) => n.toLocaleString(), onChange: (p: number, s: number) => { setPage(p); setPageSize(s) } }} />
      </div>
      <AppModal open={target !== null} onClose={() => setTarget(null)} title={t('ca.replyTitle')} subtitle={target ? `${target.employeeId} – ${target.name ?? ''}` : undefined} size="md"
        onOk={() => save.mutate()} okText={t('ca.save')} okLoading={save.isPending} okDisabled={answer.trim().length === 0}>
        <Typography.Paragraph type="secondary" style={{ whiteSpace: 'pre-wrap' }}>{target?.question}</Typography.Paragraph>
        <Input.TextArea value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={2000} showCount rows={5} placeholder={t('ca.answerPh')} />
      </AppModal>
    </div>
  )
}
