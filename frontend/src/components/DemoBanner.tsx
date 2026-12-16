import { useState } from 'react'
import { DEMO } from '../lib/demo'

// شريط يُعلن بوضوح أن هذه نسخة تجريبية، ويتيح إعادة ضبط حالة الزائر
export default function DemoBanner() {
  const [busy, setBusy] = useState(false)

  if (!DEMO) return null

  const reset = async () => {
    setBusy(true)

    const { resetDemo } = await import('../demo/demoApi')

    resetDemo()
    window.location.assign('/dashboard')
  }

  return (
    <div
      role="note"
      className="border-b border-warn/30 bg-warn/10 px-4 py-2 text-center text-xs leading-6 text-warn"
    >
      <span className="font-medium">نسخة تجريبية.</span> المحتوى مولَّد سلفاً من النظام الحقيقي،
      وما تفعله يُحفظ في متصفحك فقط.
      <button onClick={reset} disabled={busy} className="mx-2 underline disabled:opacity-60">
        إعادة ضبط
      </button>
      ·
      <a
        href="https://github.com/pierre-salameh/StudyLoop"
        target="_blank"
        rel="noreferrer"
        className="ms-2 underline"
      >
        الكود وتعليمات التشغيل
      </a>
    </div>
  )
}