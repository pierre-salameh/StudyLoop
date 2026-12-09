import type { ReactNode } from 'react'
import LoopRing, { LoopLogo, type RingSegment } from './LoopRing'
import ThemeToggle from './ThemeToggle'
import { Link } from 'react-router-dom'

// قيم توضيحية للعرض فقط، وهي موسومة في الواجهة بأنها مثال
const demo: RingSegment[] = [
  { value: 92 },
  { value: 71 },
  { value: 48, due: true },
  { value: 100 },
  { value: 63 },
  { value: 28, due: true },
]

interface Props {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}

export default function AuthLayout({ title, subtitle, children, footer }: Props) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <Link to="/" className="flex items-center gap-2.5">
          <LoopLogo size={34} />
          <span className="font-display text-2xl">StudyLoop</span>
        </Link>

        <div className="text-center">
          <div className="relative mx-auto w-fit">
            <div className="orbit absolute -inset-8 rounded-full border border-dashed border-line" />
            <LoopRing
              segments={demo}
              size={280}
              stroke={16}
              label="مثال توضيحي لحلقة الفهم"
            >
              <div className="text-center">
                <div className="font-display text-5xl">٧٢٪</div>
                <div className="mt-1 text-xs text-muted">مثال توضيحي</div>
              </div>
            </LoopRing>
          </div>

          <h2 className="mt-12 font-display text-3xl leading-snug">
            كل مفهوم لم تفهمه حلقة مفتوحة.
            <br />
            أغلقها.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-muted">
            ارفع محاضرتك، وسنشرحها ونختبرك فيها ونذكّرك بما أوشكت أن تنساه، وكل
            ذلك بأدلة من نصّك أنت.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-2 text-xs">
          <span className="rounded-full border border-line px-3 py-1 text-good">
            ✓ اقتباس حرفي من محاضرتك
          </span>
          <span className="rounded-full border border-line px-3 py-1 text-good">
            ✓ تحقق بنموذج مستقل
          </span>
          <span className="rounded-full border border-line px-3 py-1 text-warn">
            أمثلة الذكاء الاصطناعي موسومة دائماً
          </span>
        </div>
      </section>

      <section className="relative grid place-items-center p-6">
        <div className="absolute end-6 top-6">
          <ThemeToggle />
        </div>

        <div className="rise w-full max-w-md space-y-6">
                   <Link to="/" className="flex items-center gap-2.5 lg:hidden">
            <LoopLogo />
            <span className="font-display text-xl">StudyLoop</span>
          </Link>

          <div>
            <h1 className="font-display text-3xl">{title}</h1>
            <p className="mt-1.5 text-muted">{subtitle}</p>
          </div>

          <div className="glass rounded-2xl p-6">{children}</div>

          <p className="text-center text-sm text-muted">{footer}</p>
        </div>
      </section>
    </div>
  )
}