import { NavLink } from 'react-router-dom'

const TABS = [
  { to: '/journee', label: 'Ma journée', icon: '🌤️' },
  { to: '/agenda', label: 'Agenda', icon: '📅' },
  { to: '/dressing', label: 'Dressing', icon: '👕' },
  { to: '/historique', label: 'Historique', icon: '🕒' },
]

export default function BottomNav() {
  return (
    <nav className="sticky bottom-0 z-40 flex border-t border-line bg-card/95 backdrop-blur">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          className={({ isActive }) =>
            `flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition-colors ${
              isActive ? 'text-accent' : 'text-muted'
            }`
          }
        >
          <span className="text-lg leading-none">{tab.icon}</span>
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
