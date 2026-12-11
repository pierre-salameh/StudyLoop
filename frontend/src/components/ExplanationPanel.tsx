import { useState } from 'react'
import type { Concept } from '../lib/types'
import RichText from './RichText'
import { Button, Chip } from './ui'

const STYLES = [
  { key: 'simple', label: 'مبسّط' },
  { key: 'example', label: 'بمثال' },
  { key: 'analogy', label: 'بتشبيه' },
  { key: 'steps', label: 'خطوة بخطوة' },
]

interface Props {
  concept: Concept
  selected: string | null
  onSelect: (style: string) => void
  onRequest: (conceptId: number, style: string) => Promise<void>
}

export default function ExplanationPanel({ concept, selected, onSelect, onRequest }: Props) {
  const [requesting, setRequesting] = useState(false)

  const find = (style: string) => concept.explanations.find((e) => e.style === style)

  const activeStyle =
    selected && (find(selected) || requesting)
      ? selected
      : (concept.explanations[0]?.style ?? null)
  const current = activeStyle ? find(activeStyle) : undefined
  const nextStyle = STYLES.find((s) => !find(s.key))
  const waiting =
    current?.status === 'pending' ||
    current?.status === 'processing' ||
    (requesting && !current)

  const request = async (style: string) => {
    onSelect(style)
    setRequesting(true)

    try {
      await onRequest(concept.id, style)
    } finally {
      setRequesting(false)
    }
  }

  const labelOf = (style: string) => STYLES.find((s) => s.key === style)?.label ?? style

  const tier = current
    ? ((current as unknown as { tier?: string }).tier ?? 'standard')
    : 'standard'

  if (concept.explanations.length === 0 && !requesting) {
    return (
      <div className="space-y-3 rounded-2xl border border-dashed border-line p-5 text-center">
        <p className="text-sm leading-7 text-muted">
          لم يُكتب شرح لهذه الصفحة بعد. اطلبه وسيُدقَّق مقابل نص محاضرتك قبل أن تراه.
        </p>
        <Button onClick={() => request('simple')}>اشرح لي هذا المفهوم</Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {concept.explanations.map((e) => (
          <button
            key={e.style}
            onClick={() => onSelect(e.style)}
            className={`rounded-full px-3 py-1 text-sm transition ${
              e.style === activeStyle
                ? 'bg-accent text-accent-ink'
                : 'border border-line text-muted hover:border-accent hover:text-accent'
            }`}
          >
            {labelOf(e.style)}
          </button>
        ))}
      </div>

      {waiting && (
        <div className="flex items-center gap-3 text-sm text-muted">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" />
          جارٍ تحضير الشرح والتحقق منه، وقد يستغرق من دقيقتين إلى خمس دقائق.
        </div>
      )}

      {current?.status === 'failed' && (
        <div className="space-y-2 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm text-warn">
          <p>لم نستطع إنتاج شرح موثوق بهذا النمط. راجع النص في الصفحة المقابلة، أو جرّب نمطاً آخر.</p>
          <button
            onClick={() => request(current.style)}
            disabled={requesting}
            className="underline disabled:opacity-60"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {current?.status === 'ready' && (
        <div className="space-y-4">
          {tier === 'quote' ? (
            <div className="space-y-1">
              <Chip>نص محاضرتك كما هو</Chip>
              <p className="text-xs text-muted">
                لم نجد شرحاً موثوقاً بهذا النمط، فنعرض نصّك كما هو بدل أن نتركك بلا شيء.
              </p>
            </div>
          ) : tier === 'paraphrase' ? (
            <Chip tone="good">✓ إعادة صياغة لنصك · مُدقَّقة</Chip>
          ) : (
            <Chip tone="good">✓ مُدقَّق بمرحلة تحقق منفصلة</Chip>
          )}

          <div dir="auto" className="page-text whitespace-pre-line text-ink">
            <RichText text={current.explanation ?? ''} />
          </div>

          {current.example && (
            <div className="space-y-2 rounded-xl border border-dashed border-line bg-surface2/40 p-4">
              <Chip tone="warn">مثال ذكاء اصطناعي · فُحص تناقضه فقط</Chip>
              <div dir="auto" className="whitespace-pre-line text-sm leading-7 text-ink/90">
                <RichText text={current.example} />
              </div>
            </div>
          )}

        
        </div>
      )}

      {nextStyle && !waiting && !requesting && (
        <Button variant="ghost" onClick={() => request(nextStyle.key)} className="w-full">
          لم أفهم، اشرح بطريقة أخرى ({nextStyle.label})
        </Button>
      )}

      {!nextStyle && !waiting && (
        <p className="text-center text-xs text-muted">
          جرّبت الأنماط الأربعة كلها. إن بقي غموض فعُد إلى النص في الصفحة المقابلة.
        </p>
      )}
    </div>
  )
}