import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import EvidenceLens from '../components/EvidenceLens'
import LoopRing from '../components/LoopRing'
import RichText from '../components/RichText'
import ThemeToggle from '../components/ThemeToggle'
import { Alert, Button, Chip } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { useDocumentTitle } from '../lib/useDocumentTitle'

import type {
  AnswerResult,
  AttemptSummary,
  LectureDetail,
  Mastery,
  QuizQuestion,
} from '../lib/types'

type Value = number | boolean
type Answer = AttemptSummary['answers'][number]

const labelOf = (q: QuizQuestion, answer: Value) =>
  q.type === 'mcq' ? (q.options?.[answer as number] ?? '') : answer ? 'صح' : 'خطأ'

// نستخدم رمز المفتاح (code) لا الحرف، فيعمل مع لوحة المفاتيح العربية والإنجليزية
const KEYS: Record<string, number> = {
  Digit1: 0,
  Digit2: 1,
  Digit3: 2,
  Digit4: 3,
  Numpad1: 0,
  Numpad2: 1,
  Numpad3: 2,
  Numpad4: 3,
}

// المكوّن الخارجي يعيد تهيئة الجلسة كاملة عند تغيّر رقم الاختبار
export default function QuizPage() {
  useDocumentTitle('الاختبار')
  const { attemptId } = useParams()

  return <QuizSession key={attemptId} attemptId={attemptId} />
}

