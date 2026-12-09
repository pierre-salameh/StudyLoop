import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import AppShell from '../components/AppShell'
import ConceptCard from '../components/ConceptCard'
import LectureReader from '../components/LectureReader'
import QuizPanel from '../components/QuizPanel'
import { Alert, Button } from '../components/ui'
import { api, ApiError } from '../lib/api'
import type { LectureDetail, Mastery } from '../lib/types'
import Constellation from '../components/Constellation'

export default function LecturePage() {
  const { lectureId } = useParams()
  const [lecture, setLecture] = useState<LectureDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')
  const [reprocessing, setReprocessing] = useState(false)
  const [hoverId, setHoverId] = useState<number | null>(null)
  const [pinnedId, setPinnedId] = useState<number | null>(null)
  const [readerOpen, setReaderOpen] = useState(false)
  const [mastery, setMastery] = useState<Mastery | null>(null)
  const [params] = useSearchParams()
  const [jumped, setJumped] = useState(false)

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



    // الفهم لكل مفهوم يغذّي لوحة الاختبار والكوكبة معاً
  const lectureIdNumber = lecture?.id
  const questionCount = lecture?.questions_count ?? 0

  useEffect(() => {
    if (lectureIdNumber === undefined || questionCount === 0) return

    api<Mastery>(`/lectures/${lectureIdNumber}/mastery`)
      .then(setMastery)
      .catch(() => setMastery(null))
  }, [lectureIdNumber, questionCount])



    // رابط ?concept=ID (من صفحة الاختبار) يثبّت المفهوم وينقلك إلى بطاقته
  const conceptParam = Number(params.get('concept')) || null

  useEffect(() => {
    if (conceptParam === null || jumped || !lecture || lecture.status !== 'ready') {
      return
    }

    setJumped(true)
    setPinnedId(conceptParam)

    setTimeout(() => {
      document
        .getElementById(`concept-${conceptParam}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 150)
  }, [conceptParam, jumped, lecture])

  // نسأل الخادم كل 5 ثوانٍ أثناء تحليل المحاضرة أو توليد أي شرح أو بناء الاختبار
  const status = lecture?.status
  const quizBuilding =
    lecture?.quiz_status === 'pending' || lecture?.quiz_status === 'processing'
  const explaining =
    lecture?.concepts.some((c) =>
      c.explanations.some(
        (e) => e.status === 'pending' || e.status === 'processing',
      ),
    ) ?? false

  useEffect(() => {
    if (status !== 'pending' && status !== 'processing' && !explaining && !quizBuilding) {
      return
    }

    const timer = setInterval(load, 5000)

    return () => clearInterval(timer)
  }, [status, explaining, quizBuilding, load])

  const readerConcepts = useMemo(
    () =>
      lecture?.concepts.map((c) => ({ id: c.id, source_quote: c.source_quote })) ??
      [],
    [lecture],
  )

  const activeId = hoverId ?? pinnedId

  const requestExplanation = async (conceptId: number, style: string) => {
    try {
      await api(`/concepts/${conceptId}/explanations`, {
        method: 'POST',
        body: JSON.stringify({ style }),
      })
      await load()
    } catch {
      setError('تعذّر طلب الشرح، حاول مرة أخرى.')
    }
  }

    // الضغط على نجمة يثبّت مفهومها وينقلك إلى بطاقته
  const selectFromStar = (id: number) => {
    setPinnedId(id)
    document
      .getElementById(`concept-${id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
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
        <p className="text-muted">جارٍ التحميل...</p>
      </AppShell>
    )
  }

  if (notFound || !lecture) {
    return (
      <AppShell>
        <div className="grid place-items-center gap-3 py-20">
          <p className="font-display text-xl">المحاضرة غير موجودة.</p>
          <Link to="/dashboard" className="text-accent underline">
            العودة إلى المقررات
          </Link>
        </div>
      </AppShell>
    )
  }

  const analyzing = lecture.status === 'pending' || lecture.status === 'processing'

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
          <p className="font-semibold text-bad">
            تعذّر استخراج مفاهيم من هذه المحاضرة.
          </p>
          <Button onClick={onReprocess} disabled={reprocessing}>
            {reprocessing ? 'جارٍ الإرسال...' : 'إعادة المحاولة'}
          </Button>
        </div>
      )}

      {lecture.status === 'ready' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="space-y-6">
            <QuizPanel lecture={lecture} mastery={mastery} onChange={load} />

            <Constellation
              concepts={lecture.concepts}
              mastery={mastery}
              activeId={activeId}
              onHover={setHoverId}
              onSelect={selectFromStar}
            />

            <p className="text-sm text-muted">
              استُخرجت هذه المفاهيم بالذكاء الاصطناعي. مرّر المؤشر على أي مفهوم
              لترى مصدره الحرفي في نص محاضرتك.
            </p>

            <ol className="space-y-4">
              {lecture.concepts.map((concept) => (
                <ConceptCard
                  key={concept.id}
                  concept={concept}
                  active={activeId === concept.id}
                  onHover={setHoverId}
                  onSelect={setPinnedId}
                  onRequest={requestExplanation}
                />
              ))}
            </ol>
          </div>

          <aside>
            <Button
              variant="ghost"
              className="mb-3 w-full lg:hidden"
              onClick={() => setReaderOpen(!readerOpen)}
            >
              {readerOpen ? 'إخفاء نص المحاضرة' : 'إظهار نص المحاضرة'}
            </Button>

            <div
              className={`glass flex-col rounded-2xl p-4 lg:sticky lg:top-20 lg:flex lg:h-[calc(100vh-7rem)] ${
                readerOpen ? 'flex h-[60vh]' : 'hidden'
              }`}
            >
              <LectureReader
                content={lecture.content}
                concepts={readerConcepts}
                activeId={activeId}
                pinnedId={pinnedId}
                onHover={setHoverId}
                onSelect={setPinnedId}
                onClear={() => setPinnedId(null)}
              />
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  )
}