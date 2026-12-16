import { cloneElement, useMemo, useState, type ReactElement } from 'react'
import { AutoComplete, Input, Modal, Segmented, Select, message } from 'antd'
import { SearchOutlined, ShopOutlined, TeamOutlined, UserOutlined } from '@ant-design/icons'
import { AppModal } from '../../components/AppModal'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useDebouncedValue } from '../../hooks/useDebounce'
import { idCards } from '../../api/idCards'

const key = (s: string) => s.normalize('NFC').trim().toLowerCase()
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()
/** NCC cố định (user 14/12/2026). NCC mới chọn "NCC" trong hộp bên dưới thì lưu cùng thẻ và tự vào danh sách (lấy từ các thẻ đã lưu có người giới thiệu không kèm mã NV). */
const SUPPLIERS = ['Kang Nam', 'Him Lam', 'Top Group', 'T&T', 'Hà Gia Phát', 'A Nam', 'SKT', 'Saram', 'Minh An']

/**
 * Ô "Người giới thiệu / NCC": bấm vào ô là mở hộp nhỏ chọn 1 trong 2:
 *  - NCC: chọn trong danh sách NCC hoặc gõ tên mới (tên mới tự vào danh sách sau khi lưu thẻ), không có mã NV;
 *  - Nhân viên: nhập tên + mã NV người giới thiệu (KHÔNG vào danh sách NCC).
 */
export default function ReferrerPicker({ value, code, onChange, onCode, children, ...rest }: {
  value?: string; code?: string; onChange?: (name: string) => void; onCode?: (code: string) => void
  children?: ReactElement; variant?: 'borderless' | 'underlined' | 'outlined'; size?: 'small' | 'middle'; style?: React.CSSProperties; className?: string
}) {
  const { t } = useTranslation()
  const options = useMemo(() => SUPPLIERS.map((v) => ({ value: v })), [])
  const [checking, setChecking] = useState(false)
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<'ncc' | 'emp'>('ncc')
  const [name, setName] = useState('')
  const [empCode, setEmpCode] = useState('')
  const [eq, setEq] = useState('')
  const deq = useDebouncedValue(eq.trim())
  const emps = useQuery({ queryKey: ['id-cards', 'referrer-emps', deq], queryFn: () => idCards.referrerEmployees(deq), enabled: open && kind === 'emp' && deq.length >= 2, staleTime: 60_000 })

  const show = () => { setKind(code?.trim() ? 'emp' : 'ncc'); setName(value ?? ''); setEmpCode(code ?? ''); setEq(''); setOpen(true) }
  const apply = () => {
    const n = name.trim()
    onChange?.(n); onCode?.(kind === 'emp' && n ? empCode.trim().toUpperCase() : '')
    setOpen(false)
  }
  const ok = async () => {
    const n = name.trim()
    // NCC gõ tay mà tên trùng một nhân viên trong hệ thống: cảnh báo để chuyển sang chọn người giới thiệu (hoặc vẫn giữ là NCC)
    if (kind === 'ncc' && n && !SUPPLIERS.some((s) => key(s) === key(n))) {
      setChecking(true)
      const hits = await idCards.referrerEmployees(n).catch(() => { message.warning(t('idc.ref.lookupFail')); return [] })
      setChecking(false)
      if (hits.length > 0) {
        Modal.confirm({
          centered: true, title: t('idc.ref.warnTitle'), width: 420,
          content: <div>{t('idc.ref.warnBody', { name: n })}<div style={{ marginTop: 6, fontWeight: 600 }}>{t('idc.ref.warnCount', { n: hits.length >= 200 ? '200+' : hits.length })}</div><ul style={{ margin: '4px 0 0', paddingLeft: 18, maxHeight: 220, overflowY: 'auto' }}>{hits.map((e) => <li key={e.code}>{e.name} · {e.code}</li>)}</ul></div>,
          okText: t('idc.ref.toEmp'), cancelText: t('idc.ref.keepNcc'),
          onOk: () => { setKind('emp'); setEq(n) },
          onCancel: apply,
        })
        return
      }
    }
    apply()
  }
  const canOk = kind === 'ncc' || !name.trim() || !!empCode.trim()   // chọn nhân viên thì có cả tên và mã
  const trigger = children
    ? cloneElement(children, { readOnly: true, value: value ?? '', onClick: show, style: { cursor: 'pointer', ...(children.props as { style?: object }).style } } as object)
    : <Input {...rest} readOnly value={value ?? ''} placeholder={t('idc.ref.placeholder')} onClick={show} style={{ cursor: 'pointer', ...rest.style }} />
  return (
    <>
      {trigger}
      <AppModal open={open} onClose={() => setOpen(false)} size="sm" icon={<TeamOutlined />} title={t('idc.ref.title')} subtitle={kind === 'ncc' ? t('idc.ref.nccHint') : t('idc.ref.empHintLong')}
        onOk={ok} okText={t('idc.ref.ok')} cancelText={t('idc.cancel')} okDisabled={!canOk} okLoading={checking}>
        <div style={{ display: 'grid', gap: 16 }}>
          <Segmented block value={kind} onChange={(v) => setKind(v as 'ncc' | 'emp')}
            options={[{ value: 'ncc', icon: <ShopOutlined />, label: t('idc.ref.asNcc') }, { value: 'emp', icon: <UserOutlined />, label: t('idc.ref.asEmp') }]} />
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>{kind === 'ncc' ? t('idc.ref.nccLabel') : t('idc.ref.empLabel')}</div>
            {kind === 'ncc'
              ? <AutoComplete autoFocus allowClear style={{ width: '100%' }} value={name} options={options} placeholder={t('idc.ref.nccPh')}
                  filterOption={(input, o) => !input || fold(String(o?.value ?? '')).includes(fold(input))} onChange={(v: string) => setName(v ?? '')} />
              : (
                <Select showSearch allowClear autoFocus filterOption={false} style={{ width: '100%' }} placeholder={t('idc.ref.empPh')} suffixIcon={<SearchOutlined />}
                  notFoundContent={deq.length < 2 ? t('idc.ref.empHint') : undefined} loading={emps.isFetching} onSearch={setEq}
                  value={empCode ? `${empCode}` : undefined} labelRender={() => (empCode ? `${name} · ${empCode}` : '')}
                  options={(emps.data ?? []).map((e) => ({ value: e.code ?? '', label: `${e.name} · ${e.code}`, name: e.name }))}
                  optionRender={(o) => (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                      <span>{(o.data as { name?: string }).name}</span>
                      <span style={{ fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 12, color: 'var(--ant-color-text-secondary)' }}>{String(o.value)}</span>
                    </div>
                  )}
                  onChange={(v: string | undefined, o) => { if (!v) { setName(''); setEmpCode('') } else { setName((o as { name?: string }).name ?? ''); setEmpCode(v) } }} />
              )}
          </div>
        </div>
      </AppModal>
    </>
  )
}
