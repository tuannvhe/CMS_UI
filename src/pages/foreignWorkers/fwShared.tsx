import { useRef, useState, type ReactNode } from 'react'
import { Button, Image, Spin, Tag, Tooltip, type ButtonProps } from 'antd'
import { CheckCircleFilled, ClockCircleOutlined, CloudUploadOutlined, DownloadOutlined, ExclamationCircleFilled, FilePdfOutlined, PrinterOutlined, RightCircleFilled, RightOutlined, UploadOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { apiError } from '../../api/healthLeave'
import type { FwAlert, FwApi, FwEntry, FwFile, FwFileKind, FwStage } from '../../api/foreignWorkers'

export const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf'
export const GATES = ['Nội Bài', 'Cát Bi', 'Tân Sơn Nhất', 'Hữu Nghị', 'Móng Cái', 'Lào Cai'].map((v) => ({ value: v }))
export const DATE = 'DD/MM/YYYY'
export const fmt = (v?: string | null) => (v ? dayjs(v).format(DATE) : '')
export const day = (v?: string | null) => (v ? dayjs(v) : null)
export const iso = (v?: Dayjs | null) => v?.format('YYYY-MM-DD') ?? null

const STAGE_COLOR: Record<FwStage, string> = { request: 'default', letter: 'blue', flight: 'geekblue', review: 'orange', active: 'green', out: 'default', cancelled: 'default' }
export const isComing = (e: FwEntry) => ['request', 'letter', 'flight'].includes(e.stage)
/** Đã về nước, visa còn hạn và chưa có lượt nào mới hơn: mở được lượt nhập cảnh lại. */
export const canReenter = (e: FwEntry) => e.stage === 'out' && e.latest && !!e.visaTo && !dayjs(e.visaTo).isBefore(dayjs(), 'day')
export const isInside = (e: FwEntry) => ['review', 'active'].includes(e.stage)

export function StageTag({ entry: { stage, returnNote } }: { entry: FwEntry }) {
  const { t } = useTranslation()
  if (stage === 'review' && returnNote) return <Tag color="red" style={{ marginInlineEnd: 0 }}>{t('fw.log.return')}</Tag>
  return <Tag color={STAGE_COLOR[stage]} style={{ marginInlineEnd: 0, ...(stage === 'active' ? { color: 'var(--fw-ok)', background: 'var(--fw-ok-bg)' } : {}) }}>{t(`fw.stage.${stage}`)}</Tag>
}

/** Lần vào thứ mấy, chỉ hiện từ lần 2. */
export function TripTag({ entry }: { entry: FwEntry }) {
  const { t } = useTranslation()
  return entry.trip > 1 ? <Tag color="blue" style={{ marginInline: '6px 0' }}>{t('fw.trip', { n: entry.trip })}</Tag> : null
}

export type FwStep = 'info' | 'letter' | 'flight' | 'arrival' | 'residence' | 'leave'
/** tone: do = người đang xem phải làm · late = phải làm, đã trễ · wait = chờ bên kia hoặc chờ đến ngày · ok = xong */
export interface FwNext { step: FwStep; text: string; tone: 'do' | 'late' | 'wait' | 'ok' }

/** Việc tiếp theo của một hồ sơ, theo người đang xem. Danh sách, thẻ và hồ sơ đều dùng chung hàm này nên luôn nói cùng một điều. */
export function nextOf(e: FwEntry, isHr: boolean): FwNext {
  const has = (a: FwAlert) => e.alerts.includes(a)
  const r = (step: FwStep, text: string, tone: FwNext['tone']): FwNext => ({ step, text, tone })
  if (e.stage === 'out' || e.stage === 'cancelled') return r('leave', e.stage, 'ok')
  if (e.stage === 'request' && e.visaKind === 'DN1') return isHr ? r('letter', 'sendLetter', 'do') : r('letter', 'waitLetter', 'wait')
  if (isComing(e)) {
    const step: FwStep = e.stage === 'flight' ? 'arrival' : 'flight'
    if (has('no_entry')) return isHr ? r(step, 'askArrival', 'late') : r('arrival', 'addArrival', 'late')
    if (step === 'flight') return isHr ? r(step, 'waitFlight', 'wait') : r(step, 'addFlight', 'do')
    if (e.flightDate && dayjs(e.flightDate).isAfter(dayjs(), 'day')) return r(step, 'waitDay', 'wait')
    return isHr ? r(step, 'waitArrival', 'wait') : r(step, 'addArrival', 'do')
  }
  if (has('visa_over')) return r('leave', 'overdue', 'late')
  if (e.stage === 'review') {
    if (e.returnNote) return isHr ? r('arrival', 'waitFix', 'wait') : r('arrival', 'fix', 'do')
    if (isHr) return r('arrival', 'confirm', 'do')
  }
  if (!e.resAt) return isHr ? r('residence', has('res_late') ? 'askResidence' : 'waitResidence', has('res_late') ? 'late' : 'wait') : r('residence', 'addResidence', has('res_late') ? 'late' : 'do')
  if (e.stage === 'review') return r('arrival', 'waitConfirm', 'wait')
  if (isHr && !e.resConfirmedAt) return r('residence', 'confirmResidence', 'do')
  if (has('res_over')) return r('residence', isHr ? 'askResExtend' : 'extendRes', 'late')
  if (has('visa_soon')) return r('leave', 'extend', 'do')
  if (has('res_soon') && e.resConfirmedAt) return isHr ? r('residence', 'waitResExtend', 'wait') : r('residence', 'extendRes', 'do')
  return e.resConfirmedAt ? r('leave', 'ok', 'ok') : r('residence', 'waitResidenceOk', 'wait')
}
export const needsAction = (e: FwEntry, isHr: boolean) => ['do', 'late'].includes(nextOf(e, isHr).tone)

const NEXT_ICON = { do: <RightCircleFilled />, late: <ExclamationCircleFilled />, wait: <ClockCircleOutlined />, ok: <CheckCircleFilled /> }
export function NextLine({ entry, isHr }: { entry: FwEntry; isHr: boolean }) {
  const { t } = useTranslation()
  const n = nextOf(entry, isHr)
  return <span className={`fw-next ${n.tone}`}>{NEXT_ICON[n.tone]}<span>{t(`fw.todo.${n.text}`)}</span></span>
}

/** Ô "Việc tiếp theo" trong bảng: việc của người đang xem là một nút (bấm nút hay bấm dòng đều mở đúng bước), việc của bên kia chỉ là chữ. */
export function NextAction({ entry, isHr }: { entry: FwEntry; isHr: boolean }) {
  const { t } = useTranslation()
  const n = nextOf(entry, isHr)
  if (n.tone !== 'do' && n.tone !== 'late') return <NextLine entry={entry} isHr={isHr} />
  return <button type="button" className={`fw-todo ${n.tone}`}><span>{t(`fw.todo.${n.text}`)}</span><RightOutlined /></button>
}

/** Ngày hết hạn và số ngày còn lại. kind: due = hạn được ở (visa), res = hạn đăng ký tạm trú. */
export function DueText({ entry, kind = 'due' }: { entry: FwEntry; kind?: 'due' | 'res' }) {
  const { t } = useTranslation()
  const date = kind === 'res' ? entry.resTo : entry.dueDate
  if (!date) return null
  const n = kind === 'res' ? entry.resRemainDays : entry.remainDays
  const soon = entry.alerts.includes(kind === 'res' ? 'res_soon' : 'visa_soon')
  return (
    <span>
      <b>{fmt(date)}</b>
      {n !== null && <span className={`fw-left${n < 0 ? ' over' : soon ? ' soon' : ''}`}>{n < 0 ? t('fw.over', { n: -n }) : t('fw.remain', { n })}</span>}
    </span>
  )
}

/** Lời báo lỗi theo mã máy chủ trả về; tên ô / loại ảnh / ngày trong detail được dịch cho dễ hiểu. */
export function errorText(t: TFunction, e: unknown): string {
  const { code, detail } = apiError(e)
  const FIELD: Record<string, string> = {
    fullName: 'name', dob: 'dob', passportNo: 'passportNo', passportExpiry: 'passportExpiry', visaKind: 'visaKind', planDate: 'planDate', planGate: 'planGate', planExitDate: 'planExit', flightDate: 'flightDate', flightTime: 'flightTime', contractorId: 'contractor',
    entryDate: 'entryDate', visaTo: 'visaTo', visaFrom: 'visaFrom', permittedTo: 'permittedTo', resAddress: 'resAddress', resTo: 'resTo', newTo: 'extendTo', exitDate: 'exitDate', name: 'ctrName', username: 'username', email: 'email', note: 'sendBackNote',
  }
  const shown = code === 'missing_file' ? t(`fw.file.${detail}`, { defaultValue: detail }) : code === 'extend_limit' ? fmt(detail) : FIELD[detail] ? t(`fw.${FIELD[detail]}`) : detail
  return t(`fw.err.${code}`, { detail: shown, defaultValue: t('fw.err.generic') })
}

export function PickFile({ onPick, multiple, children, accept = ACCEPT, ...rest }: { onPick: (files: File[]) => void; multiple?: boolean; children: ReactNode; accept?: string } & Omit<ButtonProps, 'onClick'>) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <input ref={ref} type="file" hidden style={{ display: 'none' }} accept={accept} multiple={multiple} onChange={(e) => { const list = [...(e.target.files ?? [])]; e.target.value = ''; if (list.length) onPick(list) }} />
      <Button icon={<UploadOutlined />} {...rest} onClick={() => ref.current?.click()}>{children}</Button>
    </>
  )
}

