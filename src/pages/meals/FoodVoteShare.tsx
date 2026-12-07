import { Button } from 'antd'
import { ShareAltOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import type { FoodSite } from '../../api/foodVote'
import { useToast } from '../../hooks/useToast'

/** Link riêng của từng nhà máy: /meals/vote/bn (Bắc Ninh) và /meals/vote/hy (Hưng Yên). Người chưa đăng nhập mở link sẽ đăng nhập rồi quay lại đúng form. */
export const FOOD_VOTE_LINK = (site: FoodSite) => `${window.location.origin}/meals/vote/${site.toLowerCase()}`

/** Nút chia sẻ link bình chọn của một nhà máy: điện thoại mở bảng chia sẻ của máy (Zalo, tin nhắn…), máy tính sao chép link vào bộ nhớ tạm. */
export function FoodVoteShare({ site, onDark = true }: { site: FoodSite; onDark?: boolean }) {
  const { t } = useTranslation()
  const toast = useToast()
  const share = async () => {
    const url = FOOD_VOTE_LINK(site)
    const name = t(`fv.site.${site}`)
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: `${t('fv.title')} · ${name}`, text: t('fv.shareText', { site: name }), url }); return }
    } catch (e) { if ((e as Error).name === 'AbortError') return }
    try { await navigator.clipboard.writeText(url); toast.success(t('fv.shareCopied', { site: name })) }
    catch { window.prompt(t('fv.shareManual'), url) }
  }
  return <Button type="primary" ghost={onDark} icon={<ShareAltOutlined />} onClick={share} style={onDark ? { color: '#fff', borderColor: 'rgba(255,255,255,.7)' } : undefined}>{t('fv.shareSite', { site: t(`fv.site.${site}`) })}</Button>
}
