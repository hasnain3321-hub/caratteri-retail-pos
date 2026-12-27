import { contextBridge, ipcRenderer } from 'electron'
import type { CatalogApi } from '../shared/catalog'

const pos: CatalogApi = {
  add: (input) => ipcRenderer.invoke('catalog:add', input),
  list: () => ipcRenderer.invoke('catalog:list')
}
contextBridge.exposeInMainWorld('pos', pos)