/** In một ảnh: mở cửa sổ chỉ có ảnh rồi gọi lệnh in của trình duyệt (PDF thì mở thẳng, in từ trình xem PDF). */
function printImage(url: string) {
  const w = window.open('', '_blank', 'width=900,height=700')
  if (!w) return
  const img = w.document.createElement('img')
  img.style.maxWidth = '100%'
  img.onload = () => { w.focus(); w.print() }
  img.src = new URL(url, window.location.origin).href
  w.document.body.appendChild(img)
}

/** Ô nét đứt lớn: bấm để chọn hoặc kéo file vào. */
export function DropBox({ onPick, multiple, busy, label }: { onPick: (files: File[]) => void; multiple?: boolean; busy?: boolean; label: ReactNode }) {
  const ref = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const send = (list: FileList | null) => { const a = [...(list ?? [])]; if (a.length && !busy) onPick(multiple ? a : a.slice(0, 1)) }
  return (
    <>
      <input ref={ref} type="file" hidden style={{ display: 'none' }} accept={ACCEPT} multiple={multiple} onChange={(e) => { send(e.target.files); e.target.value = '' }} />
      <button type="button" className={`fw-drop${over ? ' over' : ''}`} disabled={busy} onClick={() => ref.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); send(e.dataTransfer.files) }}>
        {busy ? <Spin /> : <CloudUploadOutlined />}<span>{label}</span>
      </button>
    </>
  )
}

