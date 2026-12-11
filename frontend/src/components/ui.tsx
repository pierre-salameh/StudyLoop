import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from 'react'

type Variant = 'primary' | 'ghost' | 'danger'

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink hover:brightness-110',
  ghost: 'border border-line text-ink hover:border-accent hover:text-accent',
  danger: 'border border-bad/40 text-bad hover:bg-bad/10',
}

export const inputClass =
  'w-full rounded-xl border border-line bg-surface2/60 px-3.5 py-2.5 text-ink outline-none transition placeholder:text-muted/60 focus:border-accent'

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
    />
  )
}

export function Field({
  label,
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-muted">{label}</span>
      <input {...props} className={inputClass} />
      {error && <span className="block text-sm text-bad">{error}</span>}
    </label>
  )
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm text-bad">
      {children}
    </p>
  )
}


type Tone = 'good' | 'warn' | 'muted'

const tones: Record<Tone, string> = {
  good: 'border-good/40 text-good',
  warn: 'border-warn/40 text-warn',
  muted: 'border-line text-muted',
}

// شارة صغيرة تصف مصدر المحتوى ودرجة التحقق منه
export function Chip({
  tone = 'muted',
  children,
}: {
  tone?: Tone
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs ${tones[tone]}`}
    >
      {children}
    </span>
  )
}


// نمط الأزرار للروابط (Link)، يطابق Button
export const linkButton = (variant: Variant = 'primary', extra = '') =>
  `inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${variants[variant]} ${extra}`