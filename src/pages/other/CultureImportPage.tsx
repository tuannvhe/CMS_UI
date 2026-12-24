import { Alert, Avatar, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { HeartOutlined } from '@ant-design/icons'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { cultureImport, type CultureCommitResult, type CultureRow, type CulturePreview } from '../../api/cultureImport'
import { MiniTable } from '../../components/DataTable'
import { ImportWizard, IssueList, StatTiles } from '../../components/ImportWizard'
import { PageBanner } from '../../components/PageBanner'

/**
 * Nhập điểm văn hóa Vina từ Excel (thay màn UploadVinaCultures của hệ thống cũ): chọn file → xem trước → xác nhận.
 * Ghi bằng proc Add_VinaCulturee có sẵn; màn thống kê điểm văn hóa cuối năm đọc đúng dữ liệu này.
 */
export default function CultureImportPage() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const num = (title: string, key: keyof CultureRow): ColumnsType<CultureRow>[number] => ({ title, dataIndex: key, align: 'right', width: 110 })
  const cols: ColumnsType<CultureRow> = [
    { title: t('cls.row', { n: '' }).replace(/\s*$/, ''), dataIndex: 'excelRow', width: 70 },
    { title: t('sys.colEmp'), dataIndex: 'employeeId', width: 110 },
    { title: t('cu.name'), dataIndex: 'name', width: 160 },
    { title: t('cu.dep'), dataIndex: 'dep', width: 140 },
    { title: t('cu.part'), dataIndex: 'part', width: 120 },
    { title: t('cu.position'), dataIndex: 'position', width: 110 },
    { title: t('cu.begin'), dataIndex: 'beginningTime', width: 110 },
    num(t('cu.noExercise'), 'noExerciseCount'), num(t('cu.exerciseScore'), 'exerciseScore'),
    num(t('cu.thanksRate'), 'thanksRate'), num(t('cu.thanksScore'), 'thanksScore'),
    num(t('cu.unpaidHours'), 'unpaidHours'), num(t('cu.unpaidScore'), 'unpaidScore'),
    num(t('cu.volCount'), 'volunteerCount'), num(t('cu.volScore'), 'volunteerScore'),
    num(t('cu.leaveHours'), 'annualLeaveHours'), num(t('cu.bonus'), 'bonusScore'),
  ]

  return (
    <div className="page wide">
      <PageBanner avatar={<Avatar size={56} icon={<HeartOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.cultureImport')} subtitle={t('nav.cultureImportDesc')} />
      <ImportWizard<CulturePreview, CultureCommitResult>
        noteTitle={t('cu.noteTitle')} note={t('cu.note1')} dropText={t('cu.drop')}
        preview={cultureImport.preview} commit={cultureImport.commit} template={cultureImport.template}
        confirmLabel={(p) => t('cu.confirm', { n: p.totalRows })} doneTitle={t('cu.doneTitle')} doneText={(r) => t('cu.doneText', { imported: r.imported, failed: r.failed, replaced: r.replaced })}
        onDone={() => qc.invalidateQueries({ queryKey: ['evaluations'] })}
        renderPreview={(p) => (
          <>
            <StatTiles items={[
              { label: t('cls.rows'), value: p.totalRows },
              { label: t('cls.errorsN'), value: p.errors.length, color: p.errors.length ? '#D92D20' : '#98A2B3' },
              { label: t('cu.alreadyN'), value: p.willReplace, color: p.willReplace ? '#D48806' : '#98A2B3' },
            ]} />
            {p.totalRows === 0 && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={t('cu.empty')} />}
            {p.willReplace > 0 && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={t('cu.alreadyText', { n: p.willReplace })} />}
            <IssueList title={t('cls.errors')} type="error" items={p.errors} issueKey="cu.issue" />
            {p.totalRows > 0 && (
              <>
                <Typography.Text type="secondary">{t('cls.sampleOf', { n: p.sample.length, total: p.totalRows })}</Typography.Text>
                <MiniTable<CultureRow> rowKey="excelRow" size="small" pagination={false} columns={cols} dataSource={p.sample} scroll={{ x: 1500 }} style={{ marginTop: 8 }} />
              </>
            )}
          </>
        )} />
    </div>
  )
}
