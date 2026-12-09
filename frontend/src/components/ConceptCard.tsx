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
  active: boolean
  onHover: (id: number | null) => void
  onSelect: (id: number) => void
  onRequest: (conceptId: number, style: string) => Promise<void>
}

export default function ConceptCard({
  concept,
  active,
  onHover,
  onSelect,
  onRequest,
}: Props) {
  const [selected, setSelected] = useState<string | null>(null)
  const [requesting, setRequesting] = useState(false)

  const find = (style: string) =>
    concept.explanations.find((e) => e.style === style)

  const activeStyle = selected ?? concept.explanations[0]?.style ?? null
  const current = activeStyle ? find(activeStyle) : undefined
  const nextStyle = STYLES.find((s) => !find(s.key))
  const waiting =
    current?.status === 'pending' || current?.status === 'processing'

  const request = async (style: string) => {
    setSelected(style)
    setRequesting(true)

    try {
      await onRequest(concept.id, style)
    } finally {
      setRequesting(false)
    }
  }

  const labelOf = (style: string) =>
    STYLES.find((s) => s.key === style)?.label ?? style

  return (
    <li
      id={`concept-${concept.id}`}
      onMouseEnter={() => onHover(concept.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(concept.id)}
      onBlur={() => onHover(null)}
      onClick={() => onSelect(concept.id)}
      className={`scroll-mt-24 glass rounded-2xl p-5 transition ${active ? 'lens-active' : ''}`}
    >
      <div className="flex items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line font-display text-sm text-accent">
          {concept.position}
        </span>

        <div className="min-w-0 flex-1 space-y-2">
          <h2 dir="auto" className="font-display text-xl leading-snug">
            {concept.title}
          </h2>

          <div className="flex flex-wrap gap-1.5">
            <Chip tone="good">✓ اقتباس حرفي</Chip>
            <Chip>ملخص بالذكاء الاصطناعي</Chip>
          </div>

          <p dir="auto" className="text-ink/90">
            <RichText text={concept.summary} />
          </p>

          <details className="text-sm">
            <summary className="cursor-pointer text-muted">الدليل من المحاضرة</summary>
            <blockquote
              dir="auto"
              className="mt-2 rounded-lg border-s-2 border-accent/60 bg-surface2/50 p-3 text-muted"
            >
              {concept.source_quote}
            </blockquote>
          </details>
        </div>
      </div>

      <div className="mt-4 border-t border-line/70 pt-4">
        {concept.explanations.length === 0 ? (
          <Button
            variant="ghost"
            onClick={() => request('simple')}
            disabled={requesting}
          >
            {requesting ? 'جارٍ الإرسال...' : 'اشرح لي هذا المفهوم'}
          </Button>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {concept.explanations.map((e) => (
                <button
                  key={e.style}
                  onClick={() => setSelected(e.style)}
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
                <p>
                  لم نستطع إنتاج شرح موثوق بهذا النمط. راجع الدليل أعلاه، أو جرّب
                  نمطاً آخر.
                </p>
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
              <div className="space-y-3">
                                {current.tier === 'quote' ? (
                  <Chip>نص محاضرتك كما هو (تعذّر شرح أبسط موثوق)</Chip>
                ) : current.tier === 'paraphrase' ? (
                  <Chip tone="good">✓ إعادة صياغة لنص محاضرتك، مُدقَّقة</Chip>
                ) : (
                  <Chip tone="good">✓ مُدقَّق بنموذج مستقل</Chip>
                )}

                <p dir="auto" className="whitespace-pre-line text-ink">
                  <RichText text={current.explanation ?? ''} />
                </p>

                {current.example && (
                  <div className="space-y-2 rounded-xl border border-dashed border-line bg-surface2/40 p-3">
                    <Chip tone="warn">مثال ذكاء اصطناعي · فُحص تناقضه فقط</Chip>
                    <p dir="auto" className="whitespace-pre-line text-sm text-ink/90">
                      <RichText text={current.example} />
                    </p>
                  </div>
                )}

                <p className="text-xs text-muted">
                  قد يحتوي الشرح أخطاء. قارنه دائماً بنص محاضرتك.
                </p>
              </div>
            )}

            {nextStyle && !waiting && !requesting && (
              <Button variant="ghost" onClick={() => request(nextStyle.key)}>
                لم أفهم، اشرح بطريقة أخرى ({nextStyle.label})
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  )
}