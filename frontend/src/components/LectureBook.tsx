import { useMemo, useState } from 'react'
import { buildIndex, passageFor } from '../lib/evidence'
import type { LectureDetail, Mastery } from '../lib/types'
import Book, { Ornament, Page, type Spread } from './Book'
import ExplanationPanel from './ExplanationPanel'
import LoopRing from './LoopRing'
import RichText from './RichText'
import { Button, Chip } from './ui'

const ar = (n: number) => n.toLocaleString('ar')

const dotColor = (value: number | null) =>
  value === null
    ? 'var(--border)'
    : value < 50
      ? 'var(--ring-bad)'
      : value < 80
        ? 'var(--ring-warn)'
        : 'var(--ring-good)'

interface Props {
  lecture: LectureDetail
  mastery: Mastery | null
  index: number
  onIndex: (index: number) => void
  onRequest: (conceptId: number, style: string) => Promise<void>
}

export default function LectureBook({ lecture, mastery, index, onIndex, onRequest }: Props) {
  const [pulse, setPulse] = useState(false)
  const [styles, setStyles] = useState<Record<number, string>>({})

  const concepts = lecture.concepts
  const total = concepts.length

  const textIndex = useMemo(() => buildIndex(lecture.content), [lecture.content])

  const passages = useMemo(
    () =>
      new Map(
        concepts.map((c) => [c.id, passageFor(lecture.content, textIndex, c.source_quote)]),
      ),
    [concepts, lecture.content, textIndex],
  )

  const stat = (id: number) => mastery?.concepts.find((c) => c.concept_id === id)
  const overall = mastery?.overall ?? null

  const go = (i: number) => {
    setPulse(false)
    onIndex(i)
  }

  const cover: Spread = {
    right: (
      <Page side="right">
        <div className="flex min-h-full flex-col items-center justify-center gap-5 text-center">
          <span className="text-xs tracking-widest text-muted">محاضرة</span>

          <h2 dir="auto" className="font-display text-4xl leading-snug">
            {lecture.title}
          </h2>

          <div className="w-40">
            <Ornament />
          </div>

          <LoopRing
            segments={concepts.map((c) => {
              const m = stat(c.id)

              return { value: m?.mastery ?? null, due: !!m && m.due && m.answered > 0 }
            })}
            size={170}
            stroke={12}
            label="حلقة فهمك"
          >
            <div className="text-center">
              <div className="font-display text-3xl">
                {overall === null ? ar(total) : `${Math.round(overall)}%`}
              </div>
              <div className="text-xs text-muted">{overall === null ? 'مفهوماً' : 'فهمك'}</div>
            </div>
          </LoopRing>

          <Button onClick={() => go(1)} disabled={total === 0}>
            ابدأ القراءة
          </Button>
        </div>
      </Page>
    ),
    left: (
      <Page side="left" footer="الفهرس">
        <div className="space-y-5">
          <h3 className="font-display text-3xl">الفهرس</h3>
          <Ornament />

          <ol className="space-y-1">
            {concepts.map((c, i) => {
              const m = stat(c.id)

              return (
                <li key={c.id}>
                  <button
                    onClick={() => go(i + 1)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition hover:bg-surface2"
                  >
                    <span className="w-6 shrink-0 font-display text-accent">{ar(i + 1)}</span>
                    <span dir="auto" className="min-w-0 flex-1 truncate">
                      {c.title}
                    </span>
                    {m?.due && m.answered > 0 && (
                      <span className="text-xs text-warn">مراجعة</span>
                    )}
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: dotColor(m?.mastery ?? null) }}
                    />
                  </button>
                </li>
              )
            })}
          </ol>

          <p className="text-xs text-muted">اضغط على عنوان لتقلب إلى صفحته.</p>
        </div>
      </Page>
    ),
  }

  const pages: Spread[] = concepts.map((concept, i) => {
    const passage = passages.get(concept.id) ?? []
    const hasExplanation = concept.explanations.some((e) => e.status === 'ready')

    return {
      right: (
        <Page side="right" footer={`— ${ar(i + 1)} —`}>
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs tracking-wide text-muted">
                من محاضرتك · المفهوم {ar(i + 1)} من {ar(total)}
              </span>
              <Chip tone="good">✓ اقتباس حرفي</Chip>
            </div>

            <h2 dir="auto" className="font-display text-3xl leading-snug">
              {concept.title}
            </h2>

            <Ornament />

            {passage.length > 0 ? (
              <div dir="auto" className="page-text space-y-4">
                {passage.map((paragraph, p) => (
                  <p key={p}>
                    {paragraph.map((piece, k) =>
                      piece.hit ? (
                        <mark key={k} className={`passage-hit ${pulse ? 'pulse' : ''}`}>
                          {piece.text}
                        </mark>
                      ) : (
                        <span key={k}>{piece.text}</span>
                      ),
                    )}
                  </p>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <Chip tone="warn">تعذّر تحديد موضع الاقتباس في النص</Chip>
                <blockquote dir="auto" className="page-text border-s-2 border-accent/60 ps-4">
                  {concept.source_quote}
                </blockquote>
              </div>
            )}
          </div>
        </Page>
      ),
      left: (
        <Page side="left" footer={`— ${ar(i + 1)} —`}>
          <div
            className="space-y-5"
            onPointerEnter={() => setPulse(true)}
            onPointerLeave={() => setPulse(false)}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted">الشرح</span>
              {!hasExplanation && <Chip>ملخص بالذكاء الاصطناعي</Chip>}
            </div>

            {!hasExplanation && (
              <p
                dir="auto"
                className="rounded-xl border-s-2 border-accent/60 bg-surface2/40 px-4 py-3 leading-8 text-ink/90"
              >
                <RichText text={concept.summary} />
              </p>
            )}

            <ExplanationPanel
              key={concept.id}
              concept={concept}
              selected={styles[concept.id] ?? null}
              onSelect={(style) => setStyles((s) => ({ ...s, [concept.id]: style }))}
              onRequest={onRequest}
            />
          </div>
        </Page>
      ),
    }
  })

  const dueList = mastery?.concepts.filter((c) => c.due && c.answered > 0) ?? []

  const end: Spread = {
    right: (
      <Page side="right">
        <div className="flex min-h-full flex-col items-center justify-center gap-5 text-center">
          <span className="text-xs tracking-widest text-muted">الخاتمة</span>
          <h2 className="font-display text-4xl leading-snug">أنهيتَ قراءة المحاضرة</h2>
          <p className="max-w-xs leading-8 text-muted">
            القراءة نصف الحلقة. اختبر نفسك لتعرف ما ثبت منها وما يحتاج عودة.
          </p>
          <Button
            onClick={() =>
              document
                .getElementById('quiz-panel')
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }
          >
            انتقل إلى الاختبار
          </Button>
        </div>
      </Page>
    ),
    left: (
      <Page side="left">
        <div className="space-y-5">
          <h3 className="font-display text-3xl">تنتظر عودتك</h3>
          <Ornament />

          {dueList.length === 0 ? (
            <p className="leading-8 text-muted">لا مفهوم يحتاج مراجعة الآن.</p>
          ) : (
            <ul className="space-y-1">
              {dueList.map((c) => (
                <li key={c.concept_id}>
                  <button
                    onClick={() => go(concepts.findIndex((x) => x.id === c.concept_id) + 1)}
                    dir="auto"
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start transition hover:bg-surface2"
                  >
                    <span className="min-w-0 flex-1 truncate">{c.title}</span>
                    <span className="text-xs text-warn">{c.mastery}%</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Page>
    ),
  }

  return (
    <div id="book" className="scroll-mt-24">
      <Book spreads={[cover, ...pages, end]} index={index} onIndex={go} />
    </div>
  )
}