import { contextBridge, ipcRenderer } from 'electron'
import { CHANNELS } from '../shared/chat'
import type { GuacApi, ReplyEvent } from '../shared/chat'

const listeners = new Map<number, (event: ReplyEvent) => void>()
let lastId = 0

ipcRenderer.on(CHANNELS.replyEvent, (_event, id: number, reply: ReplyEvent) => {
  const listener = listeners.get(id)
  if (reply.type !== 'text') listeners.delete(id)
  listener?.(reply)
})

// The page gets these three functions and nothing else from Electron.
const api: GuacApi = {
  listModels: () => ipcRenderer.invoke(CHANNELS.listModels),
  startReply: (model, messages, onEvent) => {
    const id = ++lastId
    listeners.set(id, onEvent)
    ipcRenderer.send(CHANNELS.startReply, id, model, messages)
    return id
  },
  cancelReply: (id) => {
    listeners.delete(id)
    ipcRenderer.send(CHANNELS.cancelReply, id)
  }
}

contextBridge.exposeInMainWorld('guac', api)
