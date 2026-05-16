import { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Navbar } from './Navbar'

export function PageLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-50">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
      <footer className="border-t border-neutral-200 bg-white py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 text-xs text-neutral-500">
          <span>© 2026 Биржа билетов</span>
          <div className="flex gap-4">
            <Link to="/privacy" className="hover:text-primary hover:underline">Политика конфиденциальности</Link>
            <Link to="/terms" className="hover:text-primary hover:underline">Пользовательское соглашение</Link>
            <a href="mailto:support@birzha-biletov.ru" className="hover:text-primary hover:underline">Поддержка</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
