import {
  useCallback,
  useEffect,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react'
import { Link, useParams } from 'react-router-dom'
import AppShell from '../components/AppShell'
import GlowCard from '../components/GlowCard'
import LoopRing from '../components/LoopRing'
import PdfImport from '../components/PdfImport'
import { Alert, Button, Chip, inputClass } from '../components/ui'
import { api, ApiError } from '../lib/api'
import type { Course, Lecture, LectureSummary } from '../lib/types'
import { useDocumentTitle } from '../lib/useDocumentTitle'


type Tone = 'good' | 'warn' | 'muted'

const statusMeta: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'في الانتظار', tone: 'muted' },
  processing: { label: 'جارٍ التحليل', tone: 'muted' },
  ready: { label: 'جاهزة', tone: 'good' },
  failed: { label: 'فشل التحليل', tone: 'warn' },
}

const describe = (err: unknown, fallback: string) =>
  err instanceof ApiError && err.status === 422
    ? (Object.values(err.errors)[0]?.[0] ?? fallback)
    : fallback

const overall = (lecture: LectureSummary) => {
  const values = (lecture.ring ?? [])
    .map((r) => r.value)
    .filter((v): v is number => v !== null)

  return values.length === 0
    ? null
    : Math.round(values.reduce((a, b) => a + b, 0) / values.length)
}

const busy = (lecture: LectureSummary) =>
  lecture.status === 'pending' ||
  lecture.status === 'processing' ||
  lecture.quiz_status === 'pending' ||
  lecture.quiz_status === 'processing'

