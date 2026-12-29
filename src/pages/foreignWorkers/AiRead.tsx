import { useEffect, useRef } from 'react'
import { Button, Spin } from 'antd'
import { RobotOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { FwApi, FwEntry, FwFileKind, FwRead } from '../../api/foreignWorkers'

const POLL = 3000
const again = (r?: FwRead) => (r?.state === 'reading' ? POLL : false)
const fresh = (r?: FwRead) => (r?.state === 'done' ? Infinity : 0)

/** AI trên máy chủ đọc ảnh đã lưu của hồ sơ. Đọc chạy nền nên hỏi lại mỗi vài giây tới khi xong. */
export function useSavedRead(api: FwApi, entry: FwEntry, kind: FwFileKind, enabled = true) {
  const file = [...entry.files].reverse().find((f) => f.kind === kind)
  return useQuery({
    queryKey: ['fw-read', api.base, file?.id], queryFn: () => api.readFile(file!.id), enabled: enabled && !!file, retry: false,
    refetchInterval: (q) => again(q.state.data), staleTime: (q) => fresh(q.state.data),
  }).data
}

/** Như trên cho tệp vừa chọn, chưa lưu. */
export function usePickedRead(api: FwApi, kind: FwFileKind, file: File | null) {
  const id = file && `${file.name}|${file.size}|${file.lastModified}`
  const key = useQuery({ queryKey: ['fw-read', api.base, kind, id], queryFn: () => api.startRead(kind, file!), enabled: !!file, retry: false, staleTime: Infinity }).data
  return useQuery({
    queryKey: ['fw-read', api.base, 'key', key], queryFn: () => api.readResult(key!), enabled: !!file && !!key, retry: false,
    refetchInterval: (q) => again(q.state.data), staleTime: (q) => fresh(q.state.data),
  }).data
}

/** from: tên ô trong kết quả AI. get / set: giá trị đang có trên form, ngày ở dạng yyyy-MM-dd. auto = được tự điền khi ô trống; soft = giá trị đang có chỉ là ngày dự kiến, được thay. */
export interface AiField { from: string; label: string; get: () => string | null | undefined; set: (v: string) => void; show?: (v: string) => string; auto?: boolean; soft?: () => boolean }
const plain = (v?: string | null) => (v ?? '').toUpperCase().replace(/[\s.,-]/g, '')

/** Ô nào đã có giá trị mà AI đọc trên ảnh ra khác. */
export const aiDiffs = (read: FwRead | undefined, fields: AiField[]) =>
  read?.state !== 'done' ? [] : fields.filter((f) => f.get() && read.fields[f.from] && plain(f.get()) !== plain(read.fields[f.from]))

/**
 * Điền sẵn những ô còn trống bằng kết quả AI đọc, và chỉ ra ô nào đang KHÁC với giấy tờ (cả khi nhân sự đối chiếu) để bấm "Dùng".
 * Không bao giờ tự đè lên chỗ người dùng đã gõ. AI tắt hoặc chưa cài thì không hiện gì.
 */
export function AiFill({ read, fields }: { read?: FwRead; fields: AiField[] }) {
  const { t } = useTranslation()
  const mine = useRef(new Map<string, string>())   // giá trị do AI điền: người dùng chưa sửa thì ảnh mới được điền lại
  useEffect(() => {
    if (read?.state !== 'done') return
    for (const f of fields) {
      const v = read.fields[f.from]
      const now = f.get()
      if (v && f.auto && (!now || now === mine.current.get(f.from) || f.soft?.())) { f.set(v); mine.current.set(f.from, v) }
    }
  }, [read])   // eslint-disable-line react-hooks/exhaustive-deps
  if (!read || read.state === 'off') return null
  if (read.state === 'reading') return <p className="fw-ai" role="status"><Spin size="small" /><span>{t('fw.ai.reading')}</span></p>
  const got = fields.filter((f) => read.fields[f.from])
  if (got.length === 0) return <p className="fw-ai"><RobotOutlined /><span>{t('fw.ai.none')}</span></p>
  const differ = got.filter((f) => plain(f.get()) !== plain(read.fields[f.from]))
  const same = got.filter((f) => !differ.includes(f))
  const missed = fields.filter((f) => !read.fields[f.from])
  const names = (l: AiField[]) => ({ list: l.map((f) => f.label).join(', ') })
  const unsure = fields.filter((f) => read.unsure?.includes(f.from))
  return (
    <div className={`fw-ai${differ.length ? ' differ' : ''}`} role="status">
      <RobotOutlined />
      <div>
        {differ.length === 0 ? t('fw.ai.ok', names(got)) : t('fw.ai.differ')}
        {differ.map((f) => {
          const v = read.fields[f.from]!
          return <div key={f.from} className="fw-ai-row"><span>{f.label}: <b>{f.show ? f.show(v) : v}</b></span><Button size="small" onClick={() => { f.set(v); mine.current.set(f.from, v) }}>{t('fw.ai.use')}</Button></div>
        })}
        {differ.length > 0 && same.length > 0 && <div>{t('fw.ai.same', names(same))}</div>}
        {missed.length > 0 && <div className="cell-muted">{t('fw.ai.missed', names(missed))}</div>}
        {unsure.length > 0 && <div className="fw-warn">{t('fw.ai.unsure', names(unsure))}</div>}
      </div>
    </div>
  )
}
