import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Alert, Button, ConfigProvider, Dropdown, Empty, Form, Input, Popover, Select, Spin, Tabs } from 'antd'
import enUS from 'antd/locale/en_US'
import koKR from 'antd/locale/ko_KR'
import viVN from 'antd/locale/vi_VN'
import zhCN from 'antd/locale/zh_CN'
import { BgColorsOutlined, CheckCircleOutlined, ClockCircleOutlined, DownOutlined, EnvironmentOutlined, FormOutlined, GlobalOutlined, LockOutlined, LogoutOutlined, PlusOutlined, RocketOutlined, TeamOutlined, UserOutlined } from '@ant-design/icons'
import type { ColumnsType, ColumnType } from 'antd/es/table'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import 'dayjs/locale/zh-cn'   // tên tháng, thứ trong ô chọn ngày
import 'dayjs/locale/vi'
import 'dayjs/locale/ko'
import { fwPortal, type FwEntry } from '../../api/foreignWorkers'
import { AppModal } from '../../components/AppModal'
import { DataTable } from '../../components/DataTable'
import { Flag } from '../../components/Flag'
import { LoginLookBar, useLoginLook } from '../../components/LoginLook'
import { OccasionDecor } from '../../components/OccasionDecor'
import { SearchBox } from '../../components/SearchBox'
import { useIsMobile } from '../../hooks/useIsMobile'
import { useToast } from '../../hooks/useToast'
import { badgeOf, greetingOf } from '../../theme/occasions'
import { useThemeMode } from '../../theme/ThemeProvider'
import { foldText } from '../../utils/search'
import logoMark from '../../assets/logo1.png'
import logoWord from '../../assets/logoB.png'
import { AddPeopleModal } from './AddPeopleModal'
import { EntryModal } from './EntryModal'
import { GroupFlightModal } from './GroupFlightModal'
import { ResidenceTab, residenceTodo } from './ResidenceTab'
import { DueText, errorText, fmt, isComing, isInside, needsAction, NextAction, nextOf, StageTag, TripTag } from './fwShared'

const LANGS = [{ value: 'zh', label: '中文' }, { value: 'en', label: 'English' }, { value: 'vi', label: 'Tiếng Việt' }, { value: 'ko', label: '한국어' }]
const LOCALE = { zh: zhCN, en: enUS, vi: viVN, ko: koKR }
const KEY = 'cmsvn.contractorLang'
const status = (e: unknown) => (e as { response?: { status?: number } } | null)?.response?.status

/** Cổng nhà thầu (/contractor): đăng nhập riêng, mặc định tiếng Trung, chỉ thấy người của nhà thầu mình. */
export default function ContractorPortal() {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const me = useQuery({ queryKey: ['fw', 'me'], queryFn: fwPortal.me, retry: false, staleTime: 0 })
  // Ngôn ngữ của cổng nhớ riêng: không đổi ngôn ngữ của nhân viên dùng chung máy
  useEffect(() => {
    const before = i18n.language
    let saved: string | null = null
    try { saved = localStorage.getItem(KEY) } catch { /* bị chặn: dùng mặc định */ }
    void i18n.changeLanguage(LANGS.some((l) => l.value === saved) ? saved! : 'zh')
    return () => { void i18n.changeLanguage(before) }
  }, [i18n])
  const setLang = (l: string) => { void i18n.changeLanguage(l); try { localStorage.setItem(KEY, l) } catch { /* bỏ qua */ } }
  const lang = (
    <Select className="lang-select" value={i18n.language} onChange={setLang} suffixIcon={<GlobalOutlined />} popupMatchSelectWidth={false} aria-label="Language"
      options={LANGS.map((l) => ({ value: l.value, label: <span className="lang-opt"><Flag code={l.value} width={22} /><span>{l.label}</span></span> }))} />
  )

  return (
    <ConfigProvider locale={LOCALE[i18n.language as keyof typeof LOCALE] ?? zhCN}>
      {me.isLoading ? <div className="fw-center"><Spin size="large" /></div>
        : me.data ? <Portal name={me.data.name} lang={lang} onExpired={() => { qc.removeQueries({ queryKey: ['fw', 'contractor'] }); qc.setQueryData(['fw', 'me'], null) }} />
          : <Login lang={lang} down={me.isError && status(me.error) !== 401 ? errorText(t, me.error) : null} onDone={() => { qc.removeQueries({ queryKey: ['fw', 'contractor'] }); void me.refetch() }} />}
    </ConfigProvider>
  )
}

