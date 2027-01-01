import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../AuthContext'
import Icon, { type IconName } from '../components/Icon'
import SidebarArt from '../components/SidebarArt'
import { NotificationBell, SearchBox, UserMenu } from '../components/TopbarWidgets'
import { Brand } from '../components/ui'

export type NavItem = { label: string; to: string; icon: IconName; title: string; subtitle: string }

const roleText = { manager: 'Gym Management', trainer: 'Trainer Portal', member: 'Fitness Club' } as const
const roleLabel = { manager: 'Manager account', trainer: 'Coach account', member: 'Member account' } as const

export default function DashboardLayout({ title, items }: { title: string; items: NavItem[] }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const role = title.toLowerCase() as keyof typeof roleText
  const path = pathname.replace(/\/$/, '') || '/'
  const current = items.find((i) => i.to === path) ?? items[0]

  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand subtitle={roleText[role]} />
        <nav className="nav">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon name={item.icon} size={19} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <SidebarArt />
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="topbar-title">
            <h1>{current.title}</h1>
            <p>{current.subtitle}</p>
          </div>
          {role === 'manager' && <SearchBox />}
          {role === 'manager' && <NotificationBell />}
          <UserMenu
            email={user?.email ?? ''}
            roleLabel={roleLabel[role]}
            onSignOut={() => {
              signOut()
              navigate('/')
            }}
          />
        </header>
        <div className="content">
          <Outlet />
        </div>
      </main>

      <nav className="dock">
        {items.slice(0, 5).map((item) => (
          <NavLink key={item.to} to={item.to} end className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon name={item.icon} size={20} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
