import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import RichText from '../components/RichText'
import { api, ApiError } from '../lib/api'
import type {
  AnswerResult,
  Attempt,
  AttemptSummary,
  QuizQuestion,
} from '../lib/types'

type Value = number | boolean

const labelOf = (q: QuizQuestion, answer: Value) =>
  q.type === 'mcq' ? (q.options?.[answer as number] ?? '') : answer ? 'صح' : 'خطأ'

export default function QuizPage() {
  const { attemptId } = useParams()
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [summary, setSummary] = useState<AttemptSummary | null>(null)
  const [index, setIndex] = useState(0)
  const [chosen, setChosen] = useState<Value | null>(null)
  const [result, setResult] = useState<AnswerResult | null>(null)
  const [reported, setReported] = useState(false)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api<Attempt>(`/attempts/${attemptId}`)
      .then((data) => {
        setAttempt(data)
        const open = data.questions.findIndex(
          (q) => !data.answered_ids.includes(q.id),
        )
        setIndex(open === -1 ? data.questions.length : open)
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) setNotFound(true)
        else setError('تعذّر تحميل الاختبار.')
      })
      .finally(() => setLoading(false))
  }, [attemptId])

  const finished = attempt !== null && index >= attempt.questions.length

  useEffect(() => {
    if (!finished) return

    api<AttemptSummary>(`/attempts/${attemptId}`)
      .then(setSummary)
      .catch(() => setError('تعذّر تحميل النتيجة.'))
  }, [finished, attemptId])

  if (loading) return <p className="p-8 text-slate-500">جارٍ التحميل...</p>

  if (notFound || !attempt) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <p className="text-lg">{error || 'الاختبار غير موجود.'}</p>
        <Link to="/dashboard" className="underline">
          العودة إلى المقررات
        </Link>
      </div>
    )
  }

  const total = attempt.questions.length
  const current = attempt.questions[index]

  const submit = async (response: Value) => {
    if (!current || result || submitting) return

    setChosen(response)
    setSubmitting(true)
    setError('')

    try {
      const res = await api<AnswerResult>(`/attempts/${attempt.id}/answers`, {
        method: 'POST',
        body: JSON.stringify({ question_id: current.id, response }),
      })
      setResult(res)
    } catch (err) {
      setChosen(null)
      setError(
        err instanceof ApiError && err.status === 409
          ? 'سبق أن أجبت عن هذا السؤال.'
          : 'تعذّر إرسال الإجابة، حاول مرة أخرى.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const report = async () => {
    try {
      await api(`/questions/${current.id}/report`, { method: 'POST' })
      setReported(true)
    } catch {
      setError('تعذّر إرسال البلاغ.')
    }
  }

  const next = () => {
    setResult(null)
    setChosen(null)
    setReported(false)
    setError('')
    setIndex(index + 1)
  }

  const classFor = (value: Value) => {
    const base = 'w-full rounded-xl border px-4 py-3 text-right transition '

    if (!result) return base + 'border-slate-300 bg-white hover:border-slate-800'
    if (value === result.correct_answer) return base + 'border-green-600 bg-green-50'
    if (value === chosen) return base + 'border-red-500 bg-red-50'

    return base + 'border-slate-200 bg-white opacity-60'
  }

  const backLink = (
    <Link to={`/lectures/${attempt.lecture_id}`} className="text-sm underline">
      العودة إلى المحاضرة
    </Link>
  )

  // شاشة النتيجة ومراجعة الأخطاء
  if (finished) {
    const mistakes = (summary?.answers ?? [])
      .filter((a) => !a.is_correct)
      .map((a) => ({
        answer: a,
        question: attempt.questions.find((q) => q.id === a.question_id),
      }))

    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white px-6 py-4 shadow-sm">{backLink}</header>

        <main className="mx-auto max-w-2xl space-y-6 p-6">
          <div className="rounded-2xl bg-white p-6 text-center shadow">
            <p className="text-slate-600">نتيجتك</p>
            <p className="mt-1 text-4xl font-bold">
              {summary ? `${summary.score.correct} من ${summary.score.total}` : '...'}
            </p>
            <p className="mt-3 text-sm text-slate-500">
              تحدّثت نسبة فهمك لكل مفهوم في صفحة المحاضرة.
            </p>
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
          )}

          {summary && mistakes.length === 0 && (
            <p className="rounded-2xl bg-green-50 p-5 text-center text-green-800">
              أجبت عن كل الأسئلة إجابة صحيحة. أحسنت!
            </p>
          )}

          {mistakes.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-lg font-semibold">راجع أخطاءك</h2>

              {mistakes.map(({ answer, question }) =>
                question ? (
                  <article
                    key={answer.question_id}
                    className="space-y-2 rounded-2xl bg-white p-5 shadow"
                  >
                    <p className="text-xs text-slate-500" dir="auto">
                      المفهوم: {question.concept.title}
                    </p>
                    <p dir="auto" className="font-medium">
                      <RichText text={question.prompt} />
                    </p>
                    <p className="text-sm text-red-700">
                      إجابتك: <RichText text={labelOf(question, answer.response)} />
                    </p>
                    <p className="text-sm text-green-700">
                      الصحيح: <RichText text={labelOf(question, answer.correct_answer)} />
                    </p>
                    <blockquote
                      dir="auto"
                      className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600"
                    >
                      من محاضرتك: <RichText text={answer.evidence} />
                    </blockquote>
                  </article>
                ) : null,
              )}
            </section>
          )}
        </main>
      </div>
    )
  }

  const choices: { value: Value; label: string }[] =
    current.type === 'mcq'
      ? (current.options ?? []).map((label, i) => ({ value: i, label }))
      : [
          { value: true, label: 'صح' },
          { value: false, label: 'خطأ' },
        ]

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="flex items-center justify-between bg-white px-6 py-4 shadow-sm">
        {backLink}
        <span className="text-sm text-slate-600">
          سؤال {index + 1} من {total}
        </span>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 p-6">
        <div className="h-2 rounded-full bg-slate-200">
          <div
            className="h-2 rounded-full bg-slate-800 transition-all"
            style={{ width: `${(index / total) * 100}%` }}
          />
        </div>

        <article className="space-y-4 rounded-2xl bg-white p-6 shadow">
          <p className="text-xs text-slate-500" dir="auto">
            المفهوم: {current.concept.title}
          </p>

          <h1 dir="auto" className="text-lg font-semibold">
            {current.type === 'tf' && (
              <span className="mb-1 block text-sm font-normal text-slate-500">
                هل العبارة التالية صحيحة؟
              </span>
            )}
            <RichText text={current.prompt} />
          </h1>

          <div className="space-y-2">
            {choices.map((c) => (
              <button
                key={String(c.value)}
                onClick={() => submit(c.value)}
                disabled={submitting || result !== null}
                dir="auto"
                className={classFor(c.value)}
              >
                <RichText text={c.label} />
              </button>
            ))}
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
          )}

          {result && (
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <p
                className={`font-semibold ${
                  result.is_correct ? 'text-green-700' : 'text-red-700'
                }`}
              >
                {result.is_correct ? 'إجابة صحيحة' : 'إجابة غير صحيحة'}
              </p>

              <blockquote
                dir="auto"
                className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600"
              >
                من محاضرتك: <RichText text={result.evidence} />
              </blockquote>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={next}
                  className="rounded-lg bg-slate-800 px-4 py-2 text-white"
                >
                  {index + 1 < total ? 'السؤال التالي' : 'عرض النتيجة'}
                </button>

                {reported ? (
                  <span className="text-sm text-slate-500">
                    شكراً، استُبعد هذا السؤال من حسابك.
                  </span>
                ) : (
                  <button
                    onClick={report}
                    className="text-sm text-slate-500 underline"
                  >
                    أبلغ عن مشكلة في هذا السؤال
                  </button>
                )}
              </div>
            </div>
          )}
        </article>
      </main>
    </div>
  )
}