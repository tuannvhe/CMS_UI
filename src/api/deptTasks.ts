import { api } from './client'

export type DeptTaskStatus = 'NEW' | 'DOING' | 'WAITING' | 'DONE'
export const DEPT_TASK_STATUSES: DeptTaskStatus[] = ['NEW', 'DOING', 'WAITING', 'DONE']

/** assigneeId khi giao cho cả nhóm. */
export const EVERYONE = 'ALL'

export type RepeatUnit = 'DAY' | 'WEEK' | 'MONTH'

export interface DeptTask {
  id: number; dept: string; title: string; detail: string | null; priority: number; status: DeptTaskStatus; dueAt: string | null
  assigneeId: string | null; assigneeName: string | null; createdBy: string; createdAt: string; doneAt: string | null
  remindDays: number[] | null; repeatUnit: RepeatUnit | null; repeatEvery: number | null; autoNext: boolean; remindAt: string | null; groupId: number | null
}
export interface DeptTaskInput { title: string; detail?: string; priority: number; dueAt: string | null; assigneeId: string | null; remindDays: number[] | null; repeatUnit: RepeatUnit | null; repeatEvery: number | null; autoNext: boolean; remindAt: string | null; groupId: number | null }
/** Một nơi nhận tin Zalo: nhóm (name = loại tin) hoặc chat riêng với một người (isPerson). */
export interface DeptGroup { id: number; dept: string; name: string; zaloGroupId: string; zaloLink: string | null; isPerson: boolean; remindAt: string; remindOn: boolean; lastTestAt: string | null; lastTestOk: boolean | null; lastRemindOn: string | null; lastRemindOk: boolean | null }
export interface DeptGroupInput { name: string; zaloGroupId: string; zaloLink: string; remindAt: string; remindOn: boolean }
export type MessageKind = 'WEEK' | 'MONTH' | 'ONCE'
/** Tin tự động của một nhóm. weekdays: 1 = thứ 2 … 7 = Chủ nhật. */
export interface DeptMessageInput { content: string; times: string[]; kind: MessageKind; weekdays: number[]; monthDays: number[]; onDate: string | null; skipOff: boolean; enabled: boolean }
export interface DeptMessage extends DeptMessageInput { id: number; groupId: number; lastSentAt: string | null; lastOk: boolean | null }
export interface DeptMessageView { message: DeptMessage; nextAt: string | null }
export interface DeptPerson { id: string; name: string; position: string | null }
export interface DeptContext { dept: string; departments: string[]; people: DeptPerson[]; groups: DeptGroup[]; zaloConfigured: boolean }
export interface ZaloGroupHit { groupId: string; from: string | null }
/** Câu trả lời soạn sẵn khi có người tag @bot; keywords = các cách hỏi. */
export interface DeptBotAnswer { id: number; dept: string; keywords: string[]; answer: string; enabled: boolean }
/** questionId: soạn từ câu chưa trả lời được này, lưu xong thì câu đó ra khỏi danh sách chờ. */
export interface DeptBotAnswerInput { keywords: string[]; answer: string; enabled: boolean; questionId: number | null }
export interface DeptBotQuestion { id: number; dept: string; question: string; askedBy: string | null; groupName: string | null; times: number; lastAt: string }
export interface DeptBotReply { kind: 'ANSWER' | 'TASKS' | 'HELP' | 'WEATHER' | 'AI' | 'AI_FAIL' | 'NONE'; text: string; error: string | null }

const at = (dept?: string) => ({ params: { dept } })
const BASE = '/admin/dept-tasks'

export const deptTasks = {
  context: (dept?: string) => api.get<DeptContext>(`${BASE}/context`, at(dept)).then((r) => r.data),
  saveGroup: (dept: string, id: number | undefined, b: DeptGroupInput) => (id ? api.put(`${BASE}/groups/${id}`, b, at(dept)) : api.post(`${BASE}/groups`, b, at(dept))).then(() => undefined),
  removeGroup: (dept: string, id: number) => api.delete(`${BASE}/groups/${id}`, at(dept)).then(() => undefined),
  testGroup: (dept: string, id: number) => api.post(`${BASE}/groups/${id}/test`, null, at(dept)).then(() => undefined),
  remindNow: (dept: string, id: number) => api.post(`${BASE}/groups/${id}/remind`, null, at(dept)).then(() => undefined),
  detectGroup: (person: boolean) => api.post<{ found: boolean; group: ZaloGroupHit | null }>(`${BASE}/groups/detect`, null, { params: { person } }).then((r) => r.data),
  messages: (dept: string) => api.get<DeptMessageView[]>(`${BASE}/messages`, at(dept)).then((r) => r.data),
  saveMessage: (dept: string, groupId: number, id: number | undefined, b: DeptMessageInput) => (id ? api.put(`${BASE}/messages/${id}`, b, at(dept)) : api.post(`${BASE}/groups/${groupId}/messages`, b, at(dept))).then(() => undefined),
  sendMessage: (dept: string, id: number) => api.post(`${BASE}/messages/${id}/send`, null, at(dept)).then(() => undefined),
  removeMessage: (dept: string, id: number) => api.delete(`${BASE}/messages/${id}`, at(dept)).then(() => undefined),
  bot: (dept: string) => api.get<{ answers: DeptBotAnswer[]; questions: DeptBotQuestion[]; aiModel: string | null }>(`${BASE}/bot`, at(dept)).then((r) => r.data),
  saveAnswer: (dept: string, id: number | undefined, b: DeptBotAnswerInput) => (id ? api.put(`${BASE}/bot/answers/${id}`, b, at(dept)) : api.post(`${BASE}/bot/answers`, b, at(dept))).then(() => undefined),
  removeAnswer: (dept: string, id: number) => api.delete(`${BASE}/bot/answers/${id}`, at(dept)).then(() => undefined),
  dismissQuestion: (dept: string, id: number) => api.delete(`${BASE}/bot/questions/${id}`, at(dept)).then(() => undefined),
  tryBot: (dept: string, question: string) => api.post<DeptBotReply>(`${BASE}/bot/try`, { question }, { ...at(dept), timeout: 180_000 }).then((r) => r.data),
  tasks: (dept: string, all: boolean) => api.get<DeptTask[]>(`${BASE}/tasks`, { params: { dept, all } }).then((r) => r.data),
  add: (dept: string, b: DeptTaskInput) => api.post<{ id: number }>(`${BASE}/tasks`, b, at(dept)).then((r) => r.data),
  update: (dept: string, id: number, b: DeptTaskInput) => api.put(`${BASE}/tasks/${id}`, b, at(dept)).then(() => undefined),
  setStatus: (dept: string, id: number, status: DeptTaskStatus) => api.post<{ nextDue: string | null }>(`${BASE}/tasks/${id}/status`, { status }, at(dept)).then((r) => r.data),
  remindTask: (dept: string, id: number) => api.post(`${BASE}/tasks/${id}/remind`, null, at(dept)).then(() => undefined),
  remove: (dept: string, id: number) => api.delete(`${BASE}/tasks/${id}`, at(dept)).then(() => undefined),
}