function QuizSession({ attemptId }: { attemptId: string | undefined }) {
  const navigate = useNavigate()
  const beforeKey = `studyloop_before_${attemptId}`

  const [attempt, setAttempt] = useState<AttemptSummary | null>(null)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [content, setContent] = useState<string | null>(null)
  const [index, setIndex] = useState(0)
  const [chosen, setChosen] = useState<Value | null>(null)
  const [result, setResult] = useState<AnswerResult | null>(null)
  const [reported, setReported] = useState(false)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const [after, setAfter] = useState<Mastery | null>(null)
  const [before, setBefore] = useState<Mastery | null>(null)

  useEffect(() => {
    api<AttemptSummary>(`/attempts/${attemptId}`)
      .then((data) => {
        setAttempt(data)
        setAnswers(data.answers)

        const open = data.questions.findIndex(
          (q) => !data.answered_ids.includes(q.id),
        )
        setIndex(open === -1 ? data.questions.length : open)

        // لقطة "قبل الاختبار" لنعرض التغيّر في فهمك عند النهاية
        if (data.answered_ids.length === 0) {
          api<Mastery>(`/lectures/${data.lecture_id}/mastery`)
            .then((m) => {
              try {
                sessionStorage.setItem(beforeKey, JSON.stringify(m))
              } catch {
                // التخزين غير متاح، فلن نعرض التغيّر
              }
            })
            .catch(() => undefined)
        }

        // نص المحاضرة لعدسة الدليل
        api<LectureDetail>(`/lectures/${data.lecture_id}`)
          .then((lecture) => setContent(lecture.content))
          .catch(() => setContent(null))
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) setNotFound(true)
        else setError('تعذّر تحميل الاختبار.')
      })
      .finally(() => setLoading(false))
  }, [attemptId, beforeKey])

  const questions = attempt?.questions ?? []
  const total = questions.length
  const current = questions[index]
  const finished = attempt !== null && index >= total

  const outcomes = useMemo(
    () =>
      questions.map(
        (q) => answers.find((a) => a.question_id === q.id)?.is_correct ?? null,
      ),
    [questions, answers],
  )

  // عند النهاية: فهمك الآن، ومعه لقطة ما قبل الاختبار إن وُجدت
  useEffect(() => {
    if (!finished || !attempt) return

    api<Mastery>(`/lectures/${attempt.lecture_id}/mastery`)
      .then(setAfter)
      .catch(() => setAfter(null))

    try {
      const raw = sessionStorage.getItem(beforeKey)

      if (raw) setBefore(JSON.parse(raw) as Mastery)
    } catch {
      // لا لقطة سابقة
    }
  }, [finished, attempt, beforeKey])

  const choices: { value: Value; label: string }[] = current
    ? current.type === 'mcq'
      ? (current.options ?? []).map((label, i) => ({ value: i, label }))
      : [
          { value: true, label: 'صح' },
          { value: false, label: 'خطأ' },
        ]
    : []

  const submit = async (response: Value) => {
    if (!attempt || !current || result || submitting) return

    setChosen(response)
    setSubmitting(true)
    setError('')

    try {
      const res = await api<AnswerResult>(`/attempts/${attempt.id}/answers`, {
        method: 'POST',
        body: JSON.stringify({ question_id: current.id, response }),
      })

      setResult(res)
      setAnswers((list) => [
        ...list,
        {
          question_id: current.id,
          response,
          is_correct: res.is_correct,
          correct_answer: res.correct_answer,
          evidence: res.evidence,
        },
      ])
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

  const next = () => {
    setResult(null)
    setChosen(null)
    setReported(false)
    setError('')
    setIndex((i) => i + 1)
  }

  const report = async () => {
    if (!current) return

    try {
      await api(`/questions/${current.id}/report`, { method: 'POST' })
      setReported(true)
    } catch {
      setError('تعذّر إرسال البلاغ.')
    }
  }

  const startReview = async () => {
    if (!attempt) return

    setStarting(true)
    setError('')

    try {
      const created = await api<{ id: number }>(
        `/lectures/${attempt.lecture_id}/attempts`,
        { method: 'POST', body: JSON.stringify({ mode: 'review' }) },
      )

      navigate(`/attempts/${created.id}`)
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? err.message
          : 'تعذّر بدء جلسة المراجعة.',
      )
      setStarting(false)
    }
  }

  // اختصارات لوحة المفاتيح
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !current) return

      if (!result) {
        const pick = KEYS[e.code]

        if (pick !== undefined && pick < choices.length) {
          e.preventDefault()
          void submit(choices[pick].value)
        }
      } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowLeft') {
        e.preventDefault()
        next()
      }
    }

    window.addEventListener('keydown', onKey)

    return () => window.removeEventListener('keydown', onKey)
  })

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center text-muted">
        جارٍ التحميل...
      </div>
    )
  }

  if (notFound || !attempt) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="space-y-3 text-center">
          <p className="font-display text-xl">{error || 'الاختبار غير موجود.'}</p>
          <Link to="/dashboard" className="text-accent underline">
            العودة إلى المقررات
          </Link>
        </div>
      </div>
    )
  }

  const segments = outcomes.map((outcome, i) => ({
    value: outcome === null ? null : outcome ? 100 : 30,
    due: !finished && i === index && result === null,
  }))

  const correctCount = answers.filter((a) => a.is_correct).length

  const topBar = (
    <header className="relative z-10 flex items-center justify-between px-5 py-4">
      <Link
        to={`/lectures/${attempt.lecture_id}`}
        className="text-sm text-muted transition hover:text-accent"
      >
        ✕ خروج
      </Link>

      <LoopRing segments={segments} size={64} stroke={6} stagger={0} label="تقدّم الاختبار">
        <span className="text-xs font-medium">
          {finished ? total : index + 1}/{total}
        </span>
      </LoopRing>

      <ThemeToggle />
    </header>
  )

  // ===== شاشة النتيجة =====
  if (finished) {
    const perfect = total > 0 && correctCount === total
    const touched = new Set(questions.map((q) => q.concept_id))

    const rows = (after?.concepts ?? [])
      .filter((c) => touched.has(c.concept_id))
      .map((c) => {
        const previous =
          before?.concepts.find((b) => b.concept_id === c.concept_id)?.mastery ?? null
        const delta =
          previous !== null && c.mastery !== null
            ? Math.round(c.mastery - previous)
            : null

        return { ...c, delta }
      })
      .sort((a, b) => (a.mastery ?? 0) - (b.mastery ?? 0))

    const mistakes = answers
      .filter((a) => !a.is_correct)
      .map((a) => ({ answer: a, question: questions.find((q) => q.id === a.question_id) }))

    return (
      <div className="min-h-screen">
        {topBar}

        <main className="mx-auto max-w-3xl space-y-8 px-5 pb-16">
          <section className="rise grid place-items-center gap-4 text-center">
            <LoopRing segments={segments} size={220} stroke={16} label="نتيجة الاختبار">
              <div>
                <div className="font-display text-5xl">
                  {correctCount}/{total}
                </div>
                <div className="mt-1 text-xs text-muted">إجابة صحيحة</div>
              </div>
            </LoopRing>

            <h1
              className={`font-display text-3xl ${perfect ? 'text-good' : ''}`}
            >
              {perfect
                ? 'أغلقتَ الحلقة!'
                : total - correctCount === 1
                  ? 'نقطة واحدة تحتاج مراجعة'
                  : `${total - correctCount} نقاط تحتاج مراجعة`}
            </h1>
          </section>

          {error && <Alert>{error}</Alert>}

          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to={`/lectures/${attempt.lecture_id}`}
              className="inline-flex items-center rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-accent-ink transition hover:brightness-110"
            >
              العودة إلى المحاضرة
            </Link>
            <Button variant="ghost" onClick={startReview} disabled={starting}>
              {starting ? 'جارٍ التحضير...' : 'ابدأ جلسة مراجعة جديدة'}
            </Button>
          </div>

          {rows.length > 0 && (
            <section className="glass space-y-4 rounded-2xl p-5">
              <h2 className="font-display text-xl">فهمك للمفاهيم التي اختُبرت</h2>
              <ul className="space-y-3">
                {rows.map((row) => (
                  <li key={row.concept_id} className="flex items-center justify-between gap-3 text-sm">
                    <span dir="auto">{row.title}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-muted">
                        {row.mastery === null ? '—' : `${Math.round(row.mastery)}%`}
                      </span>
                      {row.delta !== null && (
                        <Chip tone={row.delta > 0 ? 'good' : row.delta < 0 ? 'warn' : 'muted'}>
                          {row.delta > 0 ? `▲ ${row.delta}` : row.delta < 0 ? `▼ ${Math.abs(row.delta)}` : '＝'}
                        </Chip>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              {!before && (
                <p className="text-xs text-muted">
                  لا نعرض التغيّر لأن هذا الاختبار بدأ قبل حفظ لقطة "قبل الاختبار".
                </p>
              )}
            </section>
          )}

          {mistakes.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-display text-xl">راجع أخطاءك</h2>

              {mistakes.map(({ answer, question }) =>
                question ? (
                  <article
                    key={answer.question_id}
                    className="glass space-y-3 rounded-2xl p-5"
                  >
                    <Chip>المفهوم: {question.concept.title}</Chip>

                    <p dir="auto" className="font-medium">
                      <RichText text={question.prompt} />
                    </p>

                    <p className="text-sm text-bad">
                      إجابتك: <RichText text={labelOf(question, answer.response)} />
                    </p>
                    <p className="text-sm text-good">
                      الصحيح: <RichText text={labelOf(question, answer.correct_answer)} />
                    </p>

                    <EvidenceLens content={content} evidence={answer.evidence} />

                    <Link
                      to={`/lectures/${attempt.lecture_id}?concept=${question.concept_id}`}
                      className="inline-block text-sm text-accent underline"
                    >
                      راجع هذا المفهوم في المحاضرة ←
                    </Link>
                  </article>
                ) : null,
              )}
            </section>
          )}
        </main>
      </div>
    )
  }

  // ===== شاشة السؤال =====
  const tint =
    result === null
      ? 'bg-transparent'
      : result.is_correct
        ? 'bg-good/[0.06]'
        : 'bg-bad/[0.06]'

  const classFor = (value: Value) => {
    const base =
      'flex w-full items-center gap-3 rounded-2xl border px-4 py-4 text-start transition '

    if (!result) return base + 'border-line bg-surface/60 hover:border-accent hover:bg-surface'
    if (value === result.correct_answer) return base + 'border-good bg-good/10 pop'
    if (value === chosen) return base + 'border-bad bg-bad/10 shake'

    return base + 'border-line bg-surface/30 opacity-50'
  }

  return (
    <div className="min-h-screen">
      <div
        className={`pointer-events-none fixed inset-0 transition-colors duration-500 ${tint}`}
      />

      {topBar}

      <main className="relative mx-auto max-w-2xl space-y-6 px-5 pb-16">
        <article className="rise space-y-5" key={current.id}>
          <Chip>المفهوم: {current.concept.title}</Chip>

          <h1 dir="auto" className="font-display text-2xl leading-relaxed">
            {current.type === 'tf' && (
              <span className="mb-1 block font-sans text-sm text-muted">
               هل العبارة التالية صحيحة وفق المحاضرة؟
              </span>
            )}
            <RichText text={current.prompt} />
          </h1>

          <div className="space-y-2.5">
            {choices.map((c, i) => (
              <button
                key={String(c.value)}
                onClick={() => submit(c.value)}
                disabled={submitting || result !== null}
                dir="auto"
                className={classFor(c.value)}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line text-xs text-muted">
                  {i + 1}
                </span>
                <span className="flex-1">
                  <RichText text={c.label} />
                </span>
              </button>
            ))}
          </div>

          {error && <Alert>{error}</Alert>}
        </article>

        {result && (
          <section className="space-y-4">
            <p
              className={`font-display text-xl ${
                result.is_correct ? 'text-good' : 'text-bad'
              }`}
            >
              {result.is_correct ? '✓ إجابة صحيحة' : '✗ ليست الإجابة الصحيحة'}
            </p>

            <EvidenceLens content={content} evidence={result.evidence} />

            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={next}>
                {index + 1 < total ? 'السؤال التالي' : 'عرض النتيجة'}
                <span className="text-xs opacity-70">↵</span>
              </Button>

              {!result.is_correct && (
                <Link
                  to={`/lectures/${attempt.lecture_id}?concept=${current.concept_id}`}
                  className="text-sm text-accent underline"
                >
                  راجع هذا المفهوم
                </Link>
              )}

              {reported ? (
                <span className="text-sm text-muted">
                  شكراً، استُبعد هذا السؤال من حسابك.
                </span>
              ) : (
                <button
                  onClick={report}
                  className="text-sm text-muted underline hover:text-accent"
                >
                  أبلغ عن مشكلة في السؤال
                </button>
              )}
            </div>
          </section>
        )}

        {!result && (
          <p className="text-center text-xs text-muted">
            اضغط {current.type === 'mcq' ? '1 إلى 4' : '1 للصح أو 2 للخطأ'} للإجابة
          </p>
        )}
      </main>
    </div>
  )
}