/** Một loại giấy tờ: chưa có thì cả khung là nút tải lên; có rồi thì bấm ảnh để phóng to, kèm thay / tải về / in. */
export function FileCard({ api, entry, kind, onUpload, busy }: { api: FwApi; entry: FwEntry; kind: FwFileKind; onUpload?: (f: File) => void; busy?: boolean }) {
  const { t } = useTranslation()
  const f: FwFile | undefined = [...entry.files].reverse().find((x) => x.kind === kind)
  const name = t(`fw.file.${kind}`)
  return (
    <div className="fw-file">
      <div className="fw-file-name">{name}</div>
      {!f ? (onUpload ? <DropBox busy={busy} onPick={([x]) => onUpload(x)} label={t('fw.drop')} /> : <div className="fw-file-box cell-muted">{t('fw.noFile')}</div>) : (
        <>
          <div className="fw-file-box">
            {f.pdf ? <Button type="link" icon={<FilePdfOutlined />} href={api.fileUrl(f)} target="_blank" rel="noopener">{t('fw.openPdf')}</Button> : <Image src={api.fileUrl(f)} alt={`${name} ${entry.fullName}`} />}
          </div>
          <div className="fw-file-act">
            {onUpload && <PickFile loading={busy} onPick={([x]) => onUpload(x)}>{t('fw.replace')}</PickFile>}
            <Tooltip title={t('fw.download')}><Button aria-label={`${t('fw.download')} ${name}`} icon={<DownloadOutlined />} href={api.fileUrl(f, true)} /></Tooltip>
            {!f.pdf && <Tooltip title={t('fw.print')}><Button aria-label={`${t('fw.print')} ${name}`} icon={<PrinterOutlined />} onClick={() => printImage(api.fileUrl(f))} /></Tooltip>}
          </div>
        </>
      )}
    </div>
  )
}
