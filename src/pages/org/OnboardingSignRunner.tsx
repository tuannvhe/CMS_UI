import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Alert, Button, Checkbox, Descriptions, Empty, Input, Modal, Radio, Result, Space, Spin, Steps, Tag, Typography } from 'antd'
import { CheckCircleFilled, EyeOutlined, FullscreenOutlined, LogoutOutlined, WarningOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { onbSign, type OnbManual, type OnbOpened, type OnbRow } from '../../api/onboarding'
import { SignaturePad } from '../../components/SignaturePad'
import { UserAvatar } from '../../components/UserAvatar'
import { useToast } from '../../hooks/useToast'
import { OnbHtmlPreview } from './OnboardingShared'
import { MST_RE, SESSION_LOST, SIGN_FORM_QUESTION_TAX, cleanText, onbErrorText } from './onboardingUtil'

/** Để yên bao lâu thì huỷ phiên và về danh sách (giây) */
const IDLE_SECONDS = 180
const IDLE_WARN_SECONDS = 30
const DONE_SECONDS = 5
const JOBS = ['Công nhân', 'Nhân viên văn phòng', 'Kỹ sư']
const DEGREES = ['Phổ thông', 'Trung cấp', 'Cao đẳng', 'Đại học', 'Trên đại học']
const OTHER = '__other__'

export type RunEnd = 'done' | 'exit' | 'idle' | 'lost' | 'wrong'
type Step = 'confirm' | 'manual' | 'forms' | 'sign' | 'receive' | 'done'
const FLOW: Record<string, Step[]> = {
  sign: ['confirm', 'manual', 'forms', 'sign', 'done'],
  reconfirm: ['confirm', 'manual', 'done'],
  consent: ['confirm', 'forms', 'done'],
  receive: ['confirm', 'receive', 'done'],
}

const big = { fontSize: 18 } as const

/**
 * Chế độ ký toàn màn hình: lớp phủ position:fixed (+ Fullscreen API do nơi mở gọi trong cú bấm), chặn nút quay lại, thoát giữa chừng phải nhập lại mật khẩu,
 * để yên 3 phút thì huỷ phiên. Token phiên chỉ ở bộ nhớ của component này. Không có camera, không lưu gì ở trình duyệt.
 */
export function OnboardingSignRunner({ opened, row, onClose }: { opened: OnbOpened; row: OnbRow; onClose: (why: RunEnd) => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const session = `${opened.sessionId}.${opened.token}`
  const flow = FLOW[opened.purpose] ?? FLOW.sign
  const [idx, setIdx] = useState(0)
  const step = flow[idx]
  const [selfTick, setSelfTick] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [job, setJob] = useState('')
  const [jobOther, setJobOther] = useState('')
  const [degree, setDegree] = useState('')
  const [degreeOther, setDegreeOther] = useState('')
  const [mst, setMst] = useState('')
  const [birth, setBirth] = useState('')
  const [picked, setPicked] = useState<string[] | null>(null)
  const [skip, setSkip] = useState<string[]>([])   // form tự nguyện người ký chọn bỏ
  const [preview, setPreview] = useState<{ code: string; name: string } | null>(null)
  const [wrongOpen, setWrongOpen] = useState(false)
  const [wrongNote, setWrongNote] = useState('')
  const [exitOpen, setExitOpen] = useState(false)
  const [pwd, setPwd] = useState('')
  const [pwdErr, setPwdErr] = useState('')
  const [fsLost, setFsLost] = useState(false)
  const [idleLeft, setIdleLeft] = useState(IDLE_SECONDS)
  const [leftDone, setLeftDone] = useState(DONE_SECONDS)
  const lastAct = useRef(Date.now())
  const wasFs = useRef(!!document.fullscreenElement)
  const ended = useRef(false)

  const end = useCallback((why: RunEnd) => {
    if (ended.current) return
    ended.current = true
    onClose(why)
  }, [onClose])

  /** Lỗi từ máy chủ: phiên mất thì về danh sách, còn lại báo ngay trên màn */
  const fail = useCallback(async (e: unknown) => {
    const { code, text } = await onbErrorText(t, e)
    if (SESSION_LOST.has(code)) { toast.error(text); end('lost'); return }
    toast.error(text)
    // Mẫu vừa đổi hoặc chưa xem đủ: nạp lại danh sách mẫu của phiên và bắt tích đồng ý lại sau khi xem
    if (code === 'templates_changed' || code === 'forms_not_viewed') { setAgreed(false); void qc.invalidateQueries({ queryKey: ['onb', 'session', opened.sessionId] }) }
  }, [t, toast, end, qc, opened.sessionId])

  const q = useQuery({ queryKey: ['onb', 'session', opened.sessionId], queryFn: () => onbSign.session(opened.sessionId, session), retry: false, staleTime: Infinity, gcTime: 0, refetchOnWindowFocus: false })
  const view = q.data
  const isViewed = (f: { formCode: string; viewed: boolean }) => f.viewed || (view?.viewedForms ?? []).includes(f.formCode)
  const allForms = view?.forms ?? []
  const optionalForms = allForms.filter((f) => f.optional)
  const forms = allForms.filter((f) => !f.optional || !skip.includes(f.formCode))   // các form sẽ ký
  const allViewed = forms.every(isViewed)   // phải mở xem đủ mọi form sẽ ký trước khi tích đồng ý / ký
  useEffect(() => { if (q.error) void fail(q.error) }, [q.error, fail])
  useEffect(() => { if (view?.selfConfirmed) setSelfTick(true) }, [view?.selfConfirmed])

  // ---- chặn quay lại / tải lại, theo dõi toàn màn hình, thời gian để yên ----
  useEffect(() => {
    history.pushState(null, '', location.href)
    const pop = () => history.pushState(null, '', location.href)
    const unload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    const fs = () => {
      if (document.fullscreenElement) { wasFs.current = true; setFsLost(false) } else if (wasFs.current) setFsLost(true)
    }
    window.addEventListener('popstate', pop)
    window.addEventListener('beforeunload', unload)
    document.addEventListener('fullscreenchange', fs)
    return () => {
      window.removeEventListener('popstate', pop)
      window.removeEventListener('beforeunload', unload)
      document.removeEventListener('fullscreenchange', fs)
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => undefined)
    }
  }, [])
  const touch = () => { lastAct.current = Date.now() }
  useEffect(() => {
    const h = setInterval(() => {
      if (ended.current) return
      const left = IDLE_SECONDS - Math.floor((Date.now() - lastAct.current) / 1000)
      setIdleLeft(left)
      if (left <= 0) {
        ended.current = true
        // Để yên quá lâu: huỷ phiên ở máy chủ (không lưu gì) rồi về danh sách
        onbSign.closeByEmployee(opened.employeeId).catch(() => undefined).finally(() => onClose('idle'))
      }
    }, 1000)
    return () => clearInterval(h)
  }, [opened.employeeId, onClose])
  useEffect(() => {
    if (step !== 'done') return
    const h = setInterval(() => setLeftDone((v) => v - 1), 1000)
    return () => clearInterval(h)
  }, [step])
  useEffect(() => { if (step === 'done' && leftDone <= 0) end('done') }, [step, leftDone, end])

  // ---- dữ liệu nhập tay ----
  const person = view?.person
  // Chỉ bắt điền ô mà các form sẽ ký dùng (vd bỏ đơn công đoàn thì không cần nghề nghiệp / trình độ / nơi sinh)
  const needs = new Set<string>(opened.purpose === 'reconfirm' ? (view?.reconfirmNeeds ?? ['Mst', 'NgheNghiep', 'TrinhDo', 'NoiSinh']) : forms.flatMap((f) => f.needs ?? []))
  const needMst = needs.has('Mst'), needJob = needs.has('NgheNghiep'), needDegree = needs.has('TrinhDo')
  const needBirth = !!person?.needBirthPlace && needs.has('NoiSinh')
  const jobVal = job === OTHER ? cleanText(jobOther) : job
  const degreeVal = degree === OTHER ? cleanText(degreeOther) : degree
  const required = opened.purpose === 'sign'
  const inRange = (s: string) => s.length >= 2 && s.length <= 100
  const errs = {
    mst: needMst && cleanText(mst) !== '' && !MST_RE.test(cleanText(mst)),
    job: needJob && (required ? !inRange(jobVal) : (jobVal !== '' && !inRange(jobVal))),
    degree: needDegree && (required ? !inRange(degreeVal) : (degreeVal !== '' && !inRange(degreeVal))),
    birth: needBirth && (required ? !inRange(cleanText(birth)) : (cleanText(birth) !== '' && !inRange(cleanText(birth)))),
  }
  const manualOk = !errs.mst && !errs.job && !errs.degree && !errs.birth
  const manual = useMemo<OnbManual>(() => ({
    mst: needMst ? cleanText(mst) || null : null, ngheNghiep: needJob ? jobVal || null : null, trinhDo: needDegree ? degreeVal || null : null, noiSinh: needBirth ? cleanText(birth) || null : null,
  }), [mst, jobVal, degreeVal, birth, needMst, needJob, needDegree, needBirth])
  const next = () => { touch(); setIdx((i) => Math.min(i + 1, flow.length - 1)) }

  // ---- thao tác ----
  const confirmInfo = useMutation({ mutationFn: () => onbSign.confirmInfo(session), onSuccess: next, onError: fail })
  const wrong = useMutation({ mutationFn: () => onbSign.wrongInfo(session, cleanText(wrongNote) || null), onSuccess: () => end('wrong'), onError: fail })
  const doSign = useMutation({
    mutationFn: (v: { png: string; strokes: number }) => onbSign.sign(session, { signaturePng: v.png, strokes: v.strokes, agreedAll: agreed, manual, viewed: forms.map((f) => ({ templateId: f.templateId, sha256: f.sha256 })), formCodes: forms.map((f) => f.formCode) }),
    onSuccess: next, onError: fail,
  })
  const doReconfirm = useMutation({ mutationFn: () => onbSign.reconfirm(session, manual), onSuccess: next, onError: fail })
  const doConsent = useMutation({ mutationFn: () => onbSign.consent(session, agreed), onSuccess: next, onError: fail })
  const items = view?.pendingItems ?? []
  const keyOf = (i: { sheet: string; itemKey: string }) => `${i.sheet}:${i.itemKey}`
  const sel = picked ?? items.map(keyOf)
  const doReceive = useMutation({ mutationFn: () => onbSign.receive(session, sel), onSuccess: next, onError: fail })
  const doExit = useMutation({
    mutationFn: () => onbSign.exit(session, pwd),
    onSuccess: () => { setExitOpen(false); end('exit') },
    onError: async (e) => { const { code, text } = await onbErrorText(t, e); if (SESSION_LOST.has(code)) { end('lost'); return } setPwdErr(text) },
  })

  const refFlowSteps = flow.map((s) => ({ title: t(`onb.step.${s}`) }))

  const infoRows = person ? [
    [t('onb.info.code'), person.employeeId], [t('onb.info.dept'), person.department], [t('onb.info.position'), person.position], [t('onb.info.factory'), person.factory],
    [t('onb.info.dob'), person.dob], [t('onb.info.gender'), person.gender], [t('onb.info.id'), person.idMasked], [t('onb.info.issueDate'), person.issueDate],
    [t('onb.info.issuePlace'), person.issuePlace], [t('onb.info.address'), person.address], [t('onb.info.birthPlace'), person.birthPlace], [t('onb.info.startDate'), person.startDate],
  ] as const : []

  const formsBlock = (
    <div>
      {forms.length === 0 ? <Alert type="warning" showIcon message={t('onb.err.no_templates')} /> : (
        <Space direction="vertical" size={10} style={{ width: '100%' }}>
          {forms.map((f) => (
            <div key={f.formCode} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', border: '1px solid var(--ant-color-border, #d9d9d9)', borderRadius: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ ...big, fontWeight: 600 }}>{f.name}</div>
                <div className="cell-muted" style={{ fontSize: 14 }}>{t('onb.version', { v: f.version })}{f.formCode === SIGN_FORM_QUESTION_TAX ? ` · ${t('onb.taxNote')}` : ''}</div>
              </div>
              {isViewed(f) && <Tag color="green" style={{ margin: 0 }}>{t('onb.viewed')}</Tag>}
              <Button size="large" icon={<EyeOutlined />} onClick={() => { touch(); setPreview({ code: f.formCode, name: f.name }) }}>{t('onb.view')}</Button>
            </div>
          ))}
        </Space>
      )}
      {!allViewed && forms.length > 0 && <Alert type="info" showIcon style={{ marginTop: 14 }} message={t('onb.viewAllFirst')} />}
      <Checkbox checked={agreed && allViewed} onChange={(e) => { touch(); setAgreed(e.target.checked) }} style={{ ...big, marginTop: 18, alignItems: 'flex-start' }} disabled={forms.length === 0 || !allViewed}>
        {opened.purpose === 'sign' ? t('onb.agreeAll') : t('onb.agreeNew')}
      </Checkbox>
    </div>
  )

  const manualBlock = (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      {!required && <Alert type="info" showIcon message={t('onb.manualKeep')} />}
      {required && optionalForms.length > 0 && (
        <div>
          <div style={{ ...big, fontWeight: 600, marginBottom: 6 }}>{t('onb.pickOptionalForms')}</div>
          <Space direction="vertical" size={8}>
            {optionalForms.map((f) => (
              <Checkbox key={f.formCode} style={big} checked={!skip.includes(f.formCode)} onChange={(e) => { touch(); setAgreed(false); setSkip((s) => (e.target.checked ? s.filter((c) => c !== f.formCode) : [...s, f.formCode])) }}>{f.name}</Checkbox>
            ))}
          </Space>
          <div className="cell-muted" style={{ marginTop: 4 }}>{t('onb.optionalHint')}</div>
        </div>
      )}
      {needMst && <div>
        <div style={{ ...big, fontWeight: 600, marginBottom: 6 }}>{t('onb.mst')}</div>
        <Input size="large" value={mst} onChange={(e) => { touch(); setMst(e.target.value) }} placeholder={person?.defaultMstMasked} status={errs.mst ? 'error' : undefined} inputMode="numeric" maxLength={14} style={{ maxWidth: 360 }} />
        <div className={errs.mst ? '' : 'cell-muted'} style={{ marginTop: 4, color: errs.mst ? '#dc2626' : undefined }}>{errs.mst ? t('onb.mstBad') : t('onb.mstHint')}</div>
      </div>}
      {needJob && <div>
        <div style={{ ...big, fontWeight: 600, marginBottom: 6 }}>{t('onb.job')}</div>
        <Radio.Group buttonStyle="solid" size="large" value={job} onChange={(e) => { touch(); setJob(e.target.value) }}>
          {JOBS.map((j) => <Radio.Button key={j} value={j}>{j}</Radio.Button>)}
          <Radio.Button value={OTHER}>{t('onb.other')}</Radio.Button>
        </Radio.Group>
        {job === OTHER && <Input size="large" style={{ marginTop: 8, maxWidth: 420 }} value={jobOther} maxLength={100} onChange={(e) => { touch(); setJobOther(e.target.value) }} placeholder={t('onb.otherHint')} />}
        {errs.job && (job === OTHER || required) && <div style={{ color: '#dc2626', marginTop: 4 }}>{t('onb.pickOrType')}</div>}
      </div>}
      {needDegree && <div>
        <div style={{ ...big, fontWeight: 600, marginBottom: 6 }}>{t('onb.degree')}</div>
        <Radio.Group buttonStyle="solid" size="large" value={degree} onChange={(e) => { touch(); setDegree(e.target.value) }}>
          {DEGREES.map((d) => <Radio.Button key={d} value={d}>{d}</Radio.Button>)}
          <Radio.Button value={OTHER}>{t('onb.other')}</Radio.Button>
        </Radio.Group>
        {degree === OTHER && <Input size="large" style={{ marginTop: 8, maxWidth: 420 }} value={degreeOther} maxLength={100} onChange={(e) => { touch(); setDegreeOther(e.target.value) }} placeholder={t('onb.otherHint')} />}
        {errs.degree && (degree === OTHER || required) && <div style={{ color: '#dc2626', marginTop: 4 }}>{t('onb.pickOrType')}</div>}
      </div>}
      {needBirth && (
        <div>
          <div style={{ ...big, fontWeight: 600, marginBottom: 6 }}>{t('onb.birthPlace')}</div>
          <Input size="large" value={birth} maxLength={100} onChange={(e) => { touch(); setBirth(e.target.value) }} status={errs.birth && required ? 'error' : undefined} style={{ maxWidth: 520 }} />
        </div>
      )}
    </Space>
  )

  let body: React.ReactNode
  if (q.isLoading || !view) {
    body = q.error ? <Result status="error" title={t('onb.err.session_failed')} extra={<Button size="large" onClick={() => end('lost')}>{t('onb.backToList')}</Button>} /> : <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
  } else if (step === 'confirm') {
    body = (
      <div>
        <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginBottom: 20, flexWrap: 'wrap' }}>
          <UserAvatar name={person!.fullName} src={row.photoUrl} size={132} />
          <div>
            <div style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.2 }}>{person!.fullName}</div>
            <div className="cell-muted" style={{ fontSize: 18 }}>{t(`onb.purpose.${opened.purpose}`)}</div>
          </div>
        </div>
        <Descriptions bordered column={{ xs: 1, md: 2 }} size="middle" styles={{ label: { fontSize: 16, width: 170 }, content: { fontSize: 18 } }}
          items={infoRows.map(([label, v], i) => ({ key: i, label, children: v || '—' }))} />
        <Checkbox checked={selfTick} onChange={(e) => { touch(); setSelfTick(e.target.checked) }} style={{ ...big, marginTop: 22 }}>{t('onb.iAm', { name: person!.fullName })}</Checkbox>
        <Space size="middle" style={{ marginTop: 22 }} wrap>
          <Button type="primary" size="large" style={{ minWidth: 200, height: 52, fontSize: 18 }} disabled={!selfTick} loading={confirmInfo.isPending} onClick={() => confirmInfo.mutate()}>{t('onb.next')}</Button>
          <Button size="large" danger style={{ height: 52, fontSize: 18 }} icon={<WarningOutlined />} onClick={() => { touch(); setWrongOpen(true) }}>{t('onb.wrongInfo')}</Button>
        </Space>
      </div>
    )
  } else if (step === 'manual') {
    body = (
      <div>
        {manualBlock}
        <Space size="middle" style={{ marginTop: 26 }}>
          {opened.purpose === 'reconfirm'
            ? <Button type="primary" size="large" style={{ minWidth: 200, height: 52, fontSize: 18 }} disabled={!manualOk} loading={doReconfirm.isPending} onClick={() => doReconfirm.mutate()}>{t('onb.submit')}</Button>
            : <Button type="primary" size="large" style={{ minWidth: 200, height: 52, fontSize: 18 }} disabled={!manualOk} onClick={next}>{t('onb.next')}</Button>}
        </Space>
      </div>
    )
  } else if (step === 'forms') {
    body = (
      <div>
        {formsBlock}
        <Space size="middle" style={{ marginTop: 22 }}>
          {opened.purpose === 'consent'
            ? <Button type="primary" size="large" style={{ minWidth: 200, height: 52, fontSize: 18 }} disabled={!agreed || !allViewed || (forms.length === 0)} loading={doConsent.isPending} onClick={() => doConsent.mutate()}>{t('onb.agreeBtn')}</Button>
            : <Button type="primary" size="large" style={{ minWidth: 200, height: 52, fontSize: 18 }} disabled={!agreed || !allViewed || (forms.length === 0)} onClick={next}>{t('onb.next')}</Button>}
        </Space>
      </div>
    )
  } else if (step === 'sign') {
    body = (
      <div>
        <div style={{ ...big, marginBottom: 12 }}>{t('onb.signHere')}</div>
        <SignaturePad busy={doSign.isPending} onConfirm={(png, strokes) => { touch(); doSign.mutate({ png, strokes }) }} />
        <div className="cell-muted" style={{ marginTop: 10 }}>{t('onb.signNote')}</div>
      </div>
    )
  } else if (step === 'receive') {
    body = (
      <div>
        {items.length === 0 ? <Empty description={t('onb.noItems')} /> : (
          <Checkbox.Group value={sel} onChange={(v) => { touch(); setPicked(v as string[]) }} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {items.map((i) => <Checkbox key={keyOf(i)} value={keyOf(i)} style={big}>{i.itemLabel}{i.note ? <span className="cell-muted"> · {i.note}</span> : null}</Checkbox>)}
          </Checkbox.Group>
        )}
        <Button type="primary" size="large" style={{ marginTop: 22, minWidth: 220, height: 52, fontSize: 18 }} disabled={sel.length === 0} loading={doReceive.isPending} onClick={() => doReceive.mutate()}>{t('onb.receiveBtn')}</Button>
      </div>
    )
  } else {
    body = (
      <Result icon={<CheckCircleFilled style={{ color: '#16a34a' }} />} title={<span style={{ fontSize: 30 }}>{t(`onb.done.${opened.purpose}`)}</span>}
        subTitle={<span style={{ fontSize: 18 }}>{t('onb.returnTablet')} {t('onb.autoBack', { n: Math.max(0, leftDone) })}</span>}
        extra={<Button size="large" type="primary" onClick={() => end('done')}>{t('onb.backToList')}</Button>} />
    )
  }

  const node = (
    <div role="dialog" aria-modal="true" onPointerDown={touch} onKeyDown={touch} onTouchStart={touch}
      style={{ position: 'fixed', inset: 0, zIndex: 900, background: 'var(--ant-color-bg-layout, #f5f5f5)', overflowY: 'auto', WebkitOverflowScrolling: 'touch', fontSize: 18 }}>
      <div style={{ position: 'sticky', top: 0, zIndex: 2, background: 'var(--ant-color-bg-container, #fff)', borderBottom: '1px solid var(--ant-color-border-secondary, #eee)', padding: '12px 24px', display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>{step !== 'done' && <Steps current={idx} size="small" items={refFlowSteps} />}</div>
        <Button icon={<LogoutOutlined />} onClick={() => { touch(); setPwd(''); setPwdErr(''); setExitOpen(true) }}>{t('onb.exit')}</Button>
      </div>
      {idleLeft <= IDLE_WARN_SECONDS && step !== 'done' && <Alert banner type="warning" showIcon message={t('onb.idleWarn', { n: Math.max(0, idleLeft) })} />}
      {fsLost && (
        <Alert banner type="error" showIcon message={t('onb.fsLost')}
          action={<Button size="small" type="primary" icon={<FullscreenOutlined />} onClick={() => { touch(); document.documentElement.requestFullscreen?.().catch(() => undefined) }}>{t('onb.fsBack')}</Button>} />
      )}
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '28px 24px 60px' }}>
        <Typography.Title level={3} style={{ marginTop: 0 }}>{t(`onb.purpose.${opened.purpose}`)}</Typography.Title>
        {body}
      </div>

      <OnbHtmlPreview open={!!preview} title={preview?.name ?? ''} onClose={() => setPreview(null)}
        note={preview?.code === SIGN_FORM_QUESTION_TAX ? t('onb.taxNote') : undefined}
        load={() => onbSign.preview(session, preview!.code, opened.purpose === 'sign' ? manual : null).then((html) => { void qc.invalidateQueries({ queryKey: ['onb', 'session', opened.sessionId] }); return html })} />

      <Modal open={wrongOpen} title={t('onb.wrongTitle')} onCancel={() => setWrongOpen(false)} okText={t('onb.wrongConfirm')} cancelText={t('onb.cancel')} okButtonProps={{ danger: true, loading: wrong.isPending }} onOk={() => wrong.mutate()} centered>
        <p>{t('onb.wrongHint')}</p>
        <Input.TextArea rows={3} maxLength={300} showCount value={wrongNote} onChange={(e) => setWrongNote(e.target.value)} placeholder={t('onb.wrongNote')} />
      </Modal>

      <Modal open={exitOpen} title={t('onb.exitTitle')} onCancel={() => setExitOpen(false)} okText={t('onb.exitConfirm')} cancelText={t('onb.cancel')} okButtonProps={{ danger: true, loading: doExit.isPending, disabled: pwd === '' }} onOk={() => doExit.mutate()} centered>
        <p>{t('onb.exitHint')}</p>
        <Input.Password size="large" autoFocus value={pwd} onChange={(e) => { setPwd(e.target.value); setPwdErr('') }} onPressEnter={() => pwd && doExit.mutate()} placeholder={t('onb.password')} autoComplete="off" />
        {pwdErr && <div style={{ color: '#dc2626', marginTop: 8 }}>{pwdErr}</div>}
      </Modal>
    </div>
  )
  return createPortal(node, document.body)
}
