import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Avatar, Button, Card, Checkbox, Input, Modal, Popconfirm, Select, Space, Table, Tabs, Tag } from 'antd'
import { CloudUploadOutlined, DeleteOutlined, ExperimentOutlined, GlobalOutlined, RollbackOutlined, SaveOutlined, SearchOutlined, UndoOutlined } from '@ant-design/icons'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { adminError } from '../../api/userAdmin'
import { erpDictionary, type ErpDraftRow, type ErpWord } from '../../api/erpDictionary'
import { PageBanner } from '../../components/PageBanner'
import { StatTiles } from '../../components/StatTiles'
import { useToast } from '../../hooks/useToast'

interface Edit { text: string; orig: string }

/**
 * Ngôn ngữ ERP (/system/erp-dictionary). Hai bước: (1) sửa thẳng trong bảng rồi bấm Lưu: chỉ lưu nháp trên CMS, chưa đụng ERP; (2) sang tab "Chờ đồng bộ ERP" bấm Đồng bộ lên ERP.
 * Đồng bộ chỉ ghi WordSite của VINATECVN; ô "dựng lại trang" mới ghi thêm VINATECVNCommon.
 */
export default function ErpDictionaryPage() {
  const { t } = useTranslation()
  const msg = useToast()
  const qc = useQueryClient()
  const [lang, setLang] = useState(6)
  const [q, setQ] = useState('')
  const [term, setTerm] = useState('')
  const [onlyUsed, setOnlyUsed] = useState(false)
  const [onlySite, setOnlySite] = useState(false)
  const [onlyKorean, setOnlyKorean] = useState(false)
  const [onlyDirty, setOnlyDirty] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(100)
  const storeKey = (l: number) => `erp-dict-dirty-${l}`
  const [dirty, setDirty] = useState<Record<number, Edit>>(() => { try { return JSON.parse(localStorage.getItem(storeKey(6)) ?? '{}') } catch { return {} } })
  const [refresh, setRefresh] = useState(true)
  const [siteDic, setSiteDic] = useState(true)
  const [tab, setTab] = useState('words')
  const [screensOf, setScreensOf] = useState<ErpWord | null>(null)
  const errText = (e: unknown) => {
    const c = adminError(e).code
    return c === 'erp_write_not_configured' ? t('idcSync.notConfigured') : c === 'user_seq_missing' ? t('idcSync.userSeq') : c === 'word' ? t('erpDict.noWord') : c === 'text' ? t('erpDict.badText') : c === 'items' ? t('erpDict.badItems') : c === 'no_drafts' ? t('erpDict.noDrafts') : t('om.err.generic')
  }
  const langs = useQuery({ queryKey: ['erp-dict-langs'], queryFn: erpDictionary.languages })
  const list = useQuery({ queryKey: ['erp-dict-list', lang, term, onlyUsed, onlySite, onlyKorean, page, pageSize], queryFn: () => erpDictionary.list(lang, term, onlyUsed, onlySite, onlyKorean, page, pageSize), placeholderData: keepPreviousData })
  const all = useQuery({ queryKey: ['erp-dict-total', lang], queryFn: () => erpDictionary.list(lang, '', false, false, false, 1, 10) })
  const withSite = useQuery({ queryKey: ['erp-dict-site', lang], queryFn: () => erpDictionary.list(lang, '', false, true, false, 1, 10) })
  const korean = useQuery({ queryKey: ['erp-dict-ko', lang], queryFn: () => erpDictionary.list(lang, '', true, false, true, 1, 10), enabled: lang !== 1 })
  const drafts = useQuery({ queryKey: ['erp-dict-drafts'], queryFn: erpDictionary.drafts })
  const screens = useQuery({ queryKey: ['erp-dict-screens', screensOf?.wordSeq], queryFn: () => erpDictionary.screens(screensOf!.wordSeq), enabled: !!screensOf })
  const history = useQuery({ queryKey: ['erp-dict-history'], queryFn: erpDictionary.history })
  const langName = (s: number) => langs.data?.find((l) => l.seq === s)?.name ?? String(s)
  const shown = (r: ErpWord) => r.wordSite || r.word
  const cell = (r: ErpWord) => dirty[r.wordSeq]?.text ?? r.draft ?? shown(r)
  const dirtyCount = Object.keys(dirty).length
  const draftCount = drafts.data?.length ?? 0
  const reload = () => { for (const k of ['erp-dict-list', 'erp-dict-total', 'erp-dict-ko', 'erp-dict-site', 'erp-dict-history', 'erp-dict-drafts']) void qc.invalidateQueries({ queryKey: [k] }) }

  const saveDraft = useMutation({
    mutationFn: () => erpDictionary.saveDrafts(lang, Object.entries(dirty).map(([k, e]) => ({ wordSeq: Number(k), text: e.text === e.orig ? '' : e.text }))),
    onSuccess: () => { msg.success(t('erpDict.saved', { n: dirtyCount })); setDirty({}); reload() },
    onError: (e) => msg.error(errText(e)),
  })
  const sync = useMutation({
    mutationFn: (dry: boolean) => erpDictionary.sync(siteDic, refresh, dry).then((r) => ({ r, dry })),
    onSuccess: ({ r, dry }) => {
      msg.success(t(dry ? 'erpDict.dryDone' : 'erpDict.done', { w: r.words, same: r.unchanged, s: r.screens, on: r.siteDicTurnedOn, c: r.cacheCleared, db: r.target ?? '—' }) + (r.remaining ? ` ${t('erpDict.remaining', { n: r.remaining })}` : ''))
      if (!dry) reload()
    },
    onError: (e) => msg.error(errText(e)),
  })
  const discard = useMutation({
    mutationFn: (rows: { languageSeq: number; wordSeq: number }[]) => Promise.all([...new Set(rows.map((r) => r.languageSeq))].map((l) => erpDictionary.discard(l, rows.filter((r) => r.languageSeq === l).map((r) => r.wordSeq)))),
    onSuccess: () => reload(),
    onError: (e) => msg.error(errText(e)),
  })
  const revert = useMutation({
    mutationFn: ({ id, dry }: { id: string; dry: boolean }) => erpDictionary.revert(id, dry).then((r) => ({ r, dry })),
    onSuccess: ({ r, dry }) => {
      msg.success(t(dry ? 'erpDict.dryDone' : 'erpDict.done', { w: 1, same: 0, s: r.screens, on: r.siteDicTurnedOn, c: r.cacheCleared, db: r.target ?? '—' }))
      if (!dry) reload()
    },
    onError: (e) => msg.error(errText(e)),
  })

  const setText = (r: ErpWord, v: string) => setDirty((d) => {
    const n = { ...d }
    if (v === (r.draft ?? shown(r))) delete n[r.wordSeq]; else n[r.wordSeq] = { text: v, orig: shown(r) }
    return n
  })
  // Giữ phần chưa lưu qua F5 (đóng tab, mất mạng...): ghi vào trình duyệt, khôi phục khi mở lại hoặc đổi ngôn ngữ
  const loaded = useRef(lang)
  useEffect(() => {
    if (loaded.current !== lang) { loaded.current = lang; try { setDirty(JSON.parse(localStorage.getItem(storeKey(lang)) ?? '{}')) } catch { setDirty({}) }; return }
    if (Object.keys(dirty).length) localStorage.setItem(storeKey(lang), JSON.stringify(dirty)); else localStorage.removeItem(storeKey(lang))
  }, [dirty, lang])
  // Rời ô nhập là tự lưu nháp lên CMS (không cần bấm Lưu)
  const autoSave = useMutation({
    mutationFn: (p: { wordSeq: number; e: Edit }) => erpDictionary.saveDrafts(lang, [{ wordSeq: p.wordSeq, text: p.e.text === p.e.orig ? '' : p.e.text }]).then(() => p),
    onSuccess: (p) => { setDirty((d) => { const n = { ...d }; if (n[p.wordSeq]?.text === p.e.text) delete n[p.wordSeq]; return n }); reload() },
    onError: (e) => msg.error(errText(e)),
  })
  const find = () => { setTerm(q.trim()); setPage(1) }
  const rows = useMemo(() => {
    const r = list.data?.rows ?? []
    return onlyDirty ? r.filter((x) => x.wordSeq in dirty || x.draft != null) : r
  }, [list.data, onlyDirty, dirty])

  const wordsTab = (
    <div className="stack">
      <Card size="small">
        <Space wrap>
          <Select style={{ width: 170 }} value={lang} onChange={(v) => { setLang(v); setPage(1); setDirty({}) }} options={(langs.data ?? []).map((l) => ({ value: l.seq, label: l.name }))} />
          <Input style={{ width: 320 }} allowClear prefix={<SearchOutlined />} placeholder={t('erpDict.search')} value={q} onChange={(e) => setQ(e.target.value)} onPressEnter={find} />
          <Button type="primary" icon={<SearchOutlined />} onClick={find}>{t('erpDict.find')}</Button>
          <Checkbox checked={onlyUsed} onChange={(e) => { setOnlyUsed(e.target.checked); setPage(1) }}>{t('erpDict.onlyUsed')}</Checkbox>
          <Checkbox checked={onlySite} onChange={(e) => { setOnlySite(e.target.checked); setPage(1) }}>{t('erpDict.onlySite')}</Checkbox>
          {lang !== 1 && <Checkbox checked={onlyKorean} onChange={(e) => { setOnlyKorean(e.target.checked); setPage(1) }}><span style={{ color: '#D92D20', fontWeight: 600 }}>{t('erpDict.onlyKorean')}</span></Checkbox>}
          <Checkbox checked={onlyDirty} onChange={(e) => setOnlyDirty(e.target.checked)}>{t('erpDict.onlyDirty')}</Checkbox>
          <span style={{ flex: 1 }} />
          <Tag color={dirtyCount ? 'orange' : 'default'}>{t('erpDict.dirty', { n: dirtyCount })}</Tag>
          <Button icon={<UndoOutlined />} disabled={!dirtyCount} onClick={() => setDirty({})}>{t('erpDict.discard')}</Button>
          <Button type="primary" icon={<SaveOutlined />} disabled={!dirtyCount} loading={saveDraft.isPending} onClick={() => saveDraft.mutate()}>{t('erpDict.saveDraft')}</Button>
        </Space>
      </Card>
      <Table size="small" rowKey="wordSeq" loading={list.isFetching} dataSource={rows} scroll={{ x: 1250, y: 'calc(100vh - 330px)' }}
        rowClassName={(r) => (r.wordSeq in dirty ? 'row-dirty' : r.draft != null ? 'row-draft' : '')}
        pagination={{ current: page, pageSize, total: list.data?.total ?? 0, showSizeChanger: true, pageSizeOptions: [50, 100, 200, 500], showTotal: (n) => t('erpDict.total', { n }), onChange: (p, s) => { setPage(p); setPageSize(s) } }}
        columns={[
          { title: t('erpDict.col.seq'), dataIndex: 'wordSeq', width: 100, fixed: 'left' },
          { title: t('erpDict.col.ko'), dataIndex: 'koWord', width: 200, ellipsis: true },
          { title: t('erpDict.col.en'), dataIndex: 'enWord', width: 200, ellipsis: true },
          { title: t('erpDict.col.word'), dataIndex: 'word', width: 260, ellipsis: true },
          {
            title: t('erpDict.col.shown', { lang: langName(lang) }), key: 'shown', width: 440,
            render: (_: unknown, r: ErpWord) => (
              <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} maxLength={1000} status={r.wordSeq in dirty ? 'warning' : undefined}
                value={cell(r)} onChange={(e) => setText(r, e.target.value)} onBlur={() => { const e = dirty[r.wordSeq]; if (e) autoSave.mutate({ wordSeq: r.wordSeq, e }) }} />
            ),
          },
          { title: '', key: 'state', width: 110, align: 'center', render: (_: unknown, r: ErpWord) => r.wordSeq in dirty ? <Tag color="orange">{t('erpDict.stateDirty')}</Tag> : r.draft != null ? <Tag color="blue">{t('erpDict.stateDraft')}</Tag> : r.wordSite ? <Tag color="green">{t('erpDict.has')}</Tag> : null },
          { title: '', key: 'scr', width: 100, render: (_: unknown, r: ErpWord) => <Button size="small" type="link" onClick={() => setScreensOf(r)}>{t('erpDict.screensBtn')}</Button> },
        ]} />
    </div>
  )

  const pendingTab = (
    <div className="stack">
      <Alert type="warning" showIcon title={t('erpDict.syncHint')} />
      <Card size="small" style={draftCount ? { borderColor: '#1677ff' } : undefined}>
        <Space wrap>
          <Tag color={draftCount ? 'blue' : 'default'}>{t('erpDict.pending', { n: draftCount })}</Tag>
          <Checkbox checked={refresh} onChange={(e) => setRefresh(e.target.checked)}>{t('erpDict.refresh')}</Checkbox>
          <Checkbox checked={siteDic} disabled={!refresh} onChange={(e) => setSiteDic(e.target.checked)}>{t('erpDict.siteDic')}</Checkbox>
          <span style={{ flex: 1 }} />
          <Button icon={<ExperimentOutlined />} disabled={!draftCount} loading={sync.isPending} onClick={() => sync.mutate(true)}>{t('erpDict.dry')}</Button>
          <Popconfirm title={t('erpDict.confirm', { n: draftCount })} okText={t('erpDict.sync')} cancelText={t('om.cancel')} onConfirm={() => sync.mutate(false)} disabled={!draftCount}>
            <Button type="primary" icon={<CloudUploadOutlined />} disabled={!draftCount} loading={sync.isPending}>{t('erpDict.sync')}</Button>
          </Popconfirm>
        </Space>
      </Card>
      <Table<ErpDraftRow> size="small" rowKey={(r) => `${r.languageSeq}-${r.wordSeq}`} loading={drafts.isFetching} dataSource={drafts.data ?? []} scroll={{ x: 1100, y: 'calc(100vh - 430px)' }} pagination={{ pageSize: 100, showSizeChanger: false }}
        columns={[
          { title: t('erpDict.col.lang'), dataIndex: 'languageSeq', width: 120, render: (v: number) => langName(v) },
          { title: t('erpDict.col.seq'), dataIndex: 'wordSeq', width: 100 },
          { title: t('erpDict.col.ko'), dataIndex: 'koWord', width: 220, ellipsis: true },
          { title: t('erpDict.col.old'), key: 'old', width: 280, ellipsis: true, render: (_: unknown, r) => r.wordSite || r.word },
          { title: t('erpDict.col.new'), dataIndex: 'text' },
          { title: t('erpCms.col.by'), dataIndex: 'by', width: 100 },
          { title: t('erpCms.col.at'), dataIndex: 'at', width: 140, render: (v: string) => dayjs(v).format('HH:mm DD/MM') },
          { title: '', width: 70, render: (_: unknown, r) => <Button size="small" danger icon={<DeleteOutlined />} aria-label={t('erpDict.remove')} onClick={() => discard.mutate([{ languageSeq: r.languageSeq, wordSeq: r.wordSeq }])} /> },
        ]} />
    </div>
  )

  const historyTab = (
    <Table size="small" rowKey="id" loading={history.isFetching} dataSource={history.data ?? []} pagination={{ pageSize: 15 }} scroll={{ x: 1000, y: 'calc(100vh - 400px)' }}
      columns={[
        { title: t('erpCms.col.at'), dataIndex: 'at', width: 150, render: (v: string) => dayjs(v).format('HH:mm DD/MM/YYYY') },
        { title: t('erpCms.col.by'), dataIndex: 'by', width: 110 },
        { title: t('erpDict.col.lang'), dataIndex: 'languageSeq', width: 120, render: (v: number) => langName(v) },
        { title: t('erpDict.col.seq'), dataIndex: 'wordSeq', width: 100 },
        { title: t('erpDict.col.old'), dataIndex: 'oldSite', render: (v: string | null) => v || <span className="cell-muted">—</span> },
        { title: t('erpDict.col.new'), dataIndex: 'newSite' },
        { title: '', width: 230, render: (_: unknown, r: { id: string; reverted: boolean }) => r.reverted ? <Tag>{t('erpDict.reverted')}</Tag> : (
          <Space>
            <Button size="small" onClick={() => revert.mutate({ id: r.id, dry: true })}>{t('erpDict.tryRevert')}</Button>
            <Popconfirm title={t('erpDict.revertConfirm')} okText={t('erpDict.revert')} cancelText={t('om.cancel')} onConfirm={() => revert.mutate({ id: r.id, dry: false })}>
              <Button size="small" danger icon={<RollbackOutlined />}>{t('erpDict.revert')}</Button>
            </Popconfirm>
          </Space>) },
      ]} />
  )

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<GlobalOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />} title={t('nav.erpDictionary')} subtitle={t('nav.erpDictionaryDesc')} />
      <StatTiles items={[
        { label: t('erpDict.tileTotal'), value: (all.data?.total ?? 0).toLocaleString(), color: '#667085' },
        { label: t('erpDict.tileSite'), value: withSite.data?.total ?? 0, color: '#2E9E4F' },
        ...(lang !== 1 ? [{ label: t('erpDict.tileKorean'), value: (korean.data?.total ?? 0).toLocaleString(), color: '#D92D20' }] : []),
        { label: t('erpDict.tileFiltered'), value: (list.data?.total ?? 0).toLocaleString(), color: '#1677ff' },
        { label: t('erpDict.tileDirty'), value: dirtyCount, color: dirtyCount ? '#F79009' : '#98A2B3' },
        { label: t('erpDict.tilePending'), value: draftCount, color: draftCount ? '#1677ff' : '#98A2B3' },
      ]} />
      <Tabs activeKey={tab} onChange={setTab} items={[
        { key: 'words', label: t('erpDict.tabWords'), children: wordsTab },
        { key: 'pending', label: <span>{t('erpDict.tabPending')} {draftCount > 0 && <Tag color="blue" style={{ marginInlineStart: 4 }}>{draftCount}</Tag>}</span>, children: pendingTab },
        { key: 'history', label: t('erpDict.tabHistory'), children: historyTab },
      ]} />
      <Modal open={!!screensOf} width={720} footer={null} onCancel={() => setScreensOf(null)} title={screensOf ? `#${screensOf.wordSeq} · ${shown(screensOf)}` : ''}>
        <Table size="small" rowKey="pgmSeq" loading={screens.isFetching} dataSource={screens.data ?? []} pagination={{ pageSize: 8, size: 'small' }}
          title={() => t('erpDict.screens', { n: screens.data?.length ?? 0 })}
          columns={[
            { title: 'PgmSeq', dataIndex: 'pgmSeq', width: 90 },
            { title: 'PgmId', dataIndex: 'pgmId' },
            { title: t('erpDict.col.caption'), dataIndex: 'caption' },
            { title: t('erpDict.col.siteDic'), dataIndex: 'siteDic', width: 110, render: (v: boolean) => v ? <Tag color="green">{t('erpDict.on')}</Tag> : <Tag>{t('erpDict.off')}</Tag> },
          ]} />
      </Modal>
    </div>
  )
}
