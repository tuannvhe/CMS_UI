import { api } from './client'

/** Quy tắc cho OP viết OJT: điều kiện rỗng = không xét; các điều kiện có giá trị phải khớp cùng lúc. */
export interface OjtOpRule { department: string; part: string; position: string; active: boolean; note: string | null; updatedBy: string | null; updatedAt: string | null }
export interface OjtOpDeptOption { department: string; parts: string[]; workers: number }
export interface OjtOpRuleList { ready: boolean; rules: OjtOpRule[]; options: OjtOpDeptOption[]; positions: string[] }

const base = '/admin/ojt-op-rules'

export const ojtOpRules = {
  list: () => api.get<OjtOpRuleList>(base).then((r) => r.data),
  save: (b: { department: string; part: string; position: string; active: boolean; note?: string | null }) => api.put<OjtOpRuleList>(base, b).then((r) => r.data),
  remove: (department: string, part: string, position: string) => api.delete<OjtOpRuleList>(base, { params: { department, part, position } }).then((r) => r.data),
}
