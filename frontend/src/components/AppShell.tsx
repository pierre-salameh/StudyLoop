import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import { LoopLogo } from './LoopRing'
import ThemeToggle from './ThemeToggle'
import { Button } from './ui'

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line/70 bg-bg/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <LoopLogo />
            <span className="font-display text-xl tracking-wide">StudyLoop</span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <span className="hidden text-sm text-muted sm:inline">{user?.name}</span>
            <Button variant="ghost" onClick={logout}>
              خروج
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8">{children}</main>
    </div>
  )
}