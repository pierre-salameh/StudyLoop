import { useId, type ReactNode } from 'react'

export interface RingSegment {
  value: number | null
  due?: boolean
}

interface Props {
  segments: RingSegment[]
  size?: number
  stroke?: number
  label?: string
  stagger?: number
  children?: ReactNode
}

const polar = (cx: number, cy: number, r: number, angle: number): [number, number] => {
  const rad = ((angle - 90) * Math.PI) / 180

  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]
}

const arcPath = (cx: number, cy: number, r: number, from: number, to: number) => {
  const [x1, y1] = polar(cx, cy, r, from)
  const [x2, y2] = polar(cx, cy, r, to)
  const large = to - from > 180 ? 1 : 0

  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`
}

const colorFor = (value: number) =>
  value < 50 ? 'var(--ring-bad)' : value < 80 ? 'var(--ring-warn)' : 'var(--ring-good)'

export default function LoopRing({
  segments,
  size = 220,
  stroke = 14,
  label,
  stagger = 90,
  children,
}: Props) {
  const uid = useId().replace(/:/g, '')
  const center = size / 2

  // سماكة رفيعة تتناسب مع الحجم، فلا تلتصق القطاعات ببعضها
  const width = Math.max(3, Math.min(stroke * 0.5, size * 0.04))
  const radius = center - width * 3.2
  const dueRadius = radius + width * 1.9

  const items = segments.length > 0 ? segments : [{ value: null }]
  const count = items.length
  const slot = 360 / count
  const gap = count > 1 ? Math.min(10, slot * 0.22) : 0
  const span = count > 1 ? slot - gap : 359.9

  // علامات دقيقة كميناء الساعة، للأحجام الكبيرة فقط
  const tickCount = size >= 140 ? 60 : 0
  const tickOuter = radius - width * 1.9
  const unit = Math.max(0.5, size / 300)

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0">
        <defs>
          <radialGradient id={`${uid}-glow`}>
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.14" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx={center} cy={center} r={radius - width * 3} fill={`url(#${uid}-glow)`} />

        {Array.from({ length: tickCount }, (_, t) => {
          const major = t % 5 === 0
          const angle = (t * 360) / tickCount
          const [x1, y1] = polar(center, center, tickOuter, angle)
          const [x2, y2] = polar(center, center, tickOuter - (major ? 5 : 2.5) * unit, angle)

          return (
            <line
              key={t}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="var(--muted)"
              strokeOpacity={major ? 0.5 : 0.25}
              strokeWidth={major ? 1.4 : 1}
              strokeLinecap="round"
            />
          )
        })}

        {items.map((item, i) => {
          const start = i * slot + gap / 2
          const end = start + span
          const filled = item.value === null ? 0 : Math.max(0, Math.min(1, item.value / 100))
          const color = item.value === null ? 'var(--border)' : colorFor(item.value)
          const [dotX, dotY] = polar(center, center, dueRadius, start + span / 2)

          return (
            <g key={i}>
              <path
                d={arcPath(center, center, radius, start, end)}
                fill="none"
                stroke="var(--border)"
                strokeOpacity={0.7}
                strokeWidth={width}
                strokeLinecap="round"
              />

              {filled > 0 && (
                <path
                  d={arcPath(center, center, radius, start, start + span * filled)}
                  pathLength={1}
                  fill="none"
                  stroke={color}
                  strokeWidth={width}
                  strokeLinecap="round"
                  className="ring-draw"
                  style={{
                    animationDelay: `${i * stagger}ms`,
                    filter: `drop-shadow(0 0 ${width * 0.9}px color-mix(in srgb, ${color} 40%, transparent))`,
                  }}
                />
              )}

              {item.due && (
                <g className="loop-due">
                  <path
                    d={arcPath(center, center, dueRadius, start + 2, end - 2)}
                    fill="none"
                    stroke="var(--ring-warn)"
                    strokeWidth={Math.max(1.5, width * 0.3)}
                    strokeLinecap="round"
                  />
                  <circle cx={dotX} cy={dotY} r={Math.max(2, width * 0.45)} fill="var(--ring-warn)" />
                </g>
              )}
            </g>
          )
        })}
      </svg>

      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  )
}

export function LoopLogo({ size = 28 }: { size?: number }) {
  const c = size / 2
  const r = c - 3

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <path
          key={i}
          d={arcPath(c, c, r, i * 90 + 7, i * 90 + 77)}
          fill="none"
          stroke={i === 3 ? 'var(--border)' : 'var(--accent)'}
          strokeOpacity={i === 3 ? 1 : 1 - i * 0.18}
          strokeWidth={Math.max(2, size * 0.09)}
          strokeLinecap="round"
        />
      ))}
    </svg>
  )
}