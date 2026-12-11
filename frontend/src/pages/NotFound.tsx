import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import AppShell from '../components/AppShell'
import LoopRing, { LoopLogo } from '../components/LoopRing'
import { linkButton } from '../components/ui'
import { useDocumentTitle } from '../lib/useDocumentTitle'

export default function NotFound() {
  const { user, loading } = useAuth()

  useDocumentTitle('الصفحة غير موجودة')

  if (loading) return null

  const body = (
    <div className="grid place-items-center gap-5 py-16 text-center">
      <LoopRing
        segments={[{ value: 100 }, { value: 100 }, { value: 100 }, { value: null }]}
        size={150}
        stroke={12}
        label="حلقة ينقصها قطاع"
      >
        <span className="font-display text-4xl">٤٠٤</span>
      </LoopRing>

      <h1 className="font-display text-3xl">هذه الصفحة غير موجودة</h1>

      <p className="max-w-md leading-8 text-muted">
        ربما تغيّر الرابط أو حُذفت الصفحة. حلقتنا هنا ينقصها قطاع واحد فقط.
      </p>

      <Link to={user ? '/dashboard' : '/'} className={linkButton('primary')}>
        {user ? 'العودة إلى مكتبتي' : 'العودة إلى الرئيسية'}
      </Link>
    </div>
  )

  if (user) return <AppShell>{body}</AppShell>

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-5xl items-center px-5">
        <Link to="/" className="flex items-center gap-2.5">
          <LoopLogo />
          <span className="font-display text-xl">StudyLoop</span>
        </Link>
      </header>

      <main className="mx-auto max-w-3xl px-5">{body}</main>
    </div>
  )
}