import { useState } from 'react'
import { ResizeHandle } from './ResizeHandle'
import { Sidebar } from './Sidebar'

const SIDEBAR_ID = 'sidebar'
const SIDEBAR_MIN = 180
const SIDEBAR_MAX = 400
const SIDEBAR_DEFAULT = 240

export function App() {
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_DEFAULT)

  return (
    <div className="app">
      <Sidebar id={SIDEBAR_ID} width={sidebarWidth} />
      <ResizeHandle
        controls={SIDEBAR_ID}
        value={sidebarWidth}
        min={SIDEBAR_MIN}
        max={SIDEBAR_MAX}
        onChange={setSidebarWidth}
      />
      <main className="main">
        <div className="drag-strip" />
      </main>
    </div>
  )
}
