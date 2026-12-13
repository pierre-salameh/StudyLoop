import { useEffect, useState, type AnimationEvent, type ReactNode } from 'react'

export interface Spread {
  left: ReactNode
  right: ReactNode
}

interface Flip {
  dir: 'next' | 'prev'
  from: number
  to: number
}

interface Props {
  spreads: Spread[]
  index: number
  onIndex: (index: number) => void
}

// الكتاب المفتوح بصفحتين للشاشات الكبيرة، وبطاقتان متتاليتان للهاتف
function useDesktop() {
  const [desktop, setDesktop] = useState(
    () => window.matchMedia('(min-width: 1024px)').matches,
  )

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)')
    const update = () => setDesktop(query.matches)

    query.addEventListener('change', update)

    return () => query.removeEventListener('change', update)
  }, [])

  return desktop
}

export function Ornament() {
  return (
    <div className="flex items-center gap-3 text-accent/70" aria-hidden="true">
      <span className="h-px flex-1 bg-line" />
      <svg width="14" height="14" viewBox="0 0 14 14">
        <path d="M7 0l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="currentColor" />
      </svg>
      <span className="h-px flex-1 bg-line" />
    </div>
  )
}

export function Page({
  side,
  footer,
  children,
}: {
  side: 'left' | 'right'
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <div className={`page ${side === 'right' ? 'page-right' : 'page-left'} flex flex-col`}>
      <div
        className={`page-scroll min-h-0 flex-1 px-6 pb-3 pt-8 lg:pt-10 ${
          side === 'right' ? 'lg:pe-12 lg:ps-8' : 'lg:pe-8 lg:ps-12'
        }`}
      >
        {children}
      </div>

      {footer && <div className="pb-4 text-center text-xs text-muted">{footer}</div>}
    </div>
  )
}

const navButton =
  'rounded-xl border border-line px-4 py-2 text-sm text-muted transition hover:border-accent hover:text-accent disabled:pointer-events-none disabled:opacity-30'

export default function Book({ spreads, index, onIndex }: Props) {
  const desktop = useDesktop()
  const [shown, setShown] = useState(index)
  const [flip, setFlip] = useState<Flip | null>(null)

  const last = spreads.length - 1
  const go = (n: number) => onIndex(Math.max(0, Math.min(last, n)))

  // عند تغيّر الصفحة المطلوبة نقلب ورقة واحدة (أياً كانت المسافة)
  useEffect(() => {
    if (!desktop) {
      setShown(index)
      setFlip(null)

      return
    }

    if (flip === null && index !== shown) {
      setFlip({ dir: index > shown ? 'next' : 'prev', from: shown, to: index })
    }
  }, [desktop, index, shown, flip])

  // احتياط: إن لم يصل حدث انتهاء الحركة (تبويب مخفي مثلاً) نُنهي القلبة بمؤقّت
  useEffect(() => {
    if (!flip) return

    const timer = setTimeout(() => {
      setShown(flip.to)
      setFlip(null)
    }, 1300)

    return () => clearTimeout(timer)
  }, [flip])

  // في القراءة من اليمين: السهم الأيسر للأمام والأيمن للخلف
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null

      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT' ||
          el.isContentEditable)
      ) {
        return
      }

      if (e.altKey || e.ctrlKey || e.metaKey) return

      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        onIndex(Math.max(0, Math.min(last, index + 1)))
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        onIndex(Math.max(0, Math.min(last, index - 1)))
      }
    }

    window.addEventListener('keydown', onKey)

    return () => window.removeEventListener('keydown', onKey)
  }, [index, last, onIndex])

  const onLeafEnd = (e: AnimationEvent<HTMLDivElement>) => {
    if (!flip) return

    if (e.animationName === 'flip-next' || e.animationName === 'flip-prev') {
      setShown(flip.to)
      setFlip(null)
    }
  }

  const nav = (
    <div className="mt-6 flex items-center justify-between gap-4">
      <button onClick={() => go(index - 1)} disabled={index === 0} className={navButton}>
        → السابق
      </button>

      {spreads.length <= 16 ? (
        <div className="flex items-center gap-0">
          {spreads.map((_, i) => (
            <button
              key={i}
              onClick={() => go(i)}
              aria-label={`الصفحة ${i + 1}`}
              aria-current={i === index}
              className="grid h-6 w-6 place-items-center"
            >
              <span
                className={`h-2 rounded-full transition-all ${
                  i === index ? 'w-6 bg-accent' : 'w-2 bg-line hover:bg-muted'
                }`}
              />
            </button>
          ))}
        </div>
      ) : (
        <span className="text-sm text-muted">
          {index + 1} / {spreads.length}
        </span>
      )}

      <button onClick={() => go(index + 1)} disabled={index === last} className={navButton}>
        التالي ←
      </button>
    </div>
  )

  if (!desktop) {
    const spread = spreads[Math.min(index, last)]

    return (
      <section aria-label="كتاب المحاضرة">
        <div key={index} className="rise space-y-4">
          {spread.right}
          {spread.left}
        </div>
        {nav}
      </section>
    )
  }

  const leftIndex = flip ? (flip.dir === 'next' ? flip.to : flip.from) : shown
  const rightIndex = flip ? (flip.dir === 'next' ? flip.from : flip.to) : shown

  return (
    <section aria-label="كتاب المحاضرة">
        <div className="book-shell" style={{ height: 'clamp(600px, 86vh, 800px)' }}>
        <div className="book-spread relative h-full">
          <div className="absolute inset-y-0 left-0 w-1/2">{spreads[leftIndex].left}</div>
          <div className="absolute inset-y-0 right-0 w-1/2">{spreads[rightIndex].right}</div>

          <div className="pointer-events-none absolute inset-y-0 left-1/2 z-[1] w-px bg-line" />

          {flip && (
            <div
              key={`${flip.from}-${flip.to}`}
              className={`leaf ${flip.dir === 'next' ? 'leaf-next' : 'leaf-prev'}`}
              onAnimationEnd={onLeafEnd}
            >
              <div className="leaf-face">
                {flip.dir === 'next' ? spreads[flip.from].left : spreads[flip.from].right}
                <div className={`leaf-shade ${flip.dir === 'next' ? 'shade-left' : 'shade-right'}`} />
              </div>

              <div className="leaf-face leaf-back">
                {flip.dir === 'next' ? spreads[flip.to].right : spreads[flip.to].left}
                <div className={`leaf-shade ${flip.dir === 'next' ? 'shade-right' : 'shade-left'}`} />
              </div>
            </div>
          )}

          {!flip && index < last && (
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => go(index + 1)}
              className="page-corner corner-next"
            />
          )}

          {!flip && index > 0 && (
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => go(index - 1)}
              className="page-corner corner-prev"
            />
          )}
        </div>
      </div>

      {nav}

      <p className="sr-only" aria-live="polite">
        الصفحة {index + 1} من {spreads.length}
      </p>
    </section>
  )
}