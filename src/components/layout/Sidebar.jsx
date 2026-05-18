import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import {
  LayoutDashboard, Box, Forklift, BarChart2, Users,
  Tags, Settings, Zap, LogOut, Menu, X
} from 'lucide-react'

const navMain = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/inventory', icon: Box, label: 'Inventory' },
  { to: '/dispatch', icon: Forklift, label: 'Dispatch' },
  { to: '/reports', icon: BarChart2, label: 'Reports' },
]
const navAdmin = [
  { to: '/users', icon: Users, label: 'Users & Roles', adminOnly: true },
  { to: '/categories', icon: Tags, label: 'Categories' },
  { to: '/settings', icon: Settings, label: 'Settings', adminOnly: true },
]

function NavItem({ to, icon: Icon, label, onClick }) {
  return (
    <NavLink to={to} end={to === '/'} onClick={onClick}
      className={({ isActive }) =>
        `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors mx-2 ` +
        (isActive
          ? 'bg-brand-50 text-brand-600 font-medium'
          : 'text-gray-500 hover:bg-gray-100 hover:text-gray-800')
      }>
      <Icon size={16} />
      {label}
    </NavLink>
  )
}

function SidebarContent({ profile, onNavClick, onSignOut }) {
  const initials = (profile?.full_name || 'U').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const isSuperAdmin = profile?.role === 'superadmin'

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-brand-500 rounded-lg flex items-center justify-center shrink-0">
            <Zap size={14} className="text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold text-gray-900">StoreIQ</div>
            <div className="text-xs text-gray-400">LV Switchgear</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 py-3 space-y-0.5 overflow-y-auto">
        <p className="px-5 pt-1 pb-1.5 text-xs text-gray-400 font-medium uppercase tracking-wider">Main</p>
        {navMain.map(n => <NavItem key={n.to} {...n} onClick={onNavClick} />)}

        <p className="px-5 pt-4 pb-1.5 text-xs text-gray-400 font-medium uppercase tracking-wider">Admin</p>
        {navAdmin
          .filter(n => !n.adminOnly || isSuperAdmin)
          .map(n => <NavItem key={n.to} {...n} onClick={onNavClick} />)}
      </nav>

      <div className="border-t border-gray-100 p-3">
        <div className="flex items-center gap-2.5 px-1">
          <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center text-xs font-semibold text-brand-700 shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium text-gray-900 truncate">{profile?.full_name}</div>
            <div className="text-xs text-gray-400 capitalize">{profile?.role}</div>
          </div>
          <button onClick={onSignOut} className="text-gray-400 hover:text-gray-600 p-1" title="Sign out">
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Sidebar() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  return (
    <>
      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-white border-b border-gray-100 flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-brand-500 rounded-md flex items-center justify-center">
            <Zap size={12} className="text-white" />
          </div>
          <span className="text-sm font-semibold text-gray-900">StoreIQ</span>
        </div>
        <button onClick={() => setMobileOpen(!mobileOpen)} className="p-1 text-gray-500">
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-30 bg-black/30" onClick={() => setMobileOpen(false)} />
      )}

      {/* Mobile sidebar drawer */}
      <div className={`lg:hidden fixed top-0 left-0 bottom-0 z-40 w-56 bg-white shadow-xl transition-transform duration-200 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <SidebarContent profile={profile} onNavClick={() => setMobileOpen(false)} onSignOut={handleSignOut} />
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-52 shrink-0 bg-white border-r border-gray-100 flex-col h-screen sticky top-0">
        <SidebarContent profile={profile} onNavClick={() => {}} onSignOut={handleSignOut} />
      </aside>
    </>
  )
}
