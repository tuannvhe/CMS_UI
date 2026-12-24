import { api } from './client'

export interface ErpLang { seq: number; name: string }
export interface ErpWord { wordSeq: number; word: string; wordSite: string | null; koWord: string | null; enWord: string | null; draft: string | null }
export interface ErpDraftRow { languageSeq: number; wordSeq: number; koWord: string | null; word: string; wordSite: string | null; text: string; by: string; at: string }
export interface ErpSyncDrafts { dryRun: boolean; words: number; unchanged: number; screens: number; siteDicTurnedOn: number; cacheCleared: number; remaining: number; target: string | null }
export interface ErpWordPage { total: number; rows: ErpWord[] }
export interface ErpBatchResult { dryRun: boolean; words: number; unchanged: number; screens: number; siteDicTurnedOn: number; cacheCleared: number; target: string | null }
export interface ErpWordScreen { pgmSeq: number; pgmId: string; caption: string; siteDic: boolean; compiled: boolean }
export interface ErpWordApply { dryRun: boolean; wordSeq: number; languageSeq: number; oldSite: string | null; newSite: string; screens: number; siteDicTurnedOn: number; cacheCleared: number; target: string | null }
export interface ErpDictLog { id: string; at: string; by: string; languageSeq: number; wordSeq: number; oldSite: string | null; newSite: string; pgmSeqs: number[]; reverted: boolean }

const base = '/admin/erp-dictionary'
export const erpDictionary = {
  languages: () => api.get<ErpLang[]>(`${base}/languages`).then((r) => r.data),
  list: (lang: number, q: string, onlyUsed: boolean, onlySite: boolean, onlyKorean: boolean, page: number, pageSize: number) => api.get<ErpWordPage>(`${base}/list`, { params: { lang, q, onlyUsed, onlySite, onlyKorean, page, pageSize }, timeout: 120000 }).then((r) => r.data),
  saveDrafts: (languageSeq: number, items: { wordSeq: number; text: string }[]) => api.post<{ total: number }>(`${base}/drafts`, { languageSeq, items }).then((r) => r.data),
  drafts: () => api.get<ErpDraftRow[]>(`${base}/drafts`).then((r) => r.data),
  discard: (languageSeq: number, wordSeqs: number[]) => api.post<{ removed: number }>(`${base}/drafts/discard`, { languageSeq, wordSeqs }).then((r) => r.data),
  sync: (enableSiteDic: boolean, refresh: boolean, dryRun: boolean) => api.post<ErpSyncDrafts>(`${base}/sync`, { enableSiteDic, refresh }, { params: { dryRun }, timeout: 600000 }).then((r) => r.data),
  screens: (wordSeq: number) => api.get<ErpWordScreen[]>(`${base}/screens`, { params: { wordSeq } }).then((r) => r.data),
  apply: (languageSeq: number, wordSeq: number, text: string, enableSiteDic: boolean, dryRun: boolean) =>
    api.post<ErpWordApply>(`${base}/apply`, { languageSeq, wordSeq, text, enableSiteDic }, { params: { dryRun }, timeout: 120000 }).then((r) => r.data),
  history: () => api.get<ErpDictLog[]>(`${base}/history`).then((r) => r.data),
  revert: (id: string, dryRun: boolean) => api.post<ErpWordApply>(`${base}/revert`, { id, dryRun }, { timeout: 120000 }).then((r) => r.data),
}
