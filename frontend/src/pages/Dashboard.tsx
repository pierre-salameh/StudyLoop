import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../components/AppShell'
import GlowCard from '../components/GlowCard'
import LoopRing from '../components/LoopRing'
import { Alert, linkButton } from '../components/ui'
import { api } from '../lib/api'
import type { Course } from '../lib/types'

export default function Dashboard() {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api<Course[]>('/courses')
      .then(setCourses)
      .catch(() => setError('تعذّر تحميل المقررات.'))
      .finally(() => setLoading(false))
  }, [])

  const onDelete = async (id: number) => {
    if (!confirm('هل تريد حذف هذا المقرر مع كل محاضراته؟')) return

    setError('')

    try {
      await api(`/courses/${id}`, { method: 'DELETE' })
      setCourses(courses.filter((c) => c.id !== id))
    } catch {
      setError('تعذّر حذف المقرر.')
    }
  }

  return (
    <AppShell>
      <div className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">مقرراتي</h1>
          <p className="mt-2 text-muted">
            كل مقرر يضم محاضراتك، وكل محاضرة تتحول إلى حلقة فهم.
          </p>
        </div>

        <Link to="/courses/new" className={linkButton('primary')}>
          مقرر جديد
        </Link>
      </div>

      {error && (
        <div className="mt-6">
          <Alert>{error}</Alert>
        </div>
      )}

      <div className="mt-8">
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="glass h-36 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="rise glass grid place-items-center gap-4 rounded-2xl border-dashed p-14 text-center">
            <LoopRing
              segments={[{ value: null }, { value: null }, { value: null }, { value: null }]}
              size={110}
              stroke={9}
              label="حلقة فارغة"
            />
            <div>
              <p className="font-display text-xl">الحلقة ما زالت مفتوحة</p>
              <p className="mt-1 text-sm text-muted">
                أنشئ أول مقرر وأضف محاضرته في خطوة واحدة.
              </p>
            </div>
            <Link to="/courses/new" className={linkButton('primary')}>
              أنشئ أول مقرر
            </Link>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {courses.map((course, i) => (
              <li
                key={course.id}
                className="rise"
                style={{ '--i': i } as CSSProperties}
              >
                <GlowCard className="h-full">
                  <div className="flex h-full flex-col justify-between gap-4">
                    <div>
                      <h2 className="font-display text-xl">
                        <Link
                          to={`/courses/${course.id}`}
                          className="after:absolute after:inset-0 after:content-['']"
                        >
                          {course.title}
                        </Link>
                      </h2>
                      {course.description && (
                        <p className="mt-2 line-clamp-2 text-sm text-muted">
                          {course.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted">
                        {course.lectures_count ?? 0} محاضرات
                      </span>
                      <button
                        onClick={() => onDelete(course.id)}
                        className="relative z-10 text-bad/80 hover:text-bad"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                </GlowCard>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  )
}