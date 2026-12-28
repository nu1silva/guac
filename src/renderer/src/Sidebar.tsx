import { useState } from 'react'

const NAV_ITEMS = ['Chats', 'Tasks', 'Settings'] as const

type NavItem = (typeof NAV_ITEMS)[number]

interface SidebarProps {
  id: string
  width: number
}

export function Sidebar({ id, width }: SidebarProps) {
  const [selected, setSelected] = useState<NavItem>('Chats')

  return (
    <aside id={id} className="sidebar" style={{ width }}>
      <div className="drag-strip" />
      <h1 className="app-name">Guac</h1>
      <nav className="nav" aria-label="Main">
        <ul className="nav-list">
          {NAV_ITEMS.map((item) => (
            <li key={item}>
              <button
                type="button"
                className="nav-item"
                aria-current={item === selected ? 'page' : undefined}
                onClick={() => setSelected(item)}
              >
                {item}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}
