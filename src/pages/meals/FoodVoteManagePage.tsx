import { useEffect, useState } from 'react'
import { Alert, Avatar, Button, Card, Empty, Form, Input, InputNumber, List, Modal, Popconfirm, Progress, Segmented, Select, Space, Switch, Tabs, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { CoffeeOutlined, FileExcelOutlined, PlusOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import dayjs from 'dayjs'
import { FOOD_CATEGORIES, FOOD_SITES, FOOD_TASTES, foodVote, type FoodCategory, type FoodDeptStat, type FoodDish, type FoodPoll, type FoodSettings, type FoodSite, type FoodVoter } from '../../api/foodVote'
import { DataTable } from '../../components/DataTable'
import { PageBanner } from '../../components/PageBanner'
import { SearchBox } from '../../components/SearchBox'
import { SqlNotReady } from '../../components/SqlNotReady'
import { StatTiles } from '../../components/StatTiles'
import { useToast } from '../../hooks/useToast'
import { FoodVoteShare } from './FoodVoteShare'
import { foldText } from '../../utils/search'

const Q_SCALE: Record<number, 'sat' | 'qual' | 'div'> = { 1: 'sat', 2: 'sat', 3: 'qual', 4: 'sat', 5: 'div', 6: 'qual', 7: 'qual' }
const monthText = (m: string) => `${m.slice(4)}/${m.slice(0, 4)}`

/** Quản lý bình chọn món ăn: kỳ bình chọn + công tắc tự động, danh sách món từng nhà máy, thống kê kết quả (ẩn danh). */
export default function FoodVoteManagePage() {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const [pollId, setPollId] = useState<number>()
  const [tab, setTab] = useState('polls')
  const polls = useQuery({ queryKey: ['food-vote', 'polls'], queryFn: foodVote.polls, retry: false })
  const errText = (e: unknown) => {
    const d = axios.isAxiosError(e) ? e.response?.data : undefined
    return t(`fv.err.${d?.detail ?? d?.title}`, { defaultValue: t('fv.err.generic') })
  }
  const refresh = () => qc.invalidateQueries({ queryKey: ['food-vote'] })
  const notReady = polls.isError && axios.isAxiosError(polls.error) && polls.error.response?.status === 503

  const banner = <PageBanner avatar={<Avatar size={56} icon={<CoffeeOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />} title={t('nav.foodVoteManage')} subtitle={t('nav.foodVoteManageDesc')} extra={<Space wrap><FoodVoteShare site="HY" /><FoodVoteShare site="BN" /></Space>} />
  if (notReady) return <div className="page wide">{banner}<SqlNotReady title={t('fv.notReady')} onRetry={() => polls.refetch()} loading={polls.isFetching} /></div>

  return (
    <div className="page wide">
      {banner}
      <div className="cell-muted" style={{ marginBottom: 12 }}>{t('fv.m.shareHint')}</div>
      <Tabs activeKey={tab} onChange={setTab} items={[
        { key: 'polls', label: t('fv.m.tabPolls'), children: <PollsTab polls={polls.data ?? []} loading={polls.isLoading} errText={errText} refresh={refresh} toast={toast} onStats={(id) => { setPollId(id); setTab('stats') }} /> },
        { key: 'dishes', label: t('fv.m.tabDishes'), children: <DishesTab errText={errText} toast={toast} /> },
        { key: 'stats', label: t('fv.m.tabStats'), children: <StatsTab polls={polls.data ?? []} pollId={pollId} setPollId={setPollId} /> },
      ]} />
    </div>
  )
}

type Toast = ReturnType<typeof useToast>

function PollsTab({ polls, loading, errText, refresh, toast, onStats }: { polls: FoodPoll[]; loading: boolean; errText: (e: unknown) => string; refresh: () => void; toast: Toast; onStats: (id: number) => void }) {
  const { t } = useTranslation()
  const [extra, setExtra] = useState(0)
  const current = dayjs().format('YYYYMM')
  const open = useMutation({ mutationFn: (site: FoodSite) => foodVote.openPoll(site, extra), onSuccess: () => { toast.success(t('fv.m.opened')); refresh() }, onError: (e) => toast.error(errText(e)) })
  const close = useMutation({ mutationFn: (id: number) => foodVote.closePoll(id), onSuccess: () => { toast.success(t('fv.m.closedOk')); refresh() }, onError: (e) => toast.error(errText(e)) })
  const columns: ColumnsType<FoodPoll> = [
    { title: t('fv.m.month'), dataIndex: 'month', width: 100, render: monthText },
    { title: t('fv.m.site'), dataIndex: 'site', width: 120, render: (s: FoodSite) => t(`fv.site.${s}`) },
    { title: t('fv.m.openAt'), dataIndex: 'openAt', width: 130, render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: t('fv.m.closeAt'), dataIndex: 'closeAt', width: 130, render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: t('fv.m.status'), dataIndex: 'status', width: 130, render: (v: string, r) => <Tag color={v === 'open' && dayjs().isBefore(dayjs(r.closeAt)) ? 'green' : 'default'}>{v === 'open' && dayjs().isBefore(dayjs(r.closeAt)) ? t('fv.m.stOpen') : t('fv.m.stClosed')}</Tag> },
    { title: '', render: (_: unknown, r) => <Button size="small" onClick={() => onStats(r.id)}>{t('fv.m.seeStats')}</Button> },
  ]
  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Settings errText={errText} toast={toast} />
      <Card title={t('fv.m.thisMonth')} extra={<Space>{t('fv.m.extra')}<InputNumber min={0} max={14} value={extra} onChange={(v) => setExtra(v ?? 0)} /></Space>}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
          {FOOD_SITES.map((s) => {
            const p = polls.find((x) => x.site === s && x.month === current)
            const live = !!p && p.status === 'open' && dayjs().isBefore(dayjs(p.closeAt))
            return (
              <Card key={s} size="small" type="inner" title={t(`fv.site.${s}`)} extra={<Tag color={live ? 'green' : 'default'}>{p ? (live ? t('fv.m.stOpen') : t('fv.m.stClosed')) : t('fv.m.noPoll')}</Tag>}>
                {p && <div className="cell-muted" style={{ marginBottom: 8 }}>{t('fv.m.closeAt')}: {dayjs(p.closeAt).format('DD/MM/YYYY')} · {p.notifiedAt ? t('fv.m.notified', { t: dayjs(p.notifiedAt).format('HH:mm DD/MM') }) : t('fv.m.notNotified')}</div>}
                <Space>
                  <Button type="primary" size="small" loading={open.isPending && open.variables === s} onClick={() => open.mutate(s)}>{p ? t('fv.m.reopen') : t('fv.m.openNow')}</Button>
                  {p && live && <Popconfirm title={t('fv.m.closeAsk')} onConfirm={() => close.mutate(p.id)}><Button size="small" danger>{t('fv.m.close')}</Button></Popconfirm>}
                </Space>
              </Card>
            )
          })}
        </div>
      </Card>
      <DataTable<FoodPoll> rowKey="id" loading={loading} columns={columns} dataSource={polls} pagination={{ pageSize: 12, showSizeChanger: false }} toolbar={<b>{t('fv.m.history')}</b>} />
    </Space>
  )
}

function Settings({ errText, toast }: { errText: (e: unknown) => string; toast: Toast }) {
  const { t } = useTranslation()
  const [form] = Form.useForm<FoodSettings>()
  const q = useQuery({ queryKey: ['food-vote', 'settings'], queryFn: foodVote.settings, retry: false })
  useEffect(() => { if (q.data) form.setFieldsValue(q.data) }, [q.data, form])
  const save = useMutation({ mutationFn: foodVote.saveSettings, onSuccess: () => toast.success(t('fv.m.saved')), onError: (e) => toast.error(errText(e)) })
  return (
    <Card title={t('fv.m.auto')} loading={q.isLoading}>
      <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '4px 20px', alignItems: 'start' }}>
          <Form.Item name="autoOpen" label={t('fv.m.autoOpen')} valuePropName="checked"><Switch /></Form.Item>
          <Form.Item name="remind" label={t('fv.m.remind')} valuePropName="checked"><Switch /></Form.Item>
          <Form.Item name="openDay" label={t('fv.m.openDay')} rules={[{ required: true }]}><InputNumber min={1} max={28} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="closeDay" label={t('fv.m.closeDay')} rules={[{ required: true }]}><InputNumber min={1} max={28} style={{ width: '100%' }} /></Form.Item>
        </div>
        <Button type="primary" htmlType="submit" loading={save.isPending}>{t('fv.m.save')}</Button>
      </Form>
      <div className="cell-muted" style={{ marginTop: 10 }}>{t('fv.m.autoHint')}</div>
    </Card>
  )
}

