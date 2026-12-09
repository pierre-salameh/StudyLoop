import { useMemo } from 'react'
import { buildIndex, locateQuote } from '../lib/evidence'
import RichText from './RichText'

interface Props {
  content: string | null
  evidence: string
}

const CONTEXT = 260

interface Piece {
  text: string
  hit: boolean
}

// يعرض مقطعاً من المحاضرة حول جملة الدليل، وتُضاء جملة الدليل نفسها
export default function EvidenceLens({ content, evidence }: Props) {
  const view = useMemo(() => {
    if (!content) return null

    const ranges = locateQuote(buildIndex(content), evidence)

    if (ranges.length === 0) return null

    const sorted = [...ranges].sort((a, b) => a.start - b.start)
    const first = sorted[0].start
    const last = Math.max(...sorted.map((r) => r.end))

    // نقتطع عند حدود الكلمات لا في وسطها
    let from = Math.max(0, first - CONTEXT)
    let to = Math.min(content.length, last + CONTEXT)

    if (from > 0) {
      const space = content.indexOf(' ', from)
      from = space === -1 || space >= first ? from : space + 1
    }

    if (to < content.length) {
      const space = content.lastIndexOf(' ', to)
      to = space <= last ? to : space
    }

    const pieces: Piece[] = []
    let cursor = from

    for (const range of sorted) {
      if (range.start > cursor) {
        pieces.push({ text: content.slice(cursor, range.start), hit: false })
      }

      const start = Math.max(range.start, cursor)

      if (range.end > start) {
        pieces.push({ text: content.slice(start, range.end), hit: true })
      }

      cursor = Math.max(cursor, range.end)
    }

    if (cursor < to) pieces.push({ text: content.slice(cursor, to), hit: false })

    return { pieces, cutStart: from > 0, cutEnd: to < content.length }
  }, [content, evidence])

  return (
    <div className="lens-in rounded-xl border border-accent/40 bg-surface2/50 p-4">
      <p className="mb-2 flex items-center gap-2 text-xs font-medium text-accent">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        عدسة الدليل: من محاضرتك
      </p>

      {view ? (
        <p dir="auto" className="whitespace-pre-line text-sm leading-8 text-muted">
          {view.cutStart && '… '}
          {view.pieces.map((piece, i) =>
            piece.hit ? (
              <mark
                key={i}
                className="rounded bg-accent/25 px-0.5 text-ink ring-2 ring-accent/50"
              >
                {piece.text}
              </mark>
            ) : (
              <span key={i}>{piece.text}</span>
            ),
          )}
          {view.cutEnd && ' …'}
        </p>
      ) : (
        <blockquote dir="auto" className="text-sm leading-7 text-ink/90">
          <RichText text={evidence} />
        </blockquote>
      )}
    </div>
  )
}