function Brand() {
  const { t } = useTranslation()
  return <div className="login-brand"><span className="login-logo"><img src={logoMark} alt="" /></span><span><b>VINATECH VINA</b><small>{t('fw.portal')}</small></span></div>
}

const FOOT = '© VietNam EA Team VINATECH VINA 2022 - V2.0.0'

/** Màn đăng nhập: cùng khung, nền, màu và giao diện dịp lễ với màn đăng nhập chính của CMS (LoginPage). */
function Login({ lang, down, onDone }: { lang: ReactNode; down: string | null; onDone: () => void }) {
  const { t, i18n } = useTranslation()
  const look = useLoginLook()
  const { occasion } = useThemeMode()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const req = { required: true, message: t('fw.required') }
  const submit = async (v: { username: string; password: string }) => {
    setBusy(true); setError(null)
    try { await fwPortal.login(v.username, v.password); onDone() } catch (e) { setError(errorText(t, e)) } finally { setBusy(false) }
  }
  return (
    <div className="login-page fwp-login" data-bg={look.bg} data-layout={look.layout}>
      <div className="login-ring r1" aria-hidden /><div className="login-ring r2" aria-hidden /><div className="login-ring r3" aria-hidden />
      <OccasionDecor count={12} />
      <main className="login-center">
        {occasion && <div className="occ-login-greet">{badgeOf(occasion) ? <span className="occ-badge sm">{badgeOf(occasion)}</span> : occasion.emoji[0]} {greetingOf(occasion, i18n.language, t, new Date().getFullYear()).title} {occasion.emoji[1] ?? occasion.emoji[0]}</div>}
        <section className="login-card">
          <div className="login-card-head"><Brand />{lang}</div>
          <div className="login-card-body">
            <img className="login-wordmark" src={logoWord} alt="VINATech" />
            <h1>{t('login.welcome')}</h1>
            <p className="login-sub">{t('fw.portalSub')}</p>
            {(error ?? down) && <Alert type="error" showIcon title={error ?? down} style={{ marginBottom: 16 }} />}
            <Form layout="vertical" size="large" requiredMark={false} onFinish={submit}>
              <Form.Item name="username" label={t('fw.username')} rules={[req]}><Input prefix={<UserOutlined />} autoComplete="username" autoCapitalize="none" autoFocus /></Form.Item>
              <Form.Item name="password" label={t('fw.password')} rules={[req]}><Input.Password prefix={<LockOutlined />} autoComplete="current-password" /></Form.Item>
              <Button type="primary" htmlType="submit" block loading={busy} className="login-submit">{t('fw.login')}</Button>
            </Form>
            <LoginLookBar />
          </div>
        </section>
      </main>
      <footer className="login-foot">{FOOT}</footer>
    </div>
  )
}

type View = 'todo' | 'coming' | 'inside' | 'out' | 'all'
const VIEW: Record<View, (e: FwEntry) => boolean> = { all: () => true, todo: (e) => needsAction(e, false), coming: isComing, inside: isInside, out: (e) => e.stage === 'out' }
const VIEW_ICON: Record<View, ReactNode> = { all: <TeamOutlined />, todo: <FormOutlined />, coming: <ClockCircleOutlined />, inside: <EnvironmentOutlined />, out: <CheckCircleOutlined /> }