function DishesTab({ errText, toast }: { errText: (e: unknown) => string; toast: Toast }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [site, setSite] = useState<FoodSite>('BN')
  const [names, setNames] = useState<Partial<Record<FoodCategory, string>>>({})
  const [cat, setCat] = useState<FoodCategory>('main1')
  const q = useQuery({ queryKey: ['food-vote', 'dishes', site], queryFn: () => foodVote.dishes(site), retry: false })
  const refresh = () => qc.invalidateQueries({ queryKey: ['food-vote'] })
  const add = useMutation({
    mutationFn: (c: FoodCategory) => foodVote.addDish({ site, category: c, name: (names[c] ?? '').trim() }),
    onSuccess: (_d, c) => { setNames((n) => ({ ...n, [c]: '' })); refresh() }, onError: (e) => toast.error(errText(e)),
  })
  const upd = useMutation({
    mutationFn: (v: { d: FoodDish; name?: string; active?: boolean }) => foodVote.updateDish(v.d.id, { name: v.name ?? v.d.name, active: v.active ?? v.d.active, sortOrder: v.d.sortOrder }),
    onSuccess: refresh, onError: (e) => toast.error(errText(e)),
  })
  const list = (q.data ?? []).filter((d) => d.category === cat)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkText, setBulkText] = useState('')
  const [bulkBusy, setBulkBusy] = useState(false)
  const existing = new Set(list.map((d) => d.name.trim().toLowerCase()))
  const rawLines = bulkText.split(/\r?\n/).map((x) => x.replace(/^[\s\-•*\d.)]+/, '').trim()).filter(Boolean)   // bỏ gạch đầu dòng / số thứ tự dán từ Excel, Word
  const seen = new Set<string>()
  const bulkLines = rawLines.filter((x) => { const k = x.toLowerCase(); if (existing.has(k) || seen.has(k)) return false; seen.add(k); return true }).map((x) => x.slice(0, 150))
  const bulkDup = rawLines.length - bulkLines.length
  const runBulk = async () => {
    setBulkBusy(true)
    let ok = 0
    try { for (const name of bulkLines) { await foodVote.addDish({ site, category: cat, name }); ok++ } toast.success(t('fv.m.bulkDone', { n: ok })); setBulkOpen(false) }
    catch (e) { toast.error(`${errText(e)} (${ok}/${bulkLines.length})`) }
    finally { setBulkBusy(false); refresh() }
  }
  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <Segmented value={site} onChange={(v) => setSite(v as FoodSite)} options={FOOD_SITES.map((s) => ({ value: s, label: t(`fv.site.${s}`) }))} />
      <Alert type="info" showIcon message={t('fv.m.dishHint')} />
      <Tabs activeKey={cat} onChange={(k) => setCat(k as FoodCategory)} items={FOOD_CATEGORIES.map((c) => {
        const all = (q.data ?? []).filter((d) => d.category === c)
        return { key: c, label: `${t(`fv.cat.${c}`)} (${all.filter((d) => d.active).length}/${all.length})` }
      })} />
      <Space wrap style={{ width: '100%' }}>
      <Space.Compact style={{ width: '100%', maxWidth: 560 }}>
        <Input value={names[cat] ?? ''} maxLength={150} placeholder={`${t('fv.m.dishName')} · ${t(`fv.cat.${cat}`)}`} onChange={(e) => setNames((n) => ({ ...n, [cat]: e.target.value }))} onPressEnter={() => (names[cat] ?? '').trim() && add.mutate(cat)} />
        <Button type="primary" icon={<PlusOutlined />} disabled={!(names[cat] ?? '').trim()} loading={add.isPending && add.variables === cat} onClick={() => add.mutate(cat)}>{t('fv.m.add')}</Button>
      </Space.Compact>
      <Button onClick={() => { setBulkText(''); setBulkOpen(true) }}>{t('fv.m.bulkBtn')}</Button>
      </Space>
      <Modal open={bulkOpen} title={`${t('fv.m.bulkTitle')} · ${t(`fv.cat.${cat}`)} · ${t(`fv.site.${site}`)}`} onCancel={() => !bulkBusy && setBulkOpen(false)} destroyOnClose
        okText={t('fv.m.bulkOk', { n: bulkLines.length })} cancelText={t('fv.m.cancel')} okButtonProps={{ disabled: bulkLines.length === 0, loading: bulkBusy }} onOk={runBulk}>
        <div className="cell-muted" style={{ marginBottom: 8 }}>{t('fv.m.bulkHint')}</div>
        <Input.TextArea rows={10} value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder={'Thịt kho tàu\nGà rang gừng\nCanh bí đỏ'} />
        {bulkDup > 0 && <div className="cell-muted" style={{ marginTop: 8 }}>{t('fv.m.bulkDup', { n: bulkDup })}</div>}
      </Modal>
      {list.length === 0 && !q.isLoading && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('fv.m.noneDish')} />}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 8 }}>
        {list.map((d) => (
          <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', border: '1px solid var(--ant-color-border-secondary, #e5e7eb)', borderRadius: 8 }}>
            <Input.TextArea autoSize variant="borderless" defaultValue={d.name} maxLength={150} style={{ padding: '6px 0', flex: 1, opacity: d.active ? 1 : 0.5 }}
              onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== d.name) upd.mutate({ d, name: v }) }} />
            <Switch size="small" checked={d.active} onChange={(a) => upd.mutate({ d, active: a })} />
          </div>
        ))}
      </div>
    </Space>
  )
}

