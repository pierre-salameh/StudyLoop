import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'

export default function GlowCard({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)

  // نمرّر موضع المؤشر إلى CSS ليتبعه التوهج
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = ref.current

    if (!el) return

    const rect = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`)
    el.style.setProperty('--my', `${e.clientY - rect.top}px`)
  }

  return (
    <div
      ref={ref}
      onPointerMove={move}
      className={`glow-card glass rounded-2xl ${className}`}
    >
      <div className="relative h-full p-5">{children}</div>
    </div>
  )
}