function Portal({ name, lang, onExpired }: { name: string; lang: ReactNode; onExpired: () => void }) {
  const { t, i18n } = useTranslation()
  const mobile = useIsMobile()
  const { occasion } = useThemeMode()
  const greet = occasion && greetingOf(occasion, i18n.language, t, new Date().getFullYear())
  const qc = useQueryClient()
  const [tab, setTab] = useState<'people' | 'residence'>('people')
  const [view, setView] = useState<View>('all')
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)
  const [picked, setPicked] = useState<number[]>([])
  const [flying, setFlying] = useState(false)
  const [pwd, setPwd] = useState(false)
  const [openId, setOpenId] = useState<number | null>(null)
  // Tự làm mới mỗi 2 phút để thấy công văn / xác nhận mới của nhân sự
  const list = useQuery({ queryKey: ['fw', 'contractor', 'list'], queryFn: fwPortal.list, refetchInterval: 120_000, refetchOnWindowFocus: true, retry: false })
  const expired = status(list.error) === 401
  useEffect(() => { if (expired) onExpired() }, [expired, onExpired])
  const all = useMemo(() => list.data?.rows ?? [], [list.data])
  const chosen = all.filter((e) => picked.includes(e.id) && isComing(e))
  const q = foldText(search.trim())
  // Việc phải làm lên đầu, người đã về xuống cuối
  const rank = (e: FwEntry) => ({ late: 0, do: 1, wait: 2, ok: e.stage === 'out' ? 4 : 3 })[nextOf(e, false).tone]
  const rows = all.filter((e) => VIEW[view](e) && (!q || foldText(`${e.fullName} ${e.passportNo}`).includes(q))).sort((a, b) => rank(a) - rank(b))
  const arriveOf = (e: FwEntry) => e.entryDate ?? e.flightDate ?? e.planDate
  // Tên là nút để mở hồ sơ được bằng bàn phím; chuột thì bấm đâu trên dòng cũng mở
  const nameCol: ColumnType<FwEntry> = { title: t('fw.name'), dataIndex: 'fullName', width: 158, sorter: (a, b) => a.fullName.localeCompare(b.fullName), render: (v: string, e) => <button type="button" className="fwp-name"><b>{v}<TripTag entry={e} /></b><span className="cell-muted">{e.passportNo}</span></button> }
  const nextCol: ColumnType<FwEntry> = {
    title: t('fw.nextCol'), dataIndex: 'stage', width: 230,
    render: (_: unknown, e) => (
      <div className="fw-stack">
        <NextAction entry={e} isHr={false} />
        {e.returnNote && <span className="cell-muted">{t('fw.returned', { note: e.returnNote })}</span>}
        {mobile && !e.returnNote && <span className="cell-muted">{t(`fw.stage.${e.stage}`)}</span>}
        {mobile && isInside(e) && e.dueDate && <span>{t('fw.due')}: <DueText entry={e} /></span>}
      </div>
    ),
  }
  // Điện thoại chỉ giữ hai cột để không phải kéo ngang
  const columns: ColumnsType<FwEntry> = mobile ? [{ ...nameCol, width: '42%' }, { ...nextCol, width: undefined }] : [
    nameCol,
    { title: t('fw.dob'), dataIndex: 'dob', width: 108, sorter: (a, b) => a.dob.localeCompare(b.dob), render: (v: string) => fmt(v) },
    { title: t('fw.visaKind'), dataIndex: 'visaKind', width: 105, render: (v: FwEntry['visaKind']) => (v === 'DN1' ? 'DN1' : t(`fw.kind.${v}`)) },
    { title: t('fw.arrive'), key: 'entryDate', width: 130, sorter: (a, b) => (arriveOf(a) ?? '').localeCompare(arriveOf(b) ?? ''), render: (_: unknown, e) => <div>{fmt(arriveOf(e))}{!e.entryDate && <div className="cell-muted">{[t('fw.planned'), e.flightNo].filter(Boolean).join(' · ')}</div>}</div> },
    { title: t('fw.planExit'), dataIndex: 'planExitDate', width: 125, sorter: (a, b) => (a.planExitDate ?? '9999').localeCompare(b.planExitDate ?? '9999'), render: (v: string | null) => fmt(v) || <span className="cell-muted">–</span> },
    { title: t('fw.due'), dataIndex: 'dueDate', width: 125, sorter: (a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'), render: (_: unknown, e) => (e.stage === 'out' ? <span className="cell-muted">{t('fw.stage.out')} {fmt(e.exitDate)}</span> : <DueText entry={e} />) },
    { title: t('fw.residence'), dataIndex: 'resAddress', width: 125, ellipsis: true, render: (v: string | null, e) => (v ? <>{v}{e.isOpen && e.resTo && <div className="cell-muted">{t('fw.resUntil', { d: fmt(e.resTo) })}</div>}</> : <span className="cell-muted">–</span>) },
    { title: t('fw.res.state'), key: 'status', width: 150, render: (_: unknown, e) => <StageTag entry={e} /> },
    nextCol,
  ]
  const logout = async () => { await fwPortal.logout().catch(() => undefined); onExpired() }

  return (
    <div className="fw-portal">
      <OccasionDecor />
      <header className="fwp-hero">
        <div className="login-ring r1" aria-hidden /><div className="login-ring r2" aria-hidden />
        <div className="fwp-wrap fwp-bar">
          <Brand />
          <div className="fwp-bar-act">
            {lang}
            <Popover trigger="click" placement="bottomRight" arrow={false} title={t('login.look.title')} content={<div className="login-card fwp-look"><LoginLookBar /></div>}>
              <button type="button" className="fwp-btn" aria-label={t('login.look.title')} title={t('login.look.title')}><BgColorsOutlined /></button>
            </Popover>
            <Dropdown trigger={['click']} placement="bottomRight" menu={{ items: [
              { key: 'who', type: 'group', label: name },
              { key: 'pwd', icon: <LockOutlined />, label: t('fw.changePassword'), onClick: () => setPwd(true) },
              { key: 'out', icon: <LogoutOutlined />, label: t('fw.logout'), onClick: () => void logout() },
            ] }}><button type="button" className="fwp-btn user" aria-label={name}><UserOutlined /><DownOutlined /></button></Dropdown>
          </div>
        </div>
        <div className="fwp-wrap fwp-hello">
          <div>
            <h1>{name}</h1>
            {occasion && greet
              ? <p><span className="occ-badge sm">{badgeOf(occasion) || occasion.emoji[0]}</span>{greet.title}{greet.sub && <span className="fwp-greet-sub"> · {greet.sub}</span>}</p>
              : <p>{t('fw.portalSub')}</p>}
          </div>
          <Button size="large" className="fwp-add" icon={<PlusOutlined />} disabled={!list.data} onClick={() => setAdding(true)}>{t('fw.add')}</Button>
        </div>
      </header>
      <main className="fwp-wrap fwp-main">
        <div className="fwp-tiles">
          {(['all', 'todo', 'coming', 'inside', 'out'] as const).map((v) => {
            const n = all.filter(VIEW[v]).length
            return (
              <button type="button" key={v} className={v === 'todo' && n > 0 ? 'todo' : ''} aria-pressed={tab === 'people' && view === v} onClick={() => { setTab('people'); setView(v) }}>
                <span className="fwp-ico">{VIEW_ICON[v]}</span><span><b>{n}</b><small>{t(`fw.filter.${v}`)}</small></span>
              </button>
            )
          })}
        </div>
        <Tabs activeKey={tab} onChange={(k) => setTab(k as typeof tab)} items={[
          { key: 'people', label: t('fw.tab.people') },
          { key: 'residence', label: `${t('fw.tab.residence')}${residenceTodo(all, false) ? ` (${residenceTodo(all, false)})` : ''}` },
        ]} />
        {list.isError && !expired && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={errorText(t, list.error)} />}
        {tab === 'residence' ? <ResidenceTab api={fwPortal} rows={all} isHr={false} loading={list.isLoading} residenceDays={list.data?.residenceDays ?? 3} onOpen={setOpenId} /> : <DataTable<FwEntry>
          rowKey="id" columnFilters={false} mobileCards={false} loading={list.isLoading} columns={columns} dataSource={rows} scroll={mobile ? undefined : { x: 960 }}
          pagination={{ pageSize: 50, showSizeChanger: false, hideOnSinglePage: true }}
          onRow={(e) => ({ onClick: () => setOpenId(e.id), style: { cursor: 'pointer' } })}
          locale={{ emptyText: <Empty description={t(all.length ? 'fw.empty' : 'fw.emptyPortal')} /> }}
          rowSelection={all.some(isComing) ? { selectedRowKeys: chosen.map((e) => e.id), onChange: (k) => setPicked(k as number[]), preserveSelectedRowKeys: true, getCheckboxProps: (e) => ({ disabled: !isComing(e) }) } : undefined}
          toolbar={(
            <>
              <div className="fw-tools"><SearchBox allowClear placeholder={t('fw.search')} onSearch={setSearch} />{chosen.length === 0 && all.filter(isComing).length > 1 && <span className="cell-muted fw-tip">{t('fw.group.tip')}</span>}</div>
              {chosen.length > 0 && (
                <div className="fw-bulk" role="status">
                  <b>{t('fw.chosen', { n: chosen.length })}</b>
                  <Button type="primary" icon={<RocketOutlined />} onClick={() => setFlying(true)}>{t('fw.group.n', { n: chosen.length })}</Button>
                  <Button type="text" onClick={() => setPicked([])}>{t('fw.clear')}</Button>
                </div>
              )}
            </>
          )}
        />}
      </main>
      <footer className="fwp-foot">{FOOT}</footer>
      <AddPeopleModal api={fwPortal} open={adding} canRead={!!list.data?.canRead} canAi={!!list.data?.canAi} onClose={() => setAdding(false)} onDone={() => void qc.invalidateQueries({ queryKey: ['fw', 'contractor'] })} />
      <GroupFlightModal api={fwPortal} people={chosen} open={flying} onClose={() => setFlying(false)} onDone={() => { setPicked([]); void qc.invalidateQueries({ queryKey: ['fw', 'contractor'] }) }} />
      <EntryModal onGo={setOpenId} api={fwPortal} id={openId} isHr={false} residenceDays={list.data?.residenceDays ?? 3} extendMonths={list.data?.extendMonths ?? 1} startAt={tab === 'residence' ? 'residence' : undefined} onClose={() => setOpenId(null)} />
      <PasswordModal open={pwd} onClose={() => setPwd(false)} />
    </div>
  )
}

function PasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [form] = Form.useForm<{ current: string; next: string }>()
  const save = async () => {
    const v = await form.validateFields().catch(() => null)
    if (!v) return
    setBusy(true)
    try { await fwPortal.password(v.current, v.next); toast.success(t('fw.saved')); form.resetFields(); onClose() } catch (e) { toast.error(errorText(t, e)) } finally { setBusy(false) }
  }
  const req = { required: true, message: t('fw.required') }
  return (
    <AppModal open={open} onClose={onClose} size="sm" icon={<LockOutlined />} title={t('fw.changePassword')} onOk={save} okText={t('fw.save')} cancelText={t('fw.cancel')} okLoading={busy}>
      <Form form={form} layout="vertical">
        <Form.Item name="current" label={t('fw.current')} rules={[req]}><Input.Password autoComplete="current-password" /></Form.Item>
        <Form.Item name="next" label={t('fw.next')} extra={t('fw.passwordRule')} rules={[req, { min: 8, message: t('fw.passwordRule') }]}><Input.Password autoComplete="new-password" /></Form.Item>
      </Form>
    </AppModal>
  )
}
