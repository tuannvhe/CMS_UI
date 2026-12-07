import { api } from './client'

export type FoodSite = 'BN' | 'HY'
export const FOOD_SITES: FoodSite[] = ['BN', 'HY']
export type FoodCategory = 'main1' | 'main2' | 'veg' | 'soup' | 'dessert' | 'breakfast'
export const FOOD_CATEGORIES: FoodCategory[] = ['main1', 'main2', 'veg', 'soup', 'dessert', 'breakfast']
export const FOOD_TASTES = ['ok', 'salty', 'spicy', 'bland'] as const

export interface FoodDish { id: number; site: FoodSite; category: FoodCategory; name: string; active: boolean; sortOrder: number }
export interface FoodPoll { id: number; site: FoodSite; month: string; openAt: string; closeAt: string; status: 'open' | 'closed'; notifiedAt: string | null; remindedAt: string | null; createdBy: string | null }
export interface FoodForm { site: FoodSite; sites: FoodSite[]; poll: FoodPoll | null; open: boolean; voted: boolean; dishes: FoodDish[]; maxPerCategory: number; now: string }
export interface FoodBanner { open: boolean; voted: boolean; site: FoodSite | null; month: string | null; closeAt: string | null }
export interface FoodBallot {
  site: FoodSite; gender: 'M' | 'F'; q1: number; q2: number; q3: number; q4: number; q5: number; q6: number; q7: number
  taste: string; favorite?: string; improve?: string; dishIds: number[]
}
export interface FoodSettings { autoOpen: boolean; openDay: number; closeDay: number; remind: boolean }
export interface FoodDishStat { dishId: number; category: FoodCategory; name: string; votes: number; percent: number }
export interface FoodQuestionStat { q: number; average: number; answers: number; counts: number[] }
export interface FoodStats {
  pollId: number; voters: number; male: number; female: number; dishes: FoodDishStat[]; questions: FoodQuestionStat[]
  taste: Record<string, number>; comments: { at: string; favorite: string | null; improve: string | null }[]
}

export interface FoodVoter { userId: string; fullName: string | null; employeeId: string | null; department: string; at: string }
export interface FoodDeptStat { department: string; total: number; voted: number; rate: number; satisfaction: number | null }

export const foodVote = {
  form: (site?: FoodSite) => api.get<FoodForm>('/food-vote/form', { params: { site } }).then((r) => r.data),
  banner: () => api.get<FoodBanner>('/food-vote/banner').then((r) => r.data),
  submit: (b: FoodBallot) => api.post('/food-vote/ballots', b).then(() => undefined),
  // quản lý
  dishes: (site?: FoodSite) => api.get<FoodDish[]>('/admin/food-vote/dishes', { params: { site } }).then((r) => r.data),
  addDish: (b: { site: FoodSite; category: FoodCategory; name: string }) => api.post<{ id: number }>('/admin/food-vote/dishes', b).then((r) => r.data),
  updateDish: (id: number, b: { name: string; active: boolean; sortOrder: number }) => api.put(`/admin/food-vote/dishes/${id}`, b).then(() => undefined),
  polls: () => api.get<FoodPoll[]>('/admin/food-vote/polls').then((r) => r.data),
  openPoll: (site: FoodSite, extraDays = 0) => api.post<FoodPoll>('/admin/food-vote/polls/open', { site, extraDays }).then((r) => r.data),
  closePoll: (id: number) => api.post(`/admin/food-vote/polls/${id}/close`).then(() => undefined),
  stats: (id: number) => api.get<{ poll: FoodPoll; stats: FoodStats; dishes: FoodDish[] }>(`/admin/food-vote/polls/${id}/stats`).then((r) => r.data),
  voters: (id: number) => api.get<{ voters: FoodVoter[]; departments: FoodDeptStat[] }>(`/admin/food-vote/polls/${id}/voters`).then((r) => r.data),
  exportExcel: async (id: number) => {
    const res = await api.get<Blob>(`/admin/food-vote/polls/${id}/export`, { responseType: 'blob', timeout: 120000 })
    const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(String(res.headers['content-disposition'] ?? ''))
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = m ? decodeURIComponent(m[1]) : `BinhChonMonAn_${id}.xlsx`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  },
  settings: () => api.get<FoodSettings>('/admin/food-vote/settings').then((r) => r.data),
  saveSettings: (b: FoodSettings) => api.put<FoodSettings>('/admin/food-vote/settings', b).then((r) => r.data),
}
