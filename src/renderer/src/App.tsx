import { useState } from 'react'
import { Chat } from './chat/Chat'
import { useChat } from './chat/useChat'
import { useModels } from './chat/useModels'
import { ResizeHandle } from './ResizeHandle'
import { Sidebar } from './Sidebar'
import type { NavItem } from './Sidebar'

const SIDEBAR_ID = 'sidebar'
const SIDEBAR_MIN = 180
const SIDEBAR_MAX = 400
const SIDEBAR_DEFAULT = 240

export function App() {
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_DEFAULT)
  const [selected, setSelected] = useState<NavItem>('Chats')
  // Held here so the conversation outlives a visit to another nav item.
  const models = useModels()
  const chat = useChat(models.selected, models.refresh)

  return (
    <div className="app">
      <Sidebar id={SIDEBAR_ID} width={sidebarWidth} selected={selected} onSelect={setSelected} />
      <ResizeHandle
        controls={SIDEBAR_ID}
        value={sidebarWidth}
        min={SIDEBAR_MIN}
        max={SIDEBAR_MAX}
        onChange={setSidebarWidth}
      />
      <main className="main">{selected === 'Chats' ? <Chat chat={chat} models={models} /> : <div className="drag-strip" />}</main>
    </div>
  )
}
