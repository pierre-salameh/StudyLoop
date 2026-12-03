import { useMemo, useState, type ChangeEvent } from 'react'
import { ApiError } from '../lib/api'
import { extractPdf, type PdfDocumentInfo } from '../lib/pdf'

const MAX_CHARS = 40000
const CHUNK_CHARS = 1800

interface Props {
  onSave: (title: string, content: string) => Promise<void>
}

export default function PdfImport({ onSave }: Props) {
  const [info, setInfo] = useState<PdfDocumentInfo | null>(null)
  const [fileName, setFileName] = useState('')
  const [progress, setProgress] = useState<[number, number] | null>(null)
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

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''

    if (!file) return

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
    <div className="space-y-4">
      <div>
        <label className="mb-1 block text-sm font-medium">اختر ملف PDF</label>
        <input
          type="file"
          accept="application/pdf,.pdf"
          onChange={onFile}
          disabled={progress !== null}
          className="block w-full text-sm"
        />
        <p className="mt-1 text-xs text-slate-500">
          يُقرأ الملف داخل متصفحك ولا يغادر جهازك، ويُرسل النص فقط إلى الخادم.
        </p>
      </div>

      {progress && (
        <div className="space-y-1">
          <p className="text-sm text-slate-600">
            جارٍ قراءة الصفحات... {progress[0]} من {progress[1]}
          </p>
          <div className="h-2 rounded-full bg-slate-100">
            <div
              className="h-2 rounded-full bg-slate-800 transition-all"
              style={{ width: `${(progress[0] / progress[1]) * 100}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      {info && scanned && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          لا يحتوي هذا الملف على نص قابل للقراءة، ويبدو أنه صور ممسوحة ضوئياً.
          التعرّف على النص من الصور (OCR) غير مدعوم بعد.
        </p>
      )}

      {info && !scanned && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600" dir="auto">
            {fileName} · {info.numPages} صفحة
          </p>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>من الصفحة</span>
            <input
              type="number"
              min={1}
              max={info.numPages}
              value={from}
              onChange={(e) => changeRange(Number(e.target.value), to)}
              className="w-20 rounded-lg border border-slate-300 px-2 py-1"
            />
            <span>إلى</span>
            <input
              type="number"
              min={1}
              max={info.numPages}
              value={to}
              onChange={(e) => changeRange(from, Number(e.target.value))}
              className="w-20 rounded-lg border border-slate-300 px-2 py-1"
            />
          </div>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان المحاضرة"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-slate-800"
          />

          <div>
            <label className="mb-1 block text-sm font-medium">
              معاينة النص المستخرج (يمكنك تصحيحه قبل الحفظ)
            </label>
            <textarea
              value={content}
              onChange={(e) => setEdited(e.target.value)}
              rows={12}
              dir="auto"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-800"
            />
          </div>

          <p className="text-sm text-slate-600">
            {chars.toLocaleString('ar')} حرفاً. تحليل المفاهيم يستغرق نحو {minutes}{' '}
            دقيقة على هذا الجهاز، وإعداد الأسئلة بعدها يحتاج وقتاً إضافياً.
          </p>

          {tooLong && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              النص أطول من الحد المسموح ({MAX_CHARS.toLocaleString('ar')} حرفاً).
              قلّل نطاق الصفحات.
            </p>
          )}

          <button
            onClick={save}
            disabled={saving || tooLong || chars < 20}
            className="rounded-lg bg-slate-800 px-4 py-2 text-white disabled:opacity-60"
          >
            {saving ? 'جارٍ الحفظ...' : 'حفظ كمحاضرة وبدء التحليل'}
          </button>
        </div>
      )}
    </div>
  )
}