function StatsTab({ polls, pollId, setPollId }: { polls: FoodPoll[]; pollId?: number; setPollId: (id: number) => void }) {
  const { t } = useTranslation()
  const id = pollId ?? polls[0]?.id
  const q = useQuery({ queryKey: ['food-vote', 'stats', id], queryFn: () => foodVote.stats(id!), enabled: !!id, retry: false })
  const s = q.data?.stats
  const total = s?.voters ?? 0
  const toast = useToast()
  const [xlsBusy, setXlsBusy] = useState(false)
  const exportExcel = async () => {
    if (!id) return
    setXlsBusy(true)
    try { await foodVote.exportExcel(id) } catch { toast.error(t('fv.err.generic')) } finally { setXlsBusy(false) }
  }
  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Space wrap>
        <Select style={{ minWidth: 260 }} placeholder={t('fv.m.pickPoll')} value={id} onChange={setPollId}
          options={polls.map((p) => ({ value: p.id, label: `${monthText(p.month)} · ${t(`fv.site.${p.site}`)}` }))} />
        <Button icon={<FileExcelOutlined />} disabled={!s} loading={xlsBusy} onClick={exportExcel}>{t('fv.m.exportExcel')}</Button>
      </Space>
      {!id && <Empty description={t('fv.m.noVotes')} />}
      {id && s && (
        <>
          <StatTiles items={[
            { label: t('fv.m.voters'), value: total, color: '#2F6FB0' },
            { label: t('fv.m.male'), value: s.male, color: '#475467' },
            { label: t('fv.m.female'), value: s.female, color: '#D4388C' },
            ...s.questions.map((x) => ({ label: t(`fv.short.${x.q}`), value: x.answers ? x.average.toFixed(2) : '–', color: x.answers ? (x.average >= (x.q === 5 ? 3 : 4) ? '#2E9E4F' : x.average >= (x.q === 5 ? 2 : 3) ? '#D48806' : '#D92D20') : undefined })),
          ]} />
          <div className="cell-muted">{t('fv.m.anon')} · {t('fv.m.avgTitle')}</div>
          {total === 0 && <Empty description={t('fv.m.noVotes')} />}
          <Card size="small" title={t('fv.m.qDetail')}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12 }}>
              {s.questions.map((x) => {
                const scale = Q_SCALE[x.q] ?? 'sat'
                const top = scale === 'div' ? 4 : 5
                return (
                  <div key={x.q} style={{ border: '1px solid var(--c-border)', borderRadius: 12, padding: '10px 12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                      <b>{x.q}. {t(`fv.short.${x.q}`)}</b>
                      <span className="cell-muted">{x.answers ? `${x.average.toFixed(2)} / ${top} · ${x.answers} ${t('fv.m.answers')}` : '–'}</span>
                    </div>
                    {Array.from({ length: top }, (_, i) => top - i).map((v) => {
                      const n = x.counts[v - 1] ?? 0
                      const pct = x.answers ? Math.round((1000 * n) / x.answers) / 10 : 0
                      return (
                        <div key={v} style={{ display: 'grid', gridTemplateColumns: '150px 1fr 74px', gap: 8, alignItems: 'center', fontSize: 13 }}>
                          <span>{v} · {t(`fv.${scale}.${v}`)}</span>
                          <Progress percent={pct} showInfo={false} size="small" strokeColor={v >= top - 1 ? '#2E9E4F' : v === top - 2 ? '#D48806' : '#D92D20'} />
                          <span style={{ textAlign: 'right' }}>{n} · {pct}%</span>
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </Card>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 12 }}>
            {FOOD_CATEGORIES.map((c) => {
              const rows = s.dishes.filter((d) => d.category === c)
              return (
                <Card key={c} size="small" title={`${t(`fv.cat.${c}`)} · ${t('fv.m.dishVotes')}`}>
                  {rows.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('fv.m.noVotes')} /> : rows.map((d) => (
                    <div key={d.dishId} style={{ marginBottom: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span>{d.name}</span><b>{d.votes} {t('fv.m.votes')} · {d.percent}%</b></div>
                      <Progress percent={Math.min(100, d.percent)} showInfo={false} size="small" />
                    </div>
                  ))}
                </Card>
              )
            })}
            <Card size="small" title={t('fv.m.tasteTitle')}>
              {FOOD_TASTES.map((k) => {
                const n = s.taste[k] ?? 0
                return <div key={k} style={{ marginBottom: 8 }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{t(`fv.taste.${k}`)}</span><b>{n}</b></div><Progress percent={total ? Math.round((100 * n) / total) : 0} size="small" /></div>
              })}
            </Card>
          </div>
          <Card size="small" title={t('fv.m.comments')}>
            {s.comments.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('fv.m.noComments')} /> : (
              <List size="small" dataSource={s.comments} pagination={{ pageSize: 10, size: 'small' }} renderItem={(c) => (
                <List.Item>
                  <div>
                    {c.favorite && <div><Tag color="blue">{t('fv.m.favorite')}</Tag>{c.favorite}</div>}
                    {c.improve && <div style={{ marginTop: 4 }}><Tag color="orange">{t('fv.m.improve')}</Tag>{c.improve}</div>}
                  </div>
                </List.Item>
              )} />
            )}
          </Card>
          <VotersPane pollId={id} />
        </>
      )}
    </Space>
  )
}

/** Thống kê theo bộ phận (kể cả bộ phận chưa ai bình chọn) + danh sách người đã bình chọn. Chỉ hiện AI đã bình chọn, không hiện họ chọn gì / chấm gì. */
function VotersPane({ pollId }: { pollId: number }) {
  const { t } = useTranslation()
  const q = useQuery({ queryKey: ['food-vote', 'voters', pollId], queryFn: () => foodVote.voters(pollId), retry: false })
  const [search, setSearch] = useState('')
  const depts = q.data?.departments ?? []
  const all = q.data?.voters ?? []
  const key = foldText(search)
  const voters = key ? all.filter((v) => foldText(`${v.fullName ?? ''} ${v.userId} ${v.employeeId ?? ''} ${v.department}`).includes(key)) : all
  const deptCols: ColumnsType<FoodDeptStat> = [
    { title: t('fv.m.dept'), dataIndex: 'department', sorter: (a, b) => a.department.localeCompare(b.department) },
    { title: t('fv.m.deptTotal'), dataIndex: 'total', width: 110, align: 'right', sorter: (a, b) => a.total - b.total },
    { title: t('fv.m.deptVoted'), dataIndex: 'voted', width: 120, align: 'right', sorter: (a, b) => a.voted - b.voted },
    { title: t('fv.m.deptRate'), dataIndex: 'rate', width: 200, sorter: (a, b) => a.rate - b.rate, render: (v: number) => <Progress percent={Math.min(100, v)} size="small" status="normal" /> },
    { title: t('fv.m.deptSat'), dataIndex: 'satisfaction', width: 120, align: 'right', sorter: (a, b) => (a.satisfaction ?? -1) - (b.satisfaction ?? -1), render: (v: number | null) => (v == null ? '–' : `${v}%`) },
  ]
  const voterCols: ColumnsType<FoodVoter> = [
    { title: t('fv.m.vName'), dataIndex: 'fullName', render: (v: string | null, r) => v || r.userId },
    { title: t('fv.m.vCode'), dataIndex: 'employeeId', width: 120, render: (v: string | null) => v || '–' },
    { title: t('fv.m.dept'), dataIndex: 'department' },
    { title: t('fv.m.vAt'), dataIndex: 'at', width: 160, sorter: (a, b) => a.at.localeCompare(b.at), render: (v: string) => dayjs(v).format('DD/MM/YYYY HH:mm') },
  ]
  if (q.isError) return null
  const sumTotal = depts.reduce((n, d) => n + d.total, 0)
  const sumVoted = depts.reduce((n, d) => n + d.voted, 0)
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12 }}>
      <Card size="small" title={`${t('fv.m.byDept')} · ${sumVoted}/${sumTotal}`}>
        <DataTable<FoodDeptStat> rowKey="department" size="small" loading={q.isLoading} columns={deptCols} dataSource={depts} columnFilters={false} pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }} />
      </Card>
      <Card size="small" title={`${t('fv.m.voterList')} · ${all.length}`}>
        <DataTable<FoodVoter> rowKey="userId" size="small" loading={q.isLoading} columns={voterCols} dataSource={voters} columnFilters={false}
          toolbar={<SearchBox allowClear placeholder={t('fv.m.vSearch')} onSearch={setSearch} style={{ maxWidth: 320 }} />}
          pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }} />
      </Card>
    </div>
  )
}