export default function CoursePage() {
  useDocumentTitle('المقرر')
  const { courseId } = useParams()
  const [course, setCourse] = useState<Course | null>(null)
  const [lectures, setLectures] = useState<LectureSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [mode, setMode] = useState<'text' | 'pdf'>('text')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setLectures(await api<LectureSummary[]>(`/courses/${courseId}/lectures`))
    } catch {
      // نترك القائمة كما هي، وسنحاول في الدورة التالية
    }
  }, [courseId])

  useEffect(() => {
    Promise.all([
      api<Course>(`/courses/${courseId}`),
      api<LectureSummary[]>(`/courses/${courseId}/lectures`),
    ])
      .then(([c, l]) => {
        setCourse(c)
        setLectures(l)
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) setNotFound(true)
        else setError('تعذّر تحميل البيانات.')
      })
      .finally(() => setLoading(false))
  }, [courseId])

  // نحدّث القائمة وحدها طالما هناك محاضرة قيد التحليل أو إعداد الأسئلة
  const anyBusy = lectures.some(busy)

  useEffect(() => {
    if (!anyBusy) return

    const timer = setInterval(refresh, 6000)

    return () => clearInterval(timer)
  }, [anyBusy, refresh])

  // يُستخدم من نموذج النص ومن استيراد PDF، وأي خطأ يُرمى لمن استدعاه
  const createLecture = async (lectureTitle: string, lectureContent: string) => {
    const lecture = await api<Lecture>(`/courses/${courseId}/lectures`, {
      method: 'POST',
      body: JSON.stringify({ title: lectureTitle, content: lectureContent }),
    })

    setLectures((current) => [lecture, ...current])
  }

  const onAdd = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)

    try {
      await createLecture(title, content)
      setTitle('')
      setContent('')
    } catch (err) {
      setError(describe(err, 'تعذّر إضافة المحاضرة.'))
    } finally {
      setSaving(false)
    }
  }

  const onDelete = async (id: number) => {
    if (!confirm('هل تريد حذف هذه المحاضرة؟')) return

    setError('')

    try {
      await api(`/lectures/${id}`, { method: 'DELETE' })
      setLectures((current) => current.filter((l) => l.id !== id))
    } catch {
      setError('تعذّر حذف المحاضرة.')
    }
  }

  if (loading) {
    return (
      <AppShell>
        <p className="text-muted">جارٍ التحميل...</p>
      </AppShell>
    )
  }

  if (notFound) {
    return (
      <AppShell>
        <div className="grid place-items-center gap-3 py-20">
          <p className="font-display text-xl">المقرر غير موجود.</p>
          <Link to="/dashboard" className="text-accent underline">
            العودة إلى المقررات
          </Link>
        </div>
      </AppShell>
    )
  }

  const tabClass = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-sm transition ${
      active
        ? 'bg-accent text-accent-ink'
        : 'border border-line text-muted hover:border-accent hover:text-accent'
    }`

  return (
    <AppShell>
      <Link
        to="/dashboard"
        className="text-sm text-muted transition hover:text-accent"
      >
        ← المقررات
      </Link>

      <div className="rise mt-3">
        <h1 dir="auto" className="font-display text-4xl">
          {course?.title}
        </h1>
        {course?.description && (
          <p dir="auto" className="mt-2 max-w-2xl text-muted">
            {course.description}
          </p>
        )}
      </div>

      {error && (
        <div className="mt-6">
          <Alert>{error}</Alert>
        </div>
      )}

      <section className="glass mt-8 space-y-5 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl">إضافة محاضرة</h2>

          <div className="flex gap-2">
            <button
              onClick={() => setMode('text')}
              className={tabClass(mode === 'text')}
            >
              لصق نص
            </button>
            <button
              onClick={() => setMode('pdf')}
              className={tabClass(mode === 'pdf')}
            >
              رفع PDF
            </button>
          </div>
        </div>

        {mode === 'text' ? (
          <form onSubmit={onAdd} className="space-y-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان المحاضرة"
              required
              className={inputClass}
            />
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="الصق نص المحاضرة هنا (20 حرفاً على الأقل)"
              rows={8}
              required
              dir="auto"
              className={`${inputClass} leading-7`}
            />
            <Button type="submit" disabled={saving}>
              {saving ? 'جارٍ الحفظ...' : 'حفظ المحاضرة'}
            </Button>
          </form>
        ) : (
          <PdfImport onSave={createLecture} />
        )}
      </section>

      <div className="mt-8">
        {lectures.length === 0 ? (
          <div className="glass grid place-items-center gap-4 rounded-2xl border-dashed p-14 text-center">
            <LoopRing
              segments={[{ value: null }, { value: null }, { value: null }, { value: null }]}
              size={100}
              stroke={8}
              label="حلقة فارغة"
            />
            <div>
              <p className="font-display text-xl">لا محاضرات هنا بعد</p>
              <p className="mt-1 text-sm text-muted">
                الصق نصاً أو ارفع PDF لتبدأ أول حلقة.
              </p>
            </div>
          </div>
        ) : (
          <ul className="space-y-4">
            {lectures.map((lecture, i) => {
              const meta = statusMeta[lecture.status] ?? {
                label: lecture.status,
                tone: 'muted' as Tone,
              }
              const ring = lecture.ring ?? []
              const percent = overall(lecture)
              const working = lecture.status === 'pending' || lecture.status === 'processing'
              const hasDue = ring.some((r) => r.due)

              return (
                <li
                  key={lecture.id}
                  className="rise"
                  style={{ '--i': i } as CSSProperties}
                >
                  <GlowCard>
                    <div className="flex items-center gap-4">
                      <LoopRing
                        segments={
                          ring.length > 0
                            ? ring
                            : [{ value: null }, { value: null }, { value: null }, { value: null }]
                        }
                        size={68}
                        stroke={7}
                        label="حلقة فهم المحاضرة"
                      >
                        {working ? (
                          <div className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" />
                        ) : (
                          <span className="text-xs font-medium">
                            {percent === null ? '—' : `${percent}%`}
                          </span>
                        )}
                      </LoopRing>

                      <div className="min-w-0 flex-1">
                        <h3 dir="auto" className="font-display text-lg leading-snug">
                          <Link
                            to={`/lectures/${lecture.id}`}
                            className="after:absolute after:inset-0 after:content-['']"
                          >
                            {lecture.title}
                          </Link>
                        </h3>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <Chip tone={meta.tone}>{meta.label}</Chip>
                          {(lecture.questions_count ?? 0) > 0 && (
                            <Chip>{lecture.questions_count} سؤالاً</Chip>
                          )}
                          {hasDue && <Chip tone="warn">تحتاج مراجعة</Chip>}
                          <span className="text-xs text-muted">
                            {new Date(lecture.created_at).toLocaleDateString('ar')}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => onDelete(lecture.id)}
                        className="relative z-10 text-sm text-bad/80 hover:text-bad"
                      >
                        حذف
                      </button>
                    </div>
                  </GlowCard>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </AppShell>
  )
}