import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import PdfImport from '../components/PdfImport'
import { Button, inputClass, linkButton } from '../components/ui'
import { api } from '../lib/api'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import StatePanel from '../components/StatePanel'
import { DEMO } from '../lib/demo'


type Lecture = { title: string; content: string }

export default function NewCourse() {
    useDocumentTitle('مقرر جديد')
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [mode, setMode] = useState<'pdf' | 'text'>('pdf')
  const [text, setText] = useState('')
    const [lectureTitle, setLectureTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [createdId, setCreatedId] = useState<number | null>(null)

  const ready = name.trim() !== ''

  // ينشئ المقرر، ثم المحاضرة الأولى إن وُجدت، ثم ينتقل إلى الصفحة المناسبة
  const create = async (lecture?: Lecture) => {
    setError('')
    setSaving(true)

    try {
      let courseId = createdId

      // إن فشلت المحاضرة بعد إنشاء المقرر لا نكرر إنشاء المقرر عند إعادة المحاولة
      if (courseId === null) {
        const course = await api<{ id: number }>('/courses', {
          method: 'POST',
          body: JSON.stringify({ title: name.trim() }),
        })

        courseId = course.id
        setCreatedId(course.id)
      }

      if (lecture) {
        const created = await api<{ id: number }>(`/courses/${courseId}/lectures`, {
          method: 'POST',
          body: JSON.stringify(lecture),
        })

        navigate(`/lectures/${created.id}`)
      } else {
        navigate(`/courses/${courseId}`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إتمام العملية، حاول مرة أخرى.')
      setSaving(false)

      throw err
    }
  }

  const createFromText = () => {
    create({ title: lectureTitle.trim() || 'المحاضرة الأولى', content: text }).catch(() => {})
  }

  const tab = (value: 'pdf' | 'text', label: string) => (
    <button
      type="button"
      onClick={() => setMode(value)}
      className={`rounded-full border px-4 py-1.5 text-sm transition ${
        mode === value
          ? 'border-accent bg-accent/10 text-accent'
          : 'border-line text-muted hover:text-ink'
      }`}
    >
      {label}
    </button>
  )


    if (DEMO) {
    return (
      <AppShell>
        <div className="mx-auto mt-6 max-w-2xl">
          <StatePanel
            kind="empty"
            title="إنشاء المقررات غير متاح في النسخة التجريبية"
            text="استخراج المفاهيم وتوليد الشروح والأسئلة يحتاج نماذج ذكاء اصطناعي تعمل على جهازك. جرّب المحاضرة الجاهزة في مكتبتك، أو شغّل المشروع محلياً لتضيف محاضراتك."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Link to="/dashboard" className={linkButton('primary')}>
                  العودة إلى مكتبتي
                </Link>
                <a
                  href="https://github.com/pierre-salameh/StudyLoop"
                  target="_blank"
                  rel="noreferrer"
                  className={linkButton('ghost')}
                >
                  تشغيل المشروع محلياً
                </a>
              </div>
            }
          />
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <Link to="/dashboard" className="text-sm text-muted transition hover:text-ink">
        → المقررات
      </Link>

      <div className="mx-auto mt-4 max-w-2xl space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-4xl">مقرر جديد</h1>
          <p className="text-muted">
            اكتب اسم المقرر وأضف محاضرته الأولى في هذه الصفحة نفسها، وننتقل بك مباشرة
            إلى التحليل.
          </p>
        </div>

        <div className="glass space-y-6 rounded-3xl p-6">
          <label className="block space-y-2">
            <span className="text-sm text-muted">اسم المقرر</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={255}
              placeholder="مثال: تطوير الويب"
              className={inputClass}
              autoFocus
            />
          </label>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted">المحاضرة الأولى</span>
              {tab('pdf', 'رفع ملف PDF')}
              {tab('text', 'لصق نص')}
            </div>

            {!ready ? (
              <div className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
                اكتب اسم المقرر أولاً لتفعيل رفع المحاضرة.
              </div>
            ) : mode === 'pdf' ? (
              <PdfImport onSave={(title, content) => create({ title, content })} />
            ) : (
              <div className="space-y-3">

                <input
                  value={lectureTitle}
                  onChange={(e) => setLectureTitle(e.target.value)}
                  maxLength={255}
                  placeholder="عنوان المحاضرة (اختياري)"
                  className={inputClass}
                />
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={10}
                  placeholder="الصق نص المحاضرة هنا"
                  className={inputClass}
                />
                <Button onClick={createFromText} disabled={saving || text.trim().length < 20}>
                  {saving ? 'جارٍ الإنشاء…' : 'إنشاء المقرر وتحليل المحاضرة'}
                </Button>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">
              {error}
              {createdId !== null && (
                <Link to={`/courses/${createdId}`} className="ms-2 underline">
                  افتح المقرر
                </Link>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-4">
            <p className="text-xs text-muted">
              تستطيع إضافة محاضرات أخرى لاحقاً من صفحة المقرر.
            </p>
            <Button
              variant="ghost"
              onClick={() => create().catch(() => {})}
              disabled={!ready || saving}
            >
              إنشاء المقرر فقط
            </Button>
          </div>
        </div>
      </div>
    </AppShell>
  )
}