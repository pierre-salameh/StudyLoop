import type { Concept, Mastery } from './types'

export const VIEW = { width: 600, height: 340 }

export interface Star {
  id: number
  position: number
  title: string
  x: number
  y: number
  radius: number
  mastery: number | null
  answered: number
  due: boolean
  // 1 = راجعتَه حديثاً، 0 = حان موعد مراجعته، null = لم يُختبر
  freshness: number | null
  lastAnsweredAt: string | null
  nextReviewAt: string | null
}

export interface Link {
  a: number
  b: number
  kind: 'topic' | 'sequence'
}

const GOLDEN_ANGLE = 2.399963

// نسبة ما بقي من الفاصل بين آخر إجابة وموعد المراجعة
function freshness(
  last: string | null,
  next: string | null,
  now: number,
): number | null {
  if (!last || !next) return null

  const start = Date.parse(last)
  const end = Date.parse(next)

  if (end <= start) return 0

  return Math.max(0, Math.min(1, 1 - (now - start) / (end - start)))
}

// توزيع النجوم على حلزون ذهبي: ثابت ومتناسق مهما كان عدد المفاهيم
export function buildStars(
  concepts: Concept[],
  mastery: Mastery | null,
  now: number,
): Star[] {
  const n = concepts.length

  if (n === 0) return []

  const lengths = concepts.map((c) => c.source_quote.length)
  const min = Math.min(...lengths)
  const max = Math.max(...lengths)

  return concepts.map((concept, i) => {
    const m = mastery?.concepts.find((c) => c.concept_id === concept.id)
    const r = 250 * Math.sqrt((i + 0.5) / n)
    const angle = i * GOLDEN_ANGLE
    const size = max === min ? 0.5 : (lengths[i] - min) / (max - min)

    return {
      id: concept.id,
      position: concept.position,
      title: concept.title,
      x: VIEW.width / 2 + r * Math.cos(angle),
      y: VIEW.height / 2 + r * Math.sin(angle) * 0.62,
      radius: 11 + size * 9,
      mastery: m?.mastery ?? null,
      answered: m?.answered ?? 0,
      due: m ? m.due && m.answered > 0 : false,
      freshness: freshness(m?.last_answered_at ?? null, m?.next_review_at ?? null, now),
      lastAnsweredAt: m?.last_answered_at ?? null,
      nextReviewAt: m?.next_review_at ?? null,
    }
  })
}

// تبسيط خفيف للعربية: نزيل التشكيل وأداة التعريف وبعض السوابق
const tokenize = (text: string) =>
  new Set(
    text
      .toLowerCase()
      .normalize('NFKC')
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .split(/[^\p{L}\p{N}]+/u)
      .map((word) => word.replace(/^(وال|بال|كال|فال|لل|ال)/, ''))
      .filter((word) => word.length >= 3),
  )

// خطوط بين المفاهيم المشتركة في مصطلحات نادرة، وخطوط خافتة لترتيب المحاضرة
export function buildLinks(concepts: Concept[]): Link[] {
  const sets = concepts.map((c) =>
    tokenize(`${c.title} ${c.summary} ${c.source_quote}`),
  )

  const frequency = new Map<string, number>()

  sets.forEach((set) =>
    set.forEach((word) => frequency.set(word, (frequency.get(word) ?? 0) + 1)),
  )

  // الكلمة التي تتكرر في أغلب المفاهيم لا تدل على علاقة خاصة
  const limit = Math.max(2, Math.ceil(concepts.length * 0.4))
  const links: Link[] = []
  const linked = new Set<string>()

  for (let i = 0; i < concepts.length; i++) {
    for (let j = i + 1; j < concepts.length; j++) {
      let shared = 0

      sets[i].forEach((word) => {
        if (sets[j].has(word) && (frequency.get(word) ?? 0) <= limit) shared++
      })

      if (shared >= 2) {
        links.push({ a: concepts[i].id, b: concepts[j].id, kind: 'topic' })
        linked.add(`${i}-${j}`)
      }
    }
  }

  for (let i = 0; i < concepts.length - 1; i++) {
    if (!linked.has(`${i}-${i + 1}`)) {
      links.push({ a: concepts[i].id, b: concepts[i + 1].id, kind: 'sequence' })
    }
  }

  return links
}