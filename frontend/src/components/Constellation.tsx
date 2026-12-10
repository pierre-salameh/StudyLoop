import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { buildLinks, buildStars, VIEW } from '../lib/constellation'
import type { Concept, Mastery } from '../lib/types'

interface Props {
  concepts: Concept[]
  mastery: Mastery | null
  activeId: number | null
  onHover: (id: number | null) => void
  onSelect: (id: number) => void
}

const colorFor = (mastery: number | null) =>
  mastery === null
    ? 'var(--muted)'
    : mastery < 50
      ? 'var(--ring-bad)'
      : mastery < 80
        ? 'var(--ring-warn)'
        : 'var(--ring-good)'

// خلفية نجوم ثابتة (قيم شبه عشوائية ثابتة حتى لا تتغير بين العروض)
const dust = Array.from({ length: 70 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453
  const b = Math.sin(i * 78.233) * 12345.6789

  return {
    x: (a - Math.floor(a)) * VIEW.width,
    y: (b - Math.floor(b)) * VIEW.height,
    r: 0.5 + ((i * 7) % 10) / 10,
    delay: (i % 9) * 0.6,
  }
})

const format = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('ar') : null

export default function Constellation({
  concepts,
  mastery,
  activeId,
  onHover,
  onSelect,
}: Props) {
  const [now, setNow] = useState(() => Date.now())
  const [hovered, setHovered] = useState<number | null>(null)

  // نُعيد حساب اللمعان كل دقيقة حتى تخفت النجوم أمام عينيك
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)

    return () => clearInterval(timer)
  }, [])

  const stars = useMemo(
    () => buildStars(concepts, mastery, now),
    [concepts, mastery, now],
  )
  const links = useMemo(() => buildLinks(concepts), [concepts])
  const byId = useMemo(() => new Map(stars.map((s) => [s.id, s])), [stars])

  if (stars.length === 0) return null

  const tip = hovered !== null ? byId.get(hovered) : undefined

  const enter = (id: number) => {
    setHovered(id)
    onHover(id)
  }

  const leave = () => {
    setHovered(null)
    onHover(null)
  }

  const onKey = (e: KeyboardEvent<SVGGElement>, id: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onSelect(id)
    }
  }

  // حركة خفيفة لخلفية النجوم تتبع المؤشر
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width - 0.5) * -14
    const py = ((e.clientY - rect.top) / rect.height - 0.5) * -14

    e.currentTarget.style.setProperty('--px', `${px}px`)
    e.currentTarget.style.setProperty('--py', `${py}px`)
  }

  return (
    <section className="glass space-y-3 rounded-2xl p-5">
      <div>
        <h2 className="font-display text-xl">كوكبة المفاهيم</h2>
        <p className="mt-1 text-xs text-muted">
          حجم النجمة بحجم مصدرها في المحاضرة. لونها من فهمك. تخفت كلما اقترب
          موعد مراجعتها، وتنبض حين يحين.
        </p>
      </div>

      <div
        onPointerMove={onMove}
        className="relative aspect-[600/340] overflow-hidden rounded-xl border border-line bg-bg/50"
      >
        <svg
          viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full"
        >
          <g
            style={{
              transform: 'translate(var(--px, 0px), var(--py, 0px))',
              transition: 'transform 0.25s ease-out',
            }}
          >
            {dust.map((dot, i) => (
              <circle
                key={i}
                className="star-dot"
                cx={dot.x}
                cy={dot.y}
                r={dot.r}
                fill="var(--text)"
                style={{ '--d': `${dot.delay}s` } as CSSProperties}
              />
            ))}
          </g>

          {links.map((link) => {
            const a = byId.get(link.a)
            const b = byId.get(link.b)

            if (!a || !b) return null

            const touching = activeId !== null && (link.a === activeId || link.b === activeId)
            const dimmed = activeId !== null && !touching

            return (
              <line
                key={`${link.a}-${link.b}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={link.kind === 'topic' ? 'var(--accent)' : 'var(--muted)'}
                strokeWidth={touching ? 2 : link.kind === 'topic' ? 1.2 : 1}
                strokeDasharray={link.kind === 'sequence' ? '3 5' : undefined}
                opacity={touching ? 0.85 : dimmed ? 0.06 : link.kind === 'topic' ? 0.3 : 0.16}
                style={{ transition: 'opacity 0.2s' }}
              />
            )
          })}

          {stars.map((star) => {
            const color = colorFor(star.mastery)
            const untested = star.mastery === null
            const active = activeId === star.id
            const glow = star.freshness ?? 1
            const opacity = untested ? 0.9 : 0.4 + 0.6 * glow

            return (
              <g
                key={star.id}
                tabIndex={0}
                role="button"
                aria-label={`المفهوم ${star.position}: ${star.title}`}
                onPointerEnter={() => enter(star.id)}
                onPointerLeave={leave}
                onFocus={() => enter(star.id)}
                onBlur={leave}
                onClick={() => onSelect(star.id)}
                onKeyDown={(e) => onKey(e, star.id)}
                style={{ cursor: 'pointer', outline: 'none' }}
              >
                {star.due && (
                  <circle
                    className="halo"
                    cx={star.x}
                    cy={star.y}
                    r={star.radius + 10}
                    fill="var(--ring-warn)"
                  />
                )}

                {active && (
                  <circle
                    cx={star.x}
                    cy={star.y}
                    r={star.radius + 6}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth={2}
                  />
                )}

                <circle
                  cx={star.x}
                  cy={star.y}
                  r={star.radius}
                  fill={untested ? 'var(--surface)' : color}
                  fillOpacity={untested ? 1 : 0.22 + 0.5 * ((star.mastery ?? 0) / 100)}
                  stroke={color}
                  strokeWidth={2}
                  strokeDasharray={untested ? '3 3' : undefined}
                  opacity={opacity}
                  style={{
                    filter: untested ? undefined : `drop-shadow(0 0 ${2 + 7 * glow}px ${color})`,
                    transition: 'opacity 0.4s',
                  }}
                />

                <text
                  x={star.x}
                  y={star.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={star.radius > 15 ? 13 : 11}
                  fill="var(--text)"
                  style={{ pointerEvents: 'none', fontFamily: 'var(--font-display)' }}
                >
                  {star.position}
                </text>
              </g>
            )
          })}
        </svg>

        {tip && (
          <div
            className="glass pointer-events-none absolute z-10 w-56 rounded-xl p-3 text-xs shadow-xl"
            style={{
              left: `${(tip.x / VIEW.width) * 100}%`,
              top: `${(tip.y / VIEW.height) * 100}%`,
              transform: `translate(-50%, calc(-100% - ${tip.radius + 14}px))`,
            }}
          >
            <p dir="auto" className="font-display text-sm leading-snug">
              {tip.title}
            </p>
            <p className="mt-1 text-muted">
              {tip.mastery === null
                ? 'لم يُختبر بعد'
                : `فهمك ${tip.mastery}% (${tip.answered} إجابة)`}
            </p>
            {tip.due ? (
              <p className="mt-0.5 text-warn">حان موعد مراجعته</p>
            ) : (
              tip.nextReviewAt && (
                <p className="mt-0.5 text-muted">
                  المراجعة القادمة: {format(tip.nextReviewAt)}
                </p>
              )
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span>◌ لم تُختبر</span>
        <span className="text-bad">● أقل من 50%</span>
        <span className="text-warn">● حتى 80%</span>
        <span className="text-good">● فوق 80%</span>
        <span>خفوت = اقتراب موعد المراجعة (تقريب من جدولنا)</span>
        <span>خط ساطع = مصطلحات مشتركة · خط متقطع = ترتيب المحاضرة</span>
      </div>

      {mastery === null && (
        <p className="text-xs text-muted">
          ابدأ اختباراً لتضيء النجوم بحسب فهمك.
        </p>
      )}
    </section>
  )
}