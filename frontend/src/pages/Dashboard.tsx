import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../components/AppShell'
import GlowCard from '../components/GlowCard'
import LoopRing from '../components/LoopRing'
import { Alert, Button, inputClass } from '../components/ui'
import { api, ApiError } from '../lib/api'
import type { Course } from '../lib/types'

export default function Dashboard() {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api<Course[]>('/courses')
      .then(setCourses)
      .catch(() => setError('تعذّر تحميل المقررات.'))
      .finally(() => setLoading(false))
  }, [])

  const onAdd = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)

    try {
      const course = await api<Course>('/courses', {
        method: 'POST',
        body: JSON.stringify({ title, description: description || null }),
      })

      setCourses([course, ...courses])
      setTitle('')
      setDescription('')
      setAdding(false)
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 422
          ? (Object.values(err.errors)[0]?.[0] ?? 'بيانات غير صالحة.')
          : 'تعذّر إضافة المقرر.',
      )
    } finally {
      setSaving(false)
    }
  }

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

        <Button onClick={() => setAdding(!adding)}>
          {adding ? 'إغلاق' : 'مقرر جديد'}
        </Button>
      </div>

      {error && (
        <div className="mt-6">
          <Alert>{error}</Alert>
        </div>
      )}

      {adding && (
        <form onSubmit={onAdd} className="rise glass mt-6 space-y-4 rounded-2xl p-5">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="اسم المقرر"
            required
            className={inputClass}
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="وصف اختياري"
            rows={2}
            className={inputClass}
          />
          <Button type="submit" disabled={saving}>
            {saving ? 'جارٍ الإضافة...' : 'إضافة المقرر'}
          </Button>
        </form>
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
                أنشئ أول مقرر لتبدأ بإضافة محاضراتك.
              </p>
            </div>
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