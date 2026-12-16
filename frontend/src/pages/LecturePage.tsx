import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import AppShell from '../components/AppShell'
import Constellation from '../components/Constellation'
import LectureBook from '../components/LectureBook'
import QuizPanel from '../components/QuizPanel'
import { Alert, Button } from '../components/ui'
import { api, ApiError } from '../lib/api'
import type { LectureDetail, Mastery } from '../lib/types'
import StatePanel from '../components/StatePanel'
import { linkButton } from '../components/ui'
import { useDocumentTitle } from '../lib/useDocumentTitle'

export default function LecturePage() {
  const { lectureId } = useParams()
  const [searchParams] = useSearchParams()
  const [lecture, setLecture] = useState<LectureDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')
  const [reprocessing, setReprocessing] = useState(false)
  const [mastery, setMastery] = useState<Mastery | null>(null)
  const [page, setPage] = useState(0)
  const jumped = useRef(false)
  useDocumentTitle(lecture?.title ?? 'المحاضرة')

  const load = useCallback(async () => {
    try {
      const data = await api<LectureDetail>(`/lectures/${lectureId}`)

      setLecture(data)
      setError('')
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setNotFound(true)
      else setError('تعذّر تحميل المحاضرة.')
    } finally {
      setLoading(false)
    }
  }, [lectureId])

  useEffect(() => {
    load()
  }, [load])

  // الفهم لكل مفهوم يغذّي لوحة الاختبار والكوكبة والكتاب معاً
  const lectureIdNumber = lecture?.id
  const questionCount = lecture?.questions_count ?? 0

  useEffect(() => {
    if (lectureIdNumber === undefined || questionCount === 0) return

    api<Mastery>(`/lectures/${lectureIdNumber}/mastery`)
      .then(setMastery)
      .catch(() => setMastery(null))
  }, [lectureIdNumber, questionCount])

  // نسأل الخادم كل 5 ثوانٍ أثناء تحليل المحاضرة أو توليد أي شرح أو بناء الاختبار
  const status = lecture?.status
  const quizBuilding =
    lecture?.quiz_status === 'pending' || lecture?.quiz_status === 'processing'
  const explaining =
    lecture?.concepts.some((c) =>
      c.explanations.some((e) => e.status === 'pending' || e.status === 'processing'),
    ) ?? false

  useEffect(() => {
    if (status !== 'pending' && status !== 'processing' && !explaining && !quizBuilding) {
      return
    }

    const timer = setInterval(load, 5000)

    return () => clearInterval(timer)
  }, [status, explaining, quizBuilding, load])

  // الرابط ?concept=ID يفتح الكتاب على صفحة ذلك المفهوم
  const conceptParam = searchParams.get('concept')

  useEffect(() => {
    if (jumped.current || !lecture || conceptParam === null) return

    const i = lecture.concepts.findIndex((c) => String(c.id) === conceptParam)

    if (i >= 0) {
      setPage(i + 1)
      jumped.current = true
    }
  }, [lecture, conceptParam])

  const requestExplanation = async (conceptId: number, style: string) => {
    try {
      await api(`/concepts/${conceptId}/explanations`, {
        method: 'POST',
        body: JSON.stringify({ style }),
      })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر طلب الشرح، حاول مرة أخرى.')
    }
  }

  const onReprocess = async () => {
    setReprocessing(true)
    setError('')

    try {
      await api(`/lectures/${lectureId}/reprocess`, { method: 'POST' })
      await load()
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? 'المحاضرة قيد المعالجة بالفعل.'
          : 'تعذّرت إعادة المعالجة.',
      )
    } finally {
      setReprocessing(false)
    }
  }

  if (loading) {
    return (
      <AppShell>
        <StatePanel kind="loading" title="جارٍ تحميل المحاضرة…" />
      </AppShell>
    )
  }

  if (notFound) {
    return (
      <AppShell>
        <StatePanel
          kind="empty"
          title="المحاضرة غير موجودة"
          text="ربما حُذفت أو أن الرابط غير صحيح."
          action={
            <Link to="/dashboard" className={linkButton('primary')}>
              العودة إلى مكتبتي
            </Link>
          }
        />
      </AppShell>
    )
  }

  if (!lecture) {
    return (
      <AppShell>
        <StatePanel
          kind="error"
          title="تعذّر تحميل المحاضرة"
          text={error || undefined}
          action={
            <Button
              onClick={() => {
                setLoading(true)
                load()
              }}
            >
              إعادة المحاولة
            </Button>
          }
        />
      </AppShell>
    )
  }

  const analyzing = lecture.status === 'pending' || lecture.status === 'processing'
  const maxPage = lecture.concepts.length + 1
  const currentPage = Math.min(page, maxPage)
  const currentConceptId =
    currentPage >= 1 && currentPage <= lecture.concepts.length
      ? lecture.concepts[currentPage - 1].id
      : null

  // الضغط على نجمة يقلب الكتاب إلى صفحة مفهومها
  const selectFromStar = (id: number) => {
    const i = lecture.concepts.findIndex((c) => c.id === id)

    if (i < 0) return

    setPage(i + 1)
    document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <AppShell>
      <Link
        to={`/courses/${lecture.course_id}`}
        className="text-sm text-muted transition hover:text-accent"
      >
        ← العودة إلى المقرر
      </Link>

      <h1 dir="auto" className="rise mt-3 font-display text-4xl">
        {lecture.title}
      </h1>

      {error && (
        <div className="mt-6">
          <Alert>{error}</Alert>
        </div>
      )}

      {analyzing && (
        <div className="glass mt-6 flex items-center gap-4 rounded-2xl p-6">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-accent" />
          <div>
            <p className="font-semibold">
              {lecture.status === 'pending'
                ? 'المحاضرة في الانتظار...'
                : 'جارٍ تحليل المحاضرة...'}
            </p>
            <p className="mt-1 text-sm text-muted">
              قد يستغرق عدة دقائق. يمكنك ترك هذه الصفحة وسيستمر العمل في الخلفية.
            </p>
          </div>
        </div>
      )}

      {lecture.status === 'failed' && (
        <div className="glass mt-6 space-y-3 rounded-2xl p-6">
          <p className="font-semibold text-bad">تعذّر استخراج مفاهيم من هذه المحاضرة.</p>
          <Button onClick={onReprocess} disabled={reprocessing}>
            {reprocessing ? 'جارٍ الإرسال...' : 'إعادة المحاولة'}
          </Button>
        </div>
      )}

      {lecture.status === 'ready' && (
        <div className="mt-8 space-y-10">
          <LectureBook
            lecture={lecture}
            mastery={mastery}
            index={currentPage}
            onIndex={setPage}
            onRequest={requestExplanation}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <div id="quiz-panel" className="scroll-mt-24">
              <QuizPanel lecture={lecture} mastery={mastery} onChange={load} />
            </div>

            <Constellation
              concepts={lecture.concepts}
              mastery={mastery}
              activeId={currentConceptId}
              onHover={() => {}}
              onSelect={selectFromStar}
            />
          </div>
        </div>
      )}
    </AppShell>
  )
}