import { useState } from 'react'
import { Alert, Avatar, Card, Descriptions, Empty, Select, Space } from 'antd'
import { HeartOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { cultureMyErrorCode, getMyCulture } from '../../api/cultureMy'
import { PageBanner } from '../../components/PageBanner'

const colKey = (n: string) => n.toLowerCase().replace(/[^a-z0-9_]/g, '')

/** Điểm văn hóa của CHÍNH tôi (mọi nhóm kể cả OP): đọc bảng điểm văn hóa Vina theo mã NV trong token, chỉ xem. */
export default function CultureMyPage() {
  const { t, i18n } = useTranslation()
  const [year, setYear] = useState<number>()
  const q = useQuery({ queryKey: ['culture-my', year], queryFn: () => getMyCulture(year), retry: false, placeholderData: (prev) => prev })
  const code = q.isError ? cultureMyErrorCode(q.error) : ''
  const errText = !q.isError ? '' : t(`cv.err.${['not_ready', 'unsupported_site', 'forbidden'].includes(code) ? code : 'generic'}`)
  const data = q.data

  return (
    <div className="page">
      <PageBanner avatar={<Avatar size={56} icon={<HeartOutlined />} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} />}
        title={t('nav.cultureMy')} subtitle={t('nav.cultureMyDesc')} chips={data?.year ? [String(data.year)] : []} />
      {errText && <Alert type="error" showIcon title={errText} style={{ marginBottom: 16 }} />}
      {(data?.years.length ?? 0) > 1 && (
        <Space style={{ marginBottom: 12 }}>
          <Select value={year ?? data?.year} onChange={setYear} style={{ width: 150 }} aria-label={t('cv.year')}
            options={(data?.years ?? []).map((y) => ({ value: y, label: String(y) }))} />
        </Space>
      )}
      {data && data.rows.length === 0 && !errText && <Card loading={q.isFetching}><Empty description={t('cv.myEmpty')} /></Card>}
      {(data?.rows ?? []).map((r, ri) => (
        <Card key={ri} loading={q.isFetching} style={{ marginBottom: 12 }}>
          <Descriptions column={{ xs: 1, sm: 2, lg: 3 }} bordered size="small"
            items={data!.columns.map((c, i) => {
              const k = colKey(c.name)
              return { key: c.name, label: i18n.exists(`cv.col.${k}`) ? t(`cv.col.${k}`) : c.name, children: (r[i] ?? '—') as string | number }
            })} />
        </Card>
      ))}
      {data && data.rows.length > 1 && <Alert type="warning" showIcon title={t('cv.myMulti')} />}
    </div>
  )
}
