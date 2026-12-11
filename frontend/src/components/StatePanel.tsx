import type { ReactNode } from 'react'
import LoopRing from './LoopRing'

interface Props {
  kind: 'loading' | 'empty' | 'error'
  title: string
  text?: string
  action?: ReactNode
}

// بطاقة واحدة للتحميل والفراغ والخطأ، فتبدو كل الحالات متسقة
export default function StatePanel({ kind, title, text, action }: Props) {
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      aria-live={kind === 'error' ? 'assertive' : 'polite'}
      className="glass rise grid place-items-center gap-4 rounded-3xl p-10 text-center"
    >
      {kind === 'loading' ? (
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent" />
      ) : (
        <LoopRing
          segments={
            kind === 'error'
              ? [{ value: 25 }, { value: null }, { value: null }, { value: null }]
              : [{ value: null }, { value: null }, { value: null }, { value: null }]
          }
          size={96}
          stroke={9}
          label={kind === 'error' ? 'حلقة بها خلل' : 'حلقة فارغة'}
        >
          {kind === 'error' && <span className="font-display text-2xl text-bad">!</span>}
        </LoopRing>
      )}

      <h2 className="font-display text-2xl">{title}</h2>

      {text && <p className="max-w-md text-sm leading-7 text-muted">{text}</p>}

      {action}
    </div>
  )
}