import type { ReactNode } from 'react'
import Navbar from './Navbar'

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <Navbar variant="app" />
      <main className="mx-auto max-w-5xl px-5 py-8">{children}</main>
    </div>
  )
}