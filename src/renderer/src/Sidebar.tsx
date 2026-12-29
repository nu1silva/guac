// Inlined, as Vite does with small files, the image would be blocked by the content security policy.
import logo from './logo.svg?no-inline'

const NAV_ITEMS = ['Chats', 'Tasks', 'Settings'] as const

export type NavItem = (typeof NAV_ITEMS)[number]

interface SidebarProps {
  id: string
  width: number
  selected: NavItem
  onSelect: (item: NavItem) => void
}

export function Sidebar({ id, width, selected, onSelect }: SidebarProps) {
  return (
    <aside id={id} className="sidebar" style={{ width }}>
      <div className="drag-strip" />
      <h1 className="app-name">
        <img className="app-logo" src={logo} alt="" draggable={false} />
        Guac
      </h1>
      <nav className="nav" aria-label="Main">
        <ul className="nav-list">
          {NAV_ITEMS.map((item) => (
            <li key={item}>
              <button
                type="button"
                className="nav-item"
                aria-current={item === selected ? 'page' : undefined}
                onClick={() => onSelect(item)}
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
