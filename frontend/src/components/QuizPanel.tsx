import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, ApiError } from '../lib/api'
import type { Attempt, LectureDetail, Mastery } from '../lib/types'

interface Props {
  lecture: LectureDetail
  onChange: () => Promise<void>
}

const barColor = (value: number) =>
  value < 50 ? 'bg-red-500' : value < 80 ? 'bg-amber-500' : 'bg-green-600'

export default function QuizPanel({ lecture, onChange }: Props) {
  const navigate = useNavigate()
  const [mastery, setMastery] = useState<Mastery | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const building =
    lecture.quiz_status === 'pending' || lecture.quiz_status === 'processing'
  const hasQuestions = lecture.questions_count > 0
  const hasHistory = mastery?.concepts.some((c) => c.answered > 0) ?? false

  useEffect(() => {
    if (!hasQuestions) return

    api<Mastery>(`/lectures/${lecture.id}/mastery`)
      .then(setMastery)
      .catch(() => setMastery(null))
  }, [lecture.id, hasQuestions])

  const build = async () => {
    setBusy(true)
    setError('')
    try {
      await api(`/lectures/${lecture.id}/quiz`, { method: 'POST' })
      await onChange()
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? err.message
          : 'تعذّر بدء إعداد الأسئلة.',
      )
    } finally {
      setBusy(false)
    }
  }

  const start = async (mode: 'full' | 'review') => {
    setBusy(true)
    setError('')
    try {
      const attempt = await api<Attempt>(`/lectures/${lecture.id}/attempts`, {
        method: 'POST',
        body: JSON.stringify({ mode }),
      })
      navigate(`/attempts/${attempt.id}`)
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? err.message
          : 'تعذّر بدء الاختبار.',
      )
      setBusy(false)
    }
  }

  return (
    <section className="space-y-4 rounded-2xl bg-white p-5 shadow">
      <h2 className="text-lg font-semibold">اختبر فهمك</h2>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      {building && (
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-800" />
          جارٍ إعداد أسئلة الاختبار ({lecture.questions_count} سؤالاً حتى الآن).
          قد يستغرق من عشر دقائق إلى نصف ساعة، ويمكنك ترك الصفحة.
        </div>
      )}

      {!building && !hasQuestions && (
        <div className="space-y-2">
          {lecture.quiz_status === 'failed' && (
            <p className="text-sm text-amber-800">
              لم نستطع إعداد أسئلة موثوقة هذه المرة.
            </p>
          )}
          <button
            onClick={build}
            disabled={busy}
            className="rounded-lg bg-slate-800 px-4 py-2 text-white disabled:opacity-60"
          >
            {busy ? 'جارٍ الإرسال...' : 'حضّر اختباراً لهذه المحاضرة'}
          </button>
        </div>
      )}

      {hasQuestions && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            {hasHistory && mastery && mastery.due_count > 0 && (
              <button
                onClick={() => start('review')}
                disabled={busy}
                className="rounded-lg bg-amber-600 px-4 py-2 text-white disabled:opacity-60"
              >
                راجع نقاط ضعفك ({mastery.due_count} مفاهيم)
              </button>
            )}

            <button
              onClick={() => start('full')}
              disabled={busy}
              className="rounded-lg bg-slate-800 px-4 py-2 text-white disabled:opacity-60"
            >
              اختبار شامل ({lecture.questions_count} سؤالاً)
            </button>

            {!building && (
              <button
                onClick={build}
                disabled={busy}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-60"
              >
                أعدّ أسئلة للمفاهيم الناقصة
              </button>
            )}
          </div>

          {hasHistory && mastery && mastery.due_count === 0 && (
            <p className="text-sm text-green-700">
              لا شيء يحتاج مراجعة الآن.
              {mastery.next_review_at &&
                ` موعد المراجعة القادم: ${new Date(mastery.next_review_at).toLocaleString('ar')}`}
            </p>
          )}
        </div>
      )}

      {mastery && (
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <div className="flex items-baseline justify-between">
            <span className="font-medium">نسبة فهمك للمحاضرة</span>
            <span className="text-2xl font-bold">
              {mastery.overall === null ? '—' : `${mastery.overall}%`}
            </span>
          </div>

          <ul className="space-y-2">
            {mastery.concepts.map((c) => (
              <li key={c.concept_id} className="text-sm">
                <div className="mb-1 flex justify-between gap-3">
                  <span dir="auto">
                    {c.title}
                    {c.due && c.answered > 0 && (
                      <span className="mr-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                        تحتاج مراجعة
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-slate-500">
                    {c.mastery === null
                      ? 'لم يُختبر بعد'
                      : `${c.mastery}% (${c.answered} إجابة)`}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  {c.mastery !== null && (
                    <div
                      className={`h-2 rounded-full ${barColor(c.mastery)}`}
                      style={{ width: `${c.mastery}%` }}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}