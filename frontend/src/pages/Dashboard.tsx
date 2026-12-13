import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import AppShell from '../components/AppShell'
import CourseVolume from '../components/CourseVolume'
import LoopRing from '../components/LoopRing'
import StatePanel from '../components/StatePanel'
import { Alert, Button, linkButton } from '../components/ui'
import { api } from '../lib/api'
import type { Course } from '../lib/types'
import { useDocumentTitle } from '../lib/useDocumentTitle'

const ar = (n: number) => n.toLocaleString('ar')

export default function Dashboard() {
  const { user } = useAuth()
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [error, setError] = useState('')

    const shelfRef = useRef<HTMLUListElement>(null)
  const [columns, setColumns] = useState(4)

  // نعرف عدد أعمدة الرفّ الحالي لنُكمل الصف الأخير بألواح فارغة فيبدو الرفّ ممتداً
  useEffect(() => {
    const el = shelfRef.current

    if (!el) return

      const update = () =>
      setColumns(Math.max(1, getComputedStyle(el).gridTemplateColumns.split(' ').length))

    update()

    const observer = new ResizeObserver(update)

    observer.observe(el)

    return () => observer.disconnect()
  }, [loadFailed, loading])

  useDocumentTitle('مكتبتي')

  const load = useCallback(() => {
    setLoading(true)
    setLoadFailed(false)
    setError('')

    api<Course[]>('/courses')
      .then(setCourses)
      .catch((err) => {
        setLoadFailed(true)
        setError(err instanceof Error ? err.message : 'تعذّر تحميل المقررات.')
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const onDelete = async (id: number) => {
    if (!confirm('هل تريد حذف هذا المقرر مع كل محاضراته؟')) return

    setError('')

    try {
      await api(`/courses/${id}`, { method: 'DELETE' })
      setCourses(courses.filter((c) => c.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر حذف المقرر.')
    }
  }

  const totalLectures = courses.reduce((n, c) => n + (c.lectures_count ?? 0), 0)
  const totalDue = courses.reduce((n, c) => n + (c.due_count ?? 0), 0)
  const dueCourses = courses.filter((c) => (c.due_count ?? 0) > 0)
  const top = [...dueCourses].sort((a, b) => (b.due_count ?? 0) - (a.due_count ?? 0))[0]

  const scored = courses.map((c) => c.mastery).filter((m): m is number => m != null)
  const overall = scored.length > 0 ? scored.reduce((a, b) => a + b, 0) / scored.length : null

  const first = user?.name.trim().split(/\s+/)[0] ?? ''
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'صباح الخير' : hour < 18 ? 'طاب نهارك' : 'مساء الخير'

  const summary =
    totalDue > 0
      ? `تنتظر مراجعتك ${ar(totalDue)} من المفاهيم في ${ar(dueCourses.length)} من المقررات.`
      : totalLectures > 0
        ? 'لا شيء ينتظر مراجعتك اليوم.'
        : `${ar(courses.length)} من المقررات على رفّك. أضف محاضرة لتبدأ الحلقة.`

  const slots = 1 + courses.length
  const fillers = loading ? 0 : (columns - (slots % columns)) % columns

  return (
    <AppShell>
      <div className="rise space-y-2">
        <h1 className="font-display text-4xl">مكتبتي</h1>
        <p className="text-muted">كل مقرر كتاب على رفّك، وكل محاضرة فصل فيه.</p>
      </div>

      {loadFailed ? (
        <div className="mt-8">
          <StatePanel
            kind="error"
            title="تعذّر تحميل مكتبتك"
            text={error}
            action={<Button onClick={load}>إعادة المحاولة</Button>}
          />
        </div>
      ) : (
        <>
          {error && (
            <div className="mt-6">
              <Alert>{error}</Alert>
            </div>
          )}

          {!loading && courses.length > 0 && (
            <div className="rise glass mt-8 flex flex-wrap items-center justify-between gap-5 rounded-3xl p-5">
              <div className="flex items-center gap-5">
                <LoopRing
                  segments={courses.map((c) => ({
                    value: c.mastery ?? null,
                    due: (c.due_count ?? 0) > 0,
                  }))}
                  size={84}
                  stroke={10}
                  label="حلقة مكتبتك"
                >
                  <span className="font-display text-lg">
                    {overall === null ? '—' : `${Math.round(overall)}%`}
                  </span>
                </LoopRing>

                <div className="space-y-1">
                  <p className="font-display text-2xl">
                    {greeting}، {first}
                  </p>
                  <p className="text-sm leading-7 text-muted">{summary}</p>
                </div>
              </div>

              {top && (
                <Link to={`/courses/${top.id}`} className={linkButton('primary', 'max-w-64')}>
                  <span dir="auto" className="truncate">
                    افتح «{top.title}»
                  </span>
                </Link>
              )}
            </div>
          )}

          <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] ref={shelfRef}">
            {!loading && (
              <li className="shelf-cell rise" style={{ '--i': 0 } as CSSProperties}>
                <div className="mx-auto w-full max-w-[190px]">
                  <Link to="/courses/new" className="volume-empty">
                    <span className="grid h-12 w-12 place-items-center rounded-full border border-current text-2xl leading-none">
                      +
                    </span>
                    <span className="font-display text-lg">كتاب جديد</span>
                    <span className="px-4 text-center text-xs leading-5 opacity-80">
                      أضف مقرراً ومحاضرته الأولى في صفحة واحدة
                    </span>
                  </Link>
                </div>
              </li>
            )}

            {loading
              ? [0, 1, 2, 3].map((i) => (
                  <li key={i} className="shelf-cell">
                    <div className="mx-auto w-full max-w-[190px]">
                      <div className="aspect-[5/7] animate-pulse rounded-xl bg-surface2/60" />
                    </div>
                  </li>
                ))
              : courses.map((course, i) => (
                  <CourseVolume
                    key={course.id}
                    course={course}
                    index={i + 1}
                    onDelete={onDelete}
                  />
                ))}


            {!loading &&
              Array.from({ length: fillers }, (_, i) => (
                <li key={`filler-${i}`} aria-hidden="true" className="shelf-cell" />
              ))}
          </ul>

          {!loading && courses.length === 0 && (
            <p className="mt-2 text-center text-sm text-muted">
              رفّك فارغ. ابدأ بأول كتاب ليبدأ ملء الحلقة.
            </p>
          )}
        </>
      )}
    </AppShell>
  )
}