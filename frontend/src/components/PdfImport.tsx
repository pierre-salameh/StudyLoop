import { useMemo, useState, type ChangeEvent, type DragEvent } from 'react'
import { ApiError } from '../lib/api'
import { extractPdf, type PdfDocumentInfo } from '../lib/pdf'
import LoopRing from './LoopRing'
import { Alert, Button, Chip, inputClass } from './ui'

const MAX_CHARS = 40000
const CHUNK_CHARS = 1800

interface Props {
  onSave: (title: string, content: string) => Promise<void>
}

// قطاعات حلقة التقدّم: كل قطاع مجموعة صفحات (حتى 36 قطاعاً)، ويُضاء حين تُقرأ صفحاتها
const progressSegments = (done: number, total: number) => {
  const n = Math.min(Math.max(total, 1), 36)

  return Array.from({ length: n }, (_, i) => ({
    value: ((i + 1) / n) * total <= done ? 100 : null,
  }))
}

export default function PdfImport({ onSave }: Props) {
  const [info, setInfo] = useState<PdfDocumentInfo | null>(null)
  const [fileName, setFileName] = useState('')
  const [progress, setProgress] = useState<[number, number] | null>(null)
  const [dragging, setDragging] = useState(false)
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(1)
  const [edited, setEdited] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const rangeText = useMemo(() => {
    if (!info) return ''

    return info.pages
      .filter((p) => p.page >= from && p.page <= to)
      .map((p) => p.text)
      .filter(Boolean)
      .join('\n')
  }, [info, from, to])

  const content = edited ?? rangeText
  const chars = content.length
  const totalChars = info
    ? info.pages.reduce((sum, p) => sum + p.text.length, 0)
    : 0
  const scanned = info !== null && totalChars < 100
  const tooLong = chars > MAX_CHARS
  // تقدير تقريبي: نحو دقيقة وعشرين ثانية لكل 1800 حرف على هذا الجهاز
  const minutes = Math.ceil(Math.ceil(chars / CHUNK_CHARS) * 1.2)

  const handleFile = async (file: File) => {
    setError('')
    setInfo(null)
    setEdited(null)
    setProgress([0, 1])

    try {
      const result = await extractPdf(file, (done, total) =>
        setProgress([done, total]),
      )

      // نختار افتراضياً أكبر نطاق يبدأ من الصفحة 1 ولا يتجاوز الحد
      let total = 0
      let last = 0

      for (const page of result.pages) {
        total += page.text.length

        if (total > MAX_CHARS && last > 0) break

        last = page.page
      }

      setInfo(result)
      setFileName(file.name)
      setTitle(file.name.replace(/\.pdf$/i, ''))
      setFrom(1)
      setTo(Math.max(1, last))
    } catch {
      setError('تعذّرت قراءة الملف. تأكد أنه PDF سليم وغير محمي بكلمة سر.')
    } finally {
      setProgress(null)
    }
  }

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''

    if (file) void handleFile(file)
  }

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault()
    setDragging(false)

    const file = e.dataTransfer.files?.[0]

    if (!file) return

    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
      setError('هذا الملف ليس PDF.')

      return
    }

    void handleFile(file)
  }

  const changeRange = (nextFrom: number, nextTo: number) => {
    if (!info) return

    const f = Math.min(Math.max(1, nextFrom || 1), info.numPages)
    const t = Math.min(Math.max(f, nextTo || f), info.numPages)

    setFrom(f)
    setTo(t)
    setEdited(null)
  }

  const save = async () => {
    setSaving(true)
    setError('')

    try {
      await onSave(title.trim() || fileName, content)
      setInfo(null)
      setEdited(null)
      setFileName('')
      setTitle('')
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 422
          ? (Object.values(err.errors)[0]?.[0] ?? 'بيانات غير صالحة.')
          : 'تعذّر حفظ المحاضرة.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      {error && <Alert>{error}</Alert>}

      {progress ? (
        <div className="grid place-items-center gap-4 rounded-2xl border border-line p-8">
          <LoopRing
            segments={progressSegments(progress[0], progress[1])}
            size={150}
            stroke={10}
            stagger={0}
            label="تقدّم قراءة الملف"
          >
            <div className="text-center">
              <div className="font-display text-2xl">
                {Math.round((progress[0] / progress[1]) * 100)}%
              </div>
              <div className="text-xs text-muted">
                {progress[0]} من {progress[1]}
              </div>
            </div>
          </LoopRing>
          <p className="text-sm text-muted">جارٍ قراءة صفحات الملف...</p>
        </div>
      ) : (
        !info && (
          <label
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`grid cursor-pointer place-items-center gap-3 rounded-2xl border-2 border-dashed p-10 text-center transition ${
              dragging
                ? 'border-accent bg-accent/10'
                : 'border-line hover:border-accent/60'
            }`}
          >
            <svg
              width="44"
              height="44"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={dragging ? 'text-accent' : 'text-muted'}
            >
              <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
              <path d="M14 3v5h5M12 17v-6m0 0-2.5 2.5M12 11l2.5 2.5" />
            </svg>
            <div>
              <p className="font-display text-lg">
                {dragging ? 'أفلت الملف هنا' : 'اسحب ملف PDF إلى هنا أو اضغط للاختيار'}
              </p>
              <p className="mt-1 text-xs text-muted">
                يُقرأ الملف داخل متصفحك ولا يغادر جهازك، ويُرسل النص فقط إلى الخادم.
              </p>
            </div>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={onPick}
              className="hidden"
            />
          </label>
        )
      )}

      {info && scanned && (
        <div className="space-y-3 rounded-xl border border-warn/40 bg-warn/10 p-4 text-sm text-warn">
          <p>
            لا يحتوي هذا الملف على نص قابل للقراءة، ويبدو أنه صور ممسوحة ضوئياً.
            التعرّف على النص من الصور (OCR) غير مدعوم بعد.
          </p>
          <Button variant="ghost" onClick={() => setInfo(null)}>
            اختيار ملف آخر
          </Button>
        </div>
      )}

      {info && !scanned && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone="good">✓ قُرئ الملف</Chip>
            <Chip>
              <span dir="auto">{fileName}</span>
            </Chip>
            <Chip>{info.numPages} صفحة</Chip>
            <button
              onClick={() => setInfo(null)}
              className="text-xs text-muted underline hover:text-accent"
            >
              ملف آخر
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="text-muted">من الصفحة</span>
            <input
              type="number"
              min={1}
              max={info.numPages}
              value={from}
              onChange={(e) => changeRange(Number(e.target.value), to)}
              className={`${inputClass} !w-20 !py-1.5 text-center`}
            />
            <span className="text-muted">إلى</span>
            <input
              type="number"
              min={1}
              max={info.numPages}
              value={to}
              onChange={(e) => changeRange(from, Number(e.target.value))}
              className={`${inputClass} !w-20 !py-1.5 text-center`}
            />
          </div>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان المحاضرة"
            className={inputClass}
          />

          <div>
            <label className="mb-1.5 block text-sm text-muted">
              معاينة النص المستخرج (يمكنك تصحيحه قبل الحفظ)
            </label>
            <textarea
              value={content}
              onChange={(e) => setEdited(e.target.value)}
              rows={12}
              dir="auto"
              className={`${inputClass} text-sm leading-7`}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Chip>{chars.toLocaleString('ar')} حرفاً</Chip>
            <Chip tone="warn">تحليل المفاهيم نحو {minutes} دقيقة على هذا الجهاز</Chip>
          </div>

          {tooLong && (
            <Alert>
              النص أطول من الحد المسموح ({MAX_CHARS.toLocaleString('ar')} حرفاً).
              قلّل نطاق الصفحات.
            </Alert>
          )}

          <Button onClick={save} disabled={saving || tooLong || chars < 20}>
            {saving ? 'جارٍ الحفظ...' : 'حفظ كمحاضرة وبدء التحليل'}
          </Button>
        </div>
      )}
    </div>
  )
}