import { useEffect, useMemo, useRef } from 'react'
import {
  buildIndex,
  locateQuote,
  segmentize,
  type Range,
} from '../lib/evidence'

interface ReaderConcept {
  id: number
  source_quote: string
}

interface Props {
  content: string
  concepts: ReaderConcept[]
  activeId: number | null
  pinnedId: number | null
  onHover: (id: number | null) => void
  onSelect: (id: number) => void
  onClear: () => void
}

export default function LectureReader({
  content,
  concepts,
  activeId,
  pinnedId,
  onHover,
  onSelect,
  onClear,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null)

  const index = useMemo(() => buildIndex(content), [content])

  const byConcept = useMemo(() => {
    const map = new Map<number, Range[]>()

    for (const concept of concepts) {
      map.set(concept.id, locateQuote(index, concept.source_quote))
    }

    return map
  }, [index, concepts])

  const segments = useMemo(
    () => segmentize(content, byConcept),
    [content, byConcept],
  )

  const missing = concepts.filter(
    (c) => (byConcept.get(c.id)?.length ?? 0) === 0,
  ).length

  // عند تثبيت مفهوم نحرّك النص (داخل اللوحة فقط) إلى أول مقطع من اقتباسه
  useEffect(() => {
    const box = scroller.current
    const target = box?.querySelector<HTMLElement>('[data-active="true"]')

    if (pinnedId === null || !box || !target) return

    box.scrollTo({
      top: target.offsetTop - box.clientHeight / 2,
      behavior: 'smooth',
    })
  }, [pinnedId])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-lg">نص المحاضرة</h2>

        {pinnedId !== null ? (
          <button onClick={onClear} className="text-xs text-accent underline">
            إلغاء التحديد
          </button>
        ) : (
          <span className="text-xs text-muted">مرّر على مفهوم لترى مصدره</span>
        )}
      </div>

      {missing > 0 && (
        <p className="mb-3 rounded-lg border border-warn/40 bg-warn/10 p-2 text-xs text-warn">
          تعذّر تحديد موضع {missing} مفهوماً في النص.
        </p>
      )}

      <div
        ref={scroller}
        dir="auto"
        className="relative min-h-0 flex-1 overflow-y-auto whitespace-pre-line pe-2 leading-8 text-ink/90"
      >
        {segments.map((segment, i) => {
          if (segment.conceptIds.length === 0) {
            return <span key={i}>{segment.text}</span>
          }

          const active =
            activeId !== null && segment.conceptIds.includes(activeId)
          const first = segment.conceptIds[0]

          return (
            <mark
              key={i}
              data-active={active ? 'true' : 'false'}
              onMouseEnter={() => onHover(first)}
              onMouseLeave={() => onHover(null)}
              onClick={() => onSelect(first)}
              className={
                active
                  ? 'cursor-pointer rounded bg-accent/25 px-0.5 text-ink ring-2 ring-accent/50 transition'
                  : 'cursor-pointer rounded border-b border-dotted border-accent/50 bg-transparent text-inherit transition hover:bg-accent/10'
              }
            >
              {segment.text}
            </mark>
          )
        })}
      </div>
    </div>
  )
}