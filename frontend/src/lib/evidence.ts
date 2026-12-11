export interface Range {
  start: number
  end: number
}

export interface Segment {
  text: string
  conceptIds: number[]
}

interface Normalized {
  text: string
  map: number[]
}

const IGNORED = /[\u064B-\u0652\u0670\u0640]/
const SPACE = /\s/
const ELLIPSIS = /\s*(?:\[\.{3}\]|\[…\]|\.{3}|…)\s*/

// نسخة مطابقة لتطبيع الخادم، مع خريطة تعيد كل حرف إلى موضعه في النص الأصلي
function normalizeWithMap(original: string): Normalized {
  let text = ''
  const map: number[] = []

  for (let i = 0; i < original.length; i++) {
    const ch = original[i]

    if (IGNORED.test(ch)) continue

    if (SPACE.test(ch)) {
      if (text !== '' && !text.endsWith(' ')) {
        text += ' '
        map.push(i)
      }

      continue
    }

    text += ch
    map.push(i)
  }

  if (text.endsWith(' ')) {
    text = text.slice(0, -1)
    map.pop()
  }

  return { text, map }
}

export function buildIndex(content: string): Normalized {
  return normalizeWithMap(content)
}

// مواضع أجزاء الاقتباس في النص الأصلي (قد يتكوّن الاقتباس من أجزاء يفصلها ...)
export function locateQuote(index: Normalized, quote: string): Range[] {
  const fragments = quote
    .split(ELLIPSIS)
    .map((fragment) => normalizeWithMap(fragment).text)
    .filter((fragment) => fragment !== '')

  const ranges: Range[] = []
  let offset = 0

  for (const fragment of fragments) {
    let at = index.text.indexOf(fragment, offset)

    // إن لم نجده بعد الجزء السابق نبحث من البداية
    if (at === -1) at = index.text.indexOf(fragment)
    if (at === -1) continue

    ranges.push({
      start: index.map[at],
      end: index.map[at + fragment.length - 1] + 1,
    })

    offset = at + fragment.length
  }

  return ranges
}

// يقسّم النص إلى مقاطع، ولكل مقطع قائمة المفاهيم التي يقع اقتباسها فيه
export function segmentize(
  content: string,
  byConcept: Map<number, Range[]>,
): Segment[] {
  const points = new Set<number>([0, content.length])

  byConcept.forEach((ranges) =>
    ranges.forEach((range) => {
      points.add(range.start)
      points.add(range.end)
    }),
  )

  const sorted = [...points]
    .filter((point) => point >= 0 && point <= content.length)
    .sort((a, b) => a - b)

  const segments: Segment[] = []

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i]
    const b = sorted[i + 1]

    if (a === b) continue

    const conceptIds: number[] = []

    byConcept.forEach((ranges, id) => {
      if (ranges.some((range) => a >= range.start && b <= range.end)) {
        conceptIds.push(id)
      }
    })

    segments.push({ text: content.slice(a, b), conceptIds })
  }

  return segments
}


export type TextIndex = ReturnType<typeof buildIndex>

export interface Piece {
  text: string
  hit: boolean
}

// الفقرات التي يقع فيها اقتباس المفهوم، مقسّمة إلى أجزاء مظلَّلة وغير مظلَّلة
export function passageFor(
  content: string,
  index: TextIndex,
  quote: string,
): Piece[][] {
  const ranges = locateQuote(index, quote).sort((a, b) => a.start - b.start)

  if (ranges.length === 0) return []

  const paragraphs: Range[] = []
  let start = 0

  for (const line of content.split('\n')) {
    const end = start + line.length

    if (line.trim() !== '') paragraphs.push({ start, end })

    start = end + 1
  }

  return paragraphs
    .filter((p) => ranges.some((r) => r.start < p.end && r.end > p.start))
    .map((p) => {
      const pieces: Piece[] = []
      let cursor = p.start

      for (const r of ranges) {
        const from = Math.max(r.start, p.start)
        const to = Math.min(r.end, p.end)

        if (to <= from) continue

        if (from > cursor) pieces.push({ text: content.slice(cursor, from), hit: false })

        pieces.push({ text: content.slice(from, to), hit: true })
        cursor = to
      }

      if (cursor < p.end) pieces.push({ text: content.slice(cursor, p.end), hit: false })

      return pieces
    })
}