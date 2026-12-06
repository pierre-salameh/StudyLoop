import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, ApiError } from '../lib/api'
import type { Attempt, LectureDetail, Mastery } from '../lib/types'
import LoopRing from './LoopRing'
import { Alert, Button, Chip } from './ui'

interface Props {
  lecture: LectureDetail
  onChange: () => Promise<void>
}

const fillClass = (value: number) =>
  value < 50 ? 'bg-bad' : value < 80 ? 'bg-warn' : 'bg-good'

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
    <section className="glass space-y-5 rounded-2xl p-5">
      <div className="flex flex-wrap items-center gap-6">
        {mastery && (
          <LoopRing
            segments={mastery.concepts.map((c) => ({
              value: c.mastery,
              due: c.due && c.answered > 0,
            }))}
            size={150}
            stroke={11}
            label="حلقة فهمك للمحاضرة"
          >
            <div className="text-center">
              <div className="font-display text-3xl">
                {mastery.overall === null ? '—' : `${Math.round(mastery.overall)}%`}
              </div>
              <div className="text-xs text-muted">فهمك</div>
            </div>
          </LoopRing>
        )}

        <div className="min-w-60 flex-1 space-y-3">
          <h2 className="font-display text-xl">اختبر فهمك</h2>

          {error && <Alert>{error}</Alert>}

          {building && (
            <div className="flex items-center gap-3 text-sm text-muted">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" />
              جارٍ إعداد الأسئلة ({lecture.questions_count} حتى الآن). قد يستغرق من
              عشر دقائق إلى نصف ساعة، ويمكنك ترك الصفحة.
            </div>
          )}

          {!building && !hasQuestions && (
            <div className="space-y-2">
              {lecture.quiz_status === 'failed' && (
                <p className="text-sm text-warn">
                  لم نستطع إعداد أسئلة موثوقة هذه المرة.
                </p>
              )}
              <Button onClick={build} disabled={busy}>
                {busy ? 'جارٍ الإرسال...' : 'حضّر اختباراً لهذه المحاضرة'}
              </Button>
            </div>
          )}

          {hasQuestions && (
            <div className="flex flex-wrap gap-2">
              {hasHistory && mastery && mastery.due_count > 0 && (
                <Button
                  onClick={() => start('review')}
                  disabled={busy}
                  className="bg-warn text-bg"
                >
                  راجع نقاط ضعفك ({mastery.due_count})
                </Button>
              )}

              <Button onClick={() => start('full')} disabled={busy}>
                اختبار شامل ({lecture.questions_count})
              </Button>

              {!building && (
                <Button variant="ghost" onClick={build} disabled={busy}>
                  أعدّ أسئلة للمفاهيم الناقصة
                </Button>
              )}
            </div>
          )}

          {hasHistory && mastery && mastery.due_count === 0 && (
            <p className="text-sm text-good">
              لا شيء يحتاج مراجعة الآن.
              {mastery.next_review_at &&
                ` موعد المراجعة القادم: ${new Date(mastery.next_review_at).toLocaleString('ar')}`}
            </p>
          )}
        </div>
      </div>

      {mastery && (
        <ul className="space-y-3 border-t border-line/70 pt-4">
          {mastery.concepts.map((c) => (
            <li key={c.concept_id} className="text-sm">
              <div className="mb-1 flex items-center justify-between gap-3">
                <span dir="auto" className="flex flex-wrap items-center gap-2">
                  {c.title}
                  {c.due && c.answered > 0 && <Chip tone="warn">تحتاج مراجعة</Chip>}
                </span>
                <span className="shrink-0 text-muted">
                  {c.mastery === null
                    ? 'لم يُختبر بعد'
                    : `${c.mastery}% (${c.answered} إجابة)`}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-line/60">
                {c.mastery !== null && (
                  <div
                    className={`h-1.5 rounded-full ${fillClass(c.mastery)}`}
                    style={{ width: `${c.mastery}%` }}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}