import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import { LoopLogo } from './LoopRing'
import ThemeToggle from './ThemeToggle'
import { linkButton } from './ui'

const publicLinks = [
  { id: 'demo', label: 'جرّبها' },
  { id: 'how', label: 'كيف تعمل' },
  { id: 'trust', label: 'الثقة' },
  { id: 'features', label: 'المزايا' },
  { id: 'faq', label: 'أسئلة شائعة' },
]

const appLinks = [{ to: '/dashboard', label: 'المقررات' }]

export default function Navbar({ variant }: { variant: 'public' | 'app' }) {
  const { user, logout } = useAuth()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const [section, setSection] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  // يتحول الشريط من شفاف إلى زجاجي عند التمرير
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // تمييز القسم الظاهر في الصفحة الترحيبية
  useEffect(() => {
    if (variant !== 'public') return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setSection(entry.target.id)
        })
      },
      { rootMargin: '-40% 0px -55% 0px' },
    )

    publicLinks.forEach((link) => {
      const el = document.getElementById(link.id)

      if (el) observer.observe(el)
    })

    return () => observer.disconnect()
  }, [variant])

  // إغلاق قائمة المستخدم بالضغط خارجها أو بمفتاح Escape
  useEffect(() => {
    if (!menu) return

    const onPointer = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false)
    }

    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)

    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [menu])

  const initial = user?.name.trim().charAt(0) || '؟'
  const solid = scrolled || open

  return (
    <header
      className={`sticky top-0 z-30 border-b transition-colors duration-300 ${
        solid
          ? 'border-line/70 bg-bg/80 backdrop-blur-md'
          : 'border-transparent bg-transparent'
      }`}
    >
      <div
        className={`mx-auto flex h-16 items-center justify-between gap-4 px-5 ${
          variant === 'public' ? 'max-w-6xl' : 'max-w-5xl'
        }`}
      >
        <Link
          to={variant === 'public' ? '/' : '/dashboard'}
          className="flex items-center gap-2.5"
          onClick={() => setOpen(false)}
        >
          <LoopLogo />
          <span className="font-display text-xl tracking-wide">StudyLoop</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {variant === 'public'
            ? publicLinks.map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  className={`rounded-lg px-3 py-2 text-sm transition ${
                    section === link.id
                      ? 'text-accent'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {link.label}
                </a>
              ))
            : appLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) =>
                    `relative px-3 py-2 text-sm transition ${
                      isActive ? 'text-ink' : 'text-muted hover:text-ink'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {link.label}
                      {isActive && (
                        <span className="absolute inset-x-3 -bottom-[17px] h-0.5 rounded-full bg-accent" />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          {variant === 'public' ? (
            <div className="hidden items-center gap-2 sm:flex">
              {user ? (
                <Link to="/dashboard" className={linkButton('primary')}>
                  افتح لوحتك
                </Link>
              ) : (
                <>
                  <Link to="/login" className={linkButton('ghost')}>
                    تسجيل الدخول
                  </Link>
                  <Link to="/register" className={linkButton('primary')}>
                    ابدأ الآن
                  </Link>
                </>
              )}
            </div>
          ) : (
            <div ref={menuRef} className="relative">
              <button
                onClick={() => setMenu(!menu)}
                aria-haspopup="menu"
                aria-expanded={menu}
                className="flex items-center gap-2 rounded-full border border-line py-1 ps-3 pe-1 transition hover:border-accent"
              >
                <span className="hidden max-w-32 truncate text-sm sm:inline">
                  {user?.name}
                </span>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-accent font-display text-sm text-accent-ink">
                  {initial}
                </span>
              </button>

              {menu && (
                <div
                  role="menu"
                  className="glass rise absolute end-0 mt-2 w-60 rounded-2xl p-2 shadow-xl"
                >
                  <div className="border-b border-line/70 px-3 py-2">
                    <p dir="auto" className="truncate text-sm font-medium">
                      {user?.name}
                    </p>
                    <p dir="ltr" className="truncate text-start text-xs text-muted">
                      {user?.email}
                    </p>
                  </div>

                  <Link
                    to="/dashboard"
                    role="menuitem"
                    onClick={() => setMenu(false)}
                    className="mt-1 block rounded-xl px-3 py-2 text-sm transition hover:bg-surface2"
                  >
                    المقررات
                  </Link>
                  <button
                    role="menuitem"
                    onClick={logout}
                    className="block w-full rounded-xl px-3 py-2 text-start text-sm text-bad transition hover:bg-bad/10"
                  >
                    تسجيل الخروج
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            onClick={() => setOpen(!open)}
            aria-label="القائمة"
            aria-expanded={open}
            className="grid h-9 w-9 place-items-center rounded-xl border border-line text-muted transition hover:border-accent hover:text-accent md:hidden"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <div className="space-y-1 border-t border-line/70 px-5 py-3 md:hidden">
          {variant === 'public' ? (
            <>
              {publicLinks.map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-3 py-2.5 text-sm text-muted transition hover:bg-surface2 hover:text-ink"
                >
                  {link.label}
                </a>
              ))}

              <div className="flex gap-2 pt-2">
                {user ? (
                  <Link to="/dashboard" className={linkButton('primary', 'flex-1')}>
                    افتح لوحتك
                  </Link>
                ) : (
                  <>
                    <Link to="/login" className={linkButton('ghost', 'flex-1')}>
                      تسجيل الدخول
                    </Link>
                    <Link to="/register" className={linkButton('primary', 'flex-1')}>
                      ابدأ الآن
                    </Link>
                  </>
                )}
              </div>
            </>
          ) : (
            appLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm transition hover:bg-surface2"
              >
                {link.label}
              </NavLink>
            ))
          )}
        </div>
      )}
    </header>
  )
}