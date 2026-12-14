import { api } from './client'

/** Một nhân viên trong kết quả tìm nhanh Ctrl+K (chỉ quản trị / người được cấp trang idCardLookup gọi được). */
export interface PersonHit { employeeId: string; name: string; department: string | null; factory: string | null; active: boolean; photoUrl: string | null }

export const peopleSearch = {
  search: (q: string) => api.get<PersonHit[]>('/admin/people-search', { params: { q } }).then((r) => r.data),
}
