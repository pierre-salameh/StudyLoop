import type { ReactNode } from 'react'
import Navbar from './Navbar'
import DemoBanner from './DemoBanner'

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <a href="#main" className="skip-link">
        انتقل إلى المحتوى
      </a>
      <DemoBanner />

      <Navbar variant="app" />

      <main id="main" tabIndex={-1} className="mx-auto max-w-5xl px-5 py-8 outline-none">
        {children}
      </main>
    </div>
  )
}