import { api } from './client'

export interface Device {
  id: number; sourceId: number | null; barcodeSystem: string; deviceCode: string | null; expenseCode: string | null
  locationCode: string | null; locationName: string | null; storeCode: string | null; storeName: string | null; statusCode: string | null; statusName: string | null
  classifications: string | null; bpSdpm: string | null; bpDetail: string | null; seller: string | null; serialNo: string | null
  nameEn: string | null; nameVn: string | null; nameKr: string | null; model: string | null; specifications: string | null; documentNo: string | null
  quantity: number | null; purchaseDate: string | null; code: string | null; codeB250: string | null; isUsed: boolean; picturesSrc: string | null
  basePriceVnd: number | null; basePriceUsd: number | null; createdAt: string; createdBy: string | null; updatedAt: string | null; updatedBy: string | null; photoUrl: string | null; factoryCode: string | null
}
export type DeviceInput = Omit<Device, 'id' | 'sourceId' | 'locationName' | 'storeName' | 'statusName' | 'picturesSrc' | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy' | 'photoUrl'>
export interface MesItem { sourceId: number; barcode: string; deviceCode: string | null; nameEn: string | null; nameVn: string | null; model: string | null; status: string | null; barcodeExists: boolean }
export interface MesImportResult { dryRun: boolean; sourceDevices: number; newDevices: number; items: MesItem[] }
export interface DeviceFilter { q?: string; location?: string; store?: string; status?: string; used?: boolean; factory?: string; page: number; pageSize: number; ids?: string }
export interface DeviceImportResult { dryRun: boolean; rows: number; created: number; updated: number; skipped: number; newLocations: number; newStores: number; newStatuses: number; issues: { row: number; code: string; detail: string | null }[] }
export interface LookupItem { code: string; name: string | null; devices: number }
export interface DeviceLookups { locations: LookupItem[]; stores: LookupItem[]; statuses: LookupItem[] }
export interface LabelTemplateRow { id: number; name: string; widthMm: number; heightMm: number; json: string; isDefault: boolean; updatedBy: string | null; updatedAt: string }

const base = '/admin/devices'
const clean = (f: Partial<DeviceFilter>) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== ''))

export const devices = {
  list: (f: DeviceFilter) => api.get<{ rows: Device[]; total: number }>(base, { params: clean(f) }).then((r) => r.data),
  get: (id: number) => api.get<Device>(`${base}/${id}`).then((r) => r.data),
  create: (b: DeviceInput) => api.post<{ id: number }>(base, b).then((r) => r.data),
  update: (id: number, b: DeviceInput) => api.put(`${base}/${id}`, b).then(() => undefined),
  removeMany: (ids: number[]) => api.post<{ deleted: number }>(`${base}/bulk-delete`, { ids }).then((r) => r.data.deleted),
  remove: (id: number) => api.delete(`${base}/${id}`).then(() => undefined),
  importMes: (dryRun: boolean, ids?: number[]) => api.post<MesImportResult>(`${base}/import-smartfactory`, { ids: ids ?? null }, { params: { dryRun }, timeout: 300000 }).then((r) => r.data),
  importExcel: (file: File, dryRun: boolean, updateExisting: boolean) => { const fd = new FormData(); fd.append('file', file); return api.post<DeviceImportResult>(`${base}/import-excel`, fd, { params: { dryRun, updateExisting }, timeout: 300000 }).then((r) => r.data) },
  importTemplate: async () => {
    const res = await api.get<Blob>(`${base}/import-excel/template`, { responseType: 'blob' })
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a'); a.href = url; a.download = 'MauNhapThietBi.xlsx'
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url)
  },
  setStatus: (id: number, statusCode: string) => api.put(`${base}/${id}/status`, { statusCode }).then(() => undefined),
  nextBarcode: (prefix?: string) => api.get<{ barcode: string }>(`${base}/next-barcode`, { params: { prefix } }).then((r) => r.data.barcode),
  lookups: () => api.get<DeviceLookups>(`${base}/lookups`).then((r) => r.data),
  saveLookup: (kind: 'location' | 'store' | 'status', code: string, name: string) => api.put(`${base}/lookups/${kind}`, { code, name }).then(() => undefined),
  uploadPhoto: (id: number, file: File) => { const fd = new FormData(); fd.append('file', file); return api.post<{ url: string | null }>(`${base}/${id}/photo`, fd, { timeout: 120000 }).then((r) => r.data.url) },
  removePhoto: (id: number) => api.delete(`${base}/${id}/photo`).then(() => undefined),
  templates: () => api.get<LabelTemplateRow[]>(`${base}/templates`).then((r) => r.data),
  saveTemplate: (b: { id?: number; name: string; widthMm: number; heightMm: number; json: string; isDefault: boolean }) => api.put<{ id: number }>(`${base}/templates`, b).then((r) => r.data),
  removeTemplate: (id: number) => api.delete(`${base}/templates/${id}`).then(() => undefined),
  exportExcel: async (f: Partial<DeviceFilter>) => {
    const res = await api.get<Blob>(`${base}/export`, { params: clean({ q: f.q, location: f.location, store: f.store, status: f.status, used: f.used }), responseType: 'blob', timeout: 120000 })
    const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(String(res.headers['content-disposition'] ?? ''))
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a'); a.href = url; a.download = m ? decodeURIComponent(m[1]) : 'ThietBi.xlsx'
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url)
  },
}

export interface DeviceInfo {
  id: number; barcodeSystem: string; deviceCode: string | null; nameVn: string | null; nameEn: string | null; nameKr: string | null; model: string | null; serialNo: string | null
  specifications: string | null; classifications: string | null; locationCode: string | null; locationName: string | null; storeCode: string | null; storeName: string | null
  statusCode: string | null; statusName: string | null; purchaseDate: string | null; isUsed: boolean; quantity: number | null; photoUrl: string | null
}
export const deviceInfo = (code: string) => api.get<DeviceInfo>(`/devices/by-code/${encodeURIComponent(code)}`).then((r) => r.data)
