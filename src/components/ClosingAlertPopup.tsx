import { useEffect, useState } from 'react'
import { Button, Modal, Table } from 'antd'
import { AlertOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import { getClosingAlertMine, type ClosingAlertMine } from '../api/attendance'
import { useAuth } from '../auth/AuthContext'

// Hiện MỖI LẦN đăng nhập (và mỗi lần tải lại trang): nhớ tài khoản đã hỏi trong phiên đang mở; đăng xuất thì quên để lần đăng nhập sau hiện lại.
let askedFor: string | undefined

/**
 * Bảng nhắc chốt công cho công nhân (OP), từ ngày 28 đến mùng 3: liệt kê ngày thiếu vân tay / vắng trong kỳ đang chốt
 * và yêu cầu báo với bộ phận thư ký sản xuất để đăng ký đơn (OP không tự đăng ký đơn). Hiện mỗi lần đăng nhập, ưu tiên trên các thông báo khác (zIndex cao, phải bấm đóng).
 */
export function ClosingAlertPopup() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const uid = user?.userId
  const hasEmployee = !!user?.employeeId
  const [data, setData] = useState<ClosingAlertMine | null>(null)

  useEffect(() => {
    if (!uid || !hasEmployee) { askedFor = undefined; return }
    if (askedFor === uid) return
    askedFor = uid
    getClosingAlertMine().then((r) => {
      if (r.active && r.days.length > 0) setData(r)
    }).catch(() => { askedFor = undefined })   // lỗi mạng: lần mở sau thử lại
  }, [uid, hasEmployee])

  const fmt = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return `${new Date(y, m - 1, d).toLocaleDateString(i18n.language, { weekday: 'short' })} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`
  }
  const close = () => setData(null)
  return (
    <Modal open={!!data} onCancel={close} centered width={520} zIndex={2100} maskClosable={false} title={<span><AlertOutlined style={{ color: '#d97706', marginRight: 8 }} />{t('closingPopup.title')}</span>}
      footer={<Button type="primary" onClick={close}>{t('notif.forgot.ok')}</Button>}>
      {data && (
        <>
          <p>{t('closingPopup.intro', { from: data.from.slice(8, 10) + '/' + data.from.slice(5, 7), to: data.to.slice(8, 10) + '/' + data.to.slice(5, 7) })}</p>
          <Table size="small" pagination={false} rowKey="date" dataSource={data.days} scroll={{ y: 260 }}
            columns={[
              { title: t('closingPopup.date'), dataIndex: 'date', render: (v: string) => fmt(v) },
              { title: t('closingPopup.issue'), dataIndex: 'kind', render: (k: string, r) => t(`closingPopup.kind.${k}`, { in: r.timeIn ?? '', out: r.timeOut ?? '' }) },
            ]} />
          <p style={{ marginTop: 12, fontWeight: 600 }}>{t('closingPopup.action')}</p>
        </>
      )}
    </Modal>
  )
}
