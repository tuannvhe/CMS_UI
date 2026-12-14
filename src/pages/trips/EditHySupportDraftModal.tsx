import { useEffect, useState } from 'react'
import { Alert, DatePicker, Descriptions, Input, Space, Typography } from 'antd'
import { EditOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import dayjs, { type Dayjs } from 'dayjs'
import { hySupportRequests } from '../../api/hySupportRequests'
import type { HySupportExtra } from '../../api/hySupport'
import { lookups } from '../../api/requests'
import { AppModal } from '../../components/AppModal'
import { ApproverChain, MIN_APPROVERS } from '../../components/ApproverChain'
import { ApproverEmailWarning, approverOption, noEmailNames } from '../../components/ApproverEmailWarning'
import { useToast } from '../../hooks/useToast'

/** Sửa một nháp đăng ký ngày đi HY (ngày, lý do, người duyệt) trong cửa sổ popup; admin không cần chọn người duyệt. */
export function EditHySupportDraftModal({ row, isAdmin, onClose }: { row: HySupportExtra | null; isAdmin: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const qc = useQueryClient()
  const [date, setDate] = useState<Dayjs | null>(null)
  const [reason, setReason] = useState('')
  const [ap, setAp] = useState<(string | undefined)[]>([undefined, undefined, undefined])
  const approvers = useQuery({ queryKey: ['req', 'approvers', row?.department], queryFn: () => lookups.approvers(row!.department!), enabled: !!row?.department && !isAdmin, staleTime: 60000 })

  useEffect(() => {
    if (!row) return
    setDate(dayjs(row.date)); setReason(row.reason)
    setAp([0, 1, 2].map((i) => row.approverIds?.[i] || undefined))
  }, [row])

  const save = useMutation({
    mutationFn: () => hySupportRequests.editDraft(row!.id, date!.format('YYYY-MM-DD'), reason.trim(), ap),
    onSuccess: () => { toast.success(t('hysr.draftSaved')); qc.invalidateQueries({ queryKey: ['hy-support-req'] }); onClose() },
    onError: (e) => {
      const d = axios.isAxiosError(e) ? e.response?.data : undefined
      toast.error(t(`hysr.err.${d?.detail ?? d?.title}`, { defaultValue: t('hysr.err.generic') }))
    },
  })
  const canSave = !!date && reason.trim().length >= 5 && (isAdmin || ap.filter(Boolean).length >= MIN_APPROVERS)
  const opts = (approvers.data ?? []).map(approverOption)

  return (
    <AppModal open={!!row} onClose={onClose} size="md" icon={<EditOutlined />} title={t('hysr.editTitle')} subtitle={row ? `${row.employeeId} – ${row.fullName ?? ''}` : undefined}
      onOk={() => save.mutate()} okText={t('req.saveChanges')} okDisabled={!canSave} okLoading={save.isPending}>
      <Space orientation="vertical" style={{ width: '100%' }} size={12}>
        <Descriptions size="small" column={2} items={[
          { key: 'e', label: t('att.empId'), children: row?.employeeId },
          { key: 'd', label: t('att.dept'), children: row?.department },
        ]} />
        <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" value={date} onChange={setDate} allowClear={false}
          disabledDate={(d) => d.isAfter(dayjs(), 'day') || d.isBefore(dayjs().subtract(62, 'day'), 'day')} />
        <Input.TextArea rows={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('hysr.reasonPh')} />
        {!isAdmin && (
          <>
            <ApproverChain count={3} values={ap} onChange={setAp} options={() => opts} />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('req.approverHint')}</Typography.Text>
            <ApproverEmailWarning names={noEmailNames(approvers.data, ap)} />
          </>
        )}
        {!date && <Alert type="warning" showIcon title={t('hysr.sectionDays')} />}
      </Space>
    </AppModal>
  )
}
