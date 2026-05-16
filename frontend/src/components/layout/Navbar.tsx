import { Link, NavLink } from 'react-router-dom'
import { Ticket, User, LogOut, Plus, Bell } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui'
import { useEffect, useRef, useState } from 'react'
import { notificationsApi } from '@/api/notifications'

const navLink = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'text-primary' : 'text-neutral-600 hover:text-neutral-900'

function NotificationBell() {
  const [count, setCount] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const poll = () => {
    notificationsApi.getUnreadCount()
      .then(setCount)
      .catch(() => {})
  }

  useEffect(() => {
    poll()
    intervalRef.current = setInterval(poll, 30_000)
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [])

  return (
    <Link to="/account/purchases" className="relative">
      <Button variant="ghost" size="sm" aria-label="Уведомления">
        <Bell size={16} />
      </Button>
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white leading-none">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}

export function Navbar() {
  const { user, logout } = useAuth()

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 font-bold text-primary">
          <Ticket size={20} />
          <span>Биржа билетов</span>
        </Link>

        {/* Nav links */}
        <nav className="hidden items-center gap-6 text-sm font-medium sm:flex">
          <NavLink to="/" end className={navLink}>Каталог</NavLink>
          {user && (
            <>
              <NavLink to="/account/purchases" className={navLink}>Покупки</NavLink>
              <NavLink to="/account/listings" className={navLink}>Продажи</NavLink>
              <NavLink to="/account/payouts" className={navLink}>Выплаты</NavLink>
            </>
          )}
        </nav>

        {/* Auth area */}
        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link to="/listings/new" className="hidden sm:block">
                <Button variant="secondary" size="sm">
                  <Plus size={14} />
                  Продать
                </Button>
              </Link>
              <NotificationBell />
              <span className="hidden text-sm text-neutral-600 sm:block">{user.name}</span>
              <Link to="/account/purchases">
                <Button variant="ghost" size="sm">
                  <User size={16} />
                </Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={logout}>
                <LogOut size={16} />
              </Button>
            </>
          ) : (
            <Link to="/login">
              <Button variant="primary" size="sm">Войти</Button>
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}
