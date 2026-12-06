import type { ReactNode } from 'react'

export interface RingSegment {
  value: number | null
  due?: boolean
}

interface Props {
  segments: RingSegment[]
  size?: number
  stroke?: number
  label?: string
  children?: ReactNode
  stagger?: number
}

const polar = (
  cx: number,
  cy: number,
  r: number,
  angle: number,
): [number, number] => {
  const rad = ((angle - 90) * Math.PI) / 180

  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]
}

const arcPath = (cx: number, cy: number, r: number, start: number, end: number) => {
  const [x1, y1] = polar(cx, cy, r, start)
  const [x2, y2] = polar(cx, cy, r, end)
  const large = end - start > 180 ? 1 : 0

  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`
}

const colorFor = (value: number) =>
  value < 50 ? 'var(--bad)' : value < 80 ? 'var(--warn)' : 'var(--good)'

// قطاع لكل مفهوم: يمتلئ بنسبة الفهم، ويتوهج إن حان موعد مراجعته
export default function LoopRing({
  segments,
  size = 220,
  stroke = 14,
  stagger = 90,
  label,
  children,
}: Props) {
  const center = size / 2
  const radius = center - stroke
  const items: RingSegment[] = segments.length > 0 ? segments : [{ value: null }]
  const n = items.length
  const slot = 360 / n
  const gap = n > 1 ? Math.min(8, slot * 0.2) : 0
  const span = n > 1 ? slot - gap : 359.9

  return (
    <div
      className="relative"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
        {items.map((segment, i) => {
          const start = i * slot + gap / 2
          const end = start + span
          const fraction =
            segment.value === null
              ? 0
              : Math.max(0, Math.min(100, segment.value)) / 100

          return (
            <g key={i}>
              <path
                d={arcPath(center, center, radius, start, end)}
                fill="none"
                stroke="var(--border)"
                strokeWidth={stroke}
                strokeLinecap="round"
              />

              {segment.due && (
                <path
                  className="loop-due"
                  d={arcPath(center, center, radius, start, end)}
                  fill="none"
                  stroke="var(--warn)"
                  strokeWidth={stroke + 8}
                  strokeLinecap="round"
                />
              )}

              {segment.value !== null && fraction > 0 && (
                <path
                  className="ring-fill"
                  d={arcPath(center, center, radius, start, start + span * fraction)}
                  fill="none"
                  stroke={colorFor(segment.value)}
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  pathLength={1}
                  style={{ animationDelay: `${i * stagger}ms` }}
                />
              )}
            </g>
          )
        })}
      </svg>

      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}

// شعار: حلقة من أربعة أقواس (اقرأ، افهم، اختبر، راجع) والأخير خافت: الحلقة المفتوحة
export function LoopLogo({ size = 30 }: { size?: number }) {
  const c = size / 2
  const r = c - 3

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <path
          key={i}
          d={arcPath(c, c, r, i * 90 + 8, i * 90 + 82)}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={3.2}
          strokeLinecap="round"
          opacity={i === 3 ? 0.35 : 1}
        />
      ))}
    </svg>
  )
}