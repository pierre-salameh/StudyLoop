import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import LensDemo from '../components/LensDemo'
import LoopRing, { LoopLogo, type RingSegment } from '../components/LoopRing'
import Navbar from '../components/Navbar'
import Reveal from '../components/Reveal'
import { Chip, linkButton } from '../components/ui'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import DemoBanner from '../components/DemoBanner'



const heroRing: RingSegment[] = [
  { value: 92 },
  { value: 71 },
  { value: 48, due: true },
  { value: 100 },
  { value: 63 },
  { value: 28, due: true },
]

const steps = [
  {
    title: 'ارفع',
    text: 'الصق نص المحاضرة أو اسحب ملف PDF. يُقرأ الملف داخل متصفحك، وتختار الصفحات وتصحّح النص قبل الحفظ.',
  },
  {
    title: 'افهم',
    text: 'مفاهيم باقتباسات حرفية من نصّك، وشرح بأربعة أنماط. وزر «لم أفهم» ينقلك إلى نمط آخر.',
  },
  {
    title: 'اختبر',
    text: 'أسئلة اختيار من متعدد وصح/خطأ. وبعد كل إجابة تُضاء الجملة التي تثبتها في محاضرتك.',
  },
  {
    title: 'راجع',
    text: 'تكرار متباعد: ما لم تفهمه يعود قريباً، وما أتقنته يغيب أسبوعاً. وهكذا تُغلق الحلقة.',
  },
]

const principles = [
  {
    title: 'اقتباس حرفي',
    text: 'كل مفهوم وكل سؤال معه جملة منسوخة من محاضرتك، ويتحقق منها الكود لا النموذج.',
  },
  {
    title: 'تحقق منفصل',
    text: 'مرحلة ثانية بتعليمات صارمة تقارن ادعاءات الشرح بنصّك قبل أن تراها.',
  },
  {
    title: 'الأمثلة موسومة',
    text: 'ما يضيفه الذكاء الاصطناعي من عنده يظهر بشارة واضحة تميّزه عن محاضرتك.',
  },
  {
    title: 'بلّغ فيُستبعد',
    text: 'أي سؤال معيب تبلّغ عنه يخرج فوراً من اختباراتك ومن حساب فهمك.',
  },
]

const features = [
  {
    title: 'استيراد PDF خاص',
    text: 'قراءة الملف داخل متصفحك، واختيار الصفحات، ومعاينة قابلة للتعديل، وتقدير لزمن التحليل.',
  },
  {
    title: 'شرح بأربعة أنماط',
    text: 'مبسّط، وبمثال، وبتشبيه، وخطوة بخطوة. وإن تعذّر شرح موثوق نعرض لك نص محاضرتك كما هو بدل أن نتركك بلا شيء.',
  },
  {
    title: 'عدسة الدليل',
    text: 'مرّر على مفهوم فيُضاء مصدره في نص المحاضرة، وبعد كل إجابة يظهر المقطع الذي يثبتها.',
  },
  {
    title: 'حلقة الفهم',
    text: 'قطاع لكل مفهوم يمتلئ بقدر فهمك، ويتوهج حين يحين موعد مراجعته.',
  },
  {
    title: 'كوكبة المفاهيم',
    text: 'خريطة نجوم لمحاضرتك: اللون من فهمك، واللمعان من حداثة مراجعتك، وتخفت النجمة كلما اقترب موعد نسيانها.',
  },
  {
    title: 'نماذج على جهازك',
    text: 'يعمل التحليل بنماذج محلية عبر Ollama، فلا تغادر محاضراتك جهازك.',
  },
]

const faq = [

  {
    q: 'هل هذه النسخة المنشورة هي التطبيق الكامل؟',
    a: 'لا، هذه نسخة تجريبية ثابتة تعمل داخل متصفحك على محتوى مولَّد سلفاً من النظام الحقيقي (محاضرة عن REST): تتصفح الكتاب وتختبر نفسك وتراجع. أما استخراج المفاهيم وتوليد الشروح والأسئلة فيحتاج نماذج ذكاء اصطناعي تعمل على جهازك، ولذلك هو غير متاح هنا. الكود الكامل وتعليمات التشغيل على GitHub.',
  },

  {
    q: 'هل تُرسل محاضراتي إلى الإنترنت؟',
    a: 'لا. تعمل نماذج التحليل على جهازك عبر Ollama، ويُقرأ ملف PDF داخل متصفحك فلا يُرفع منه إلا النص إلى خادمك المحلي.',
  },
  {
    q: 'هل الشرح والأسئلة دائماً صحيحة؟',
    a: 'لا، ولا ندّعي ذلك. كل محتوى يمر على فحوص آلية ومدقّق مستقل، لكنه مرشّح لا ضمان، وقد يمر خطأ دقيق. لذلك تظهر الأمثلة بشارة واضحة، وتستطيع الإبلاغ عن أي سؤال فيُستبعد.',
  },
  {
    q: 'ما اللغات والمواد المدعومة؟',
    a: 'الواجهة عربية، ويتعامل النظام مع محاضرات عربية تتخللها مصطلحات إنجليزية. جُرّب أساساً على محاضرات برمجية، ولم يُختبر بالعمق نفسه على مواد أخرى.',
  },
  {
    q: 'هل أستطيع رفع PDF ممسوح ضوئياً؟',
    a: 'ليس بعد. الاستيراد يعمل مع الملفات التي فيها نص قابل للتحديد. والتعرّف على النص من الصور (OCR) مدرج في خطتنا.',
  },
  {
    q: 'كم يستغرق التحليل؟',
    a: 'دقائق لكل محاضرة على لابتوب عادي، ويعمل في الخلفية فيمكنك ترك الصفحة. وإعداد أسئلة محاضرة كاملة قد يحتاج ربع ساعة أو أكثر.',
  },
]

const section = 'mx-auto max-w-6xl px-5py-14 sm:py-20'

export default function Landing() {

  useDocumentTitle('مدرّس ذكي يُثبت كل ما يقوله')
  const { user } = useAuth()

  return (
    <div className="min-h-screenoverflow-x-clip">

      <a href="#main" className="skip-link">
        انتقل إلى المحتوى
      </a>

      <DemoBanner />
      <Navbar variant="public" />
      <main id="main" tabIndex={-1} className="outline-none">

      {/* البداية */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-6">
          <Chip tone="good">مدرّس ذكي يُثبت كل ما يقوله</Chip>

          <h1 className="font-display text-4xl leading-[1.4] sm:text-5xl lg:text-6xl">
            كل مفهوم لم تفهمه
            <br />
            حلقة مفتوحة. <span className="text-accent">أغلقها.</span>
          </h1>

          <p className="max-w-xl text-lg leading-8 text-muted">
            ارفع محاضرتك نصاً أو PDF، فيستخرج StudyLoop مفاهيمها ويشرحها ويختبرك
            فيها، ويقيس فهمك مفهوماً مفهوماً، ويذكّرك بما أوشكت أن تنساه. وكل شيء
            معه دليل حرفي من نصّك أنت.
          </p>

          <div className="flex flex-wrap gap-3">
            <Link
              to={user ? '/dashboard' : '/register'}
              className={linkButton('primary', '!px-6 !py-3')}
            >
              {user ? 'افتح لوحتك' : 'ابدأ حلقتك الأولى'}
            </Link>
            <a href="#demo" className={linkButton('ghost', '!px-6 !py-3')}>
              شاهد العدسة تعمل ↓
            </a>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Chip>نماذج تعمل على جهازك</Chip>
            <Chip>الـ PDF لا يغادر متصفحك</Chip>
            <Chip>واجهة عربية بالكامل</Chip>
          </div>
        </div>

        <div className="relative mx-auto w-fit scale-[0.85] sm:scale-100">
          <div className="orbit absolute -inset-10 rounded-full border border-dashed border-line" />

          <LoopRing segments={heroRing} size={300} stroke={18} label="مثال توضيحي لحلقة الفهم">
            <div className="text-center">
              <div className="font-display text-6xl">72%</div>
              <div className="mt-1 text-xs text-muted">مثال توضيحي</div>
            </div>
          </LoopRing>

          <span
            className="hidden sm:block float absolute -start-6 top-6 rounded-full border border-line bg-surface px-3 py-1 text-xs text-good shadow-lg"
            style={{ '--d': '0s' } as CSSProperties}
          >
            ✓ اقتباس حرفي
          </span>
          <span
            className="hidden sm:block float absolute -end-4 top-1/2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-good shadow-lg"
            style={{ '--d': '1.4s' } as CSSProperties}
          >
            ✓ تحقق مستقل
          </span>
          <span
            className="hidden sm:block float absolute -bottom-2 start-8 rounded-full border border-line bg-surface px-3 py-1 text-xs text-warn shadow-lg"
            style={{ '--d': '2.6s' } as CSSProperties}
          >
            مثال AI موسوم
          </span>
        </div>
      </section>

      {/* العرض التفاعلي */}
      <section id="demo" className={section}>
        <Reveal className="mb-8 max-w-2xl space-y-3">
          <h2 className="font-display text-4xl">اللمس يكشف المصدر</h2>
          <p className="text-muted">
            مرّر المؤشر على مفهوم لترى الجملة التي استُخرج منها في نص المحاضرة،
            واضغط عليه لتثبّته. هذا ما يحدث مع محاضراتك الحقيقية.
          </p>
        </Reveal>

        <Reveal delay={100}>
          <LensDemo />
        </Reveal>
      </section>

      {/* كيف تعمل */}
      <section id="how" className={section}>
        <Reveal className="mb-10 max-w-2xl space-y-3">
          <h2 className="font-display text-4xl">أربع خطوات تُغلق الحلقة</h2>
          <p className="text-muted">كل خطوة تملأ قطاعاً من حلقتك.</p>
        </Reveal>

        <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <li key={step.title}>
              <Reveal delay={i * 90} className="h-full">
                <div className="glass h-full space-y-4 rounded-2xl p-5">
                  <LoopRing
                    segments={[0, 1, 2, 3].map((j) => ({ value: j <= i ? 100 : null }))}
                    size={64}
                    stroke={7}
                    stagger={60}
                    label={`الخطوة ${i + 1}`}
                  >
                    <span className="font-display text-lg">{i + 1}</span>
                  </LoopRing>
                  <h3 className="font-display text-2xl">{step.title}</h3>
                  <p className="text-sm leading-7 text-muted">{step.text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      {/* الثقة */}
      <section id="trust" className={section}>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
          <Reveal className="space-y-4">
            <h2 className="font-display text-4xl">لا تصدّقنا. تحقّق بنفسك.</h2>
            <p className="leading-8 text-muted">
              النماذج اللغوية تخطئ وتختلق، ولذلك بنينا كل شيء على أن نُثبت ما
              نقوله لا أن ندّعيه.
            </p>

            <div className="rounded-2xl border border-warn/40 bg-warn/10 p-4 text-sm leading-7 text-warn">
              <p className="font-medium">حدودنا، بصراحة</p>
              <p className="mt-1">
                المدقّق مرشّح لا ضمان، وقد يمر خطأ دقيق. نوثّق هذه القيود
                ونقيس جودة التحقق بمجموعات تقييم صغيرة مفتوحة في المستودع.
              </p>
              <a
                href="https://github.com/pierre-salameh/StudyLoop"
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block underline"
              >
                اقرأ القيود المعروفة على GitHub
              </a>
            </div>
          </Reveal>

          <ul className="grid gap-4 sm:grid-cols-2">
            {principles.map((p, i) => (
              <li key={p.title}>
                <Reveal delay={i * 80} className="h-full">
                  <div className="glass h-full space-y-2 rounded-2xl p-5">
                    <h3 className="font-display text-xl text-accent">{p.title}</h3>
                    <p className="text-sm leading-7 text-muted">{p.text}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* المزايا */}
      <section id="features" className={section}>
        <Reveal className="mb-10 max-w-2xl space-y-3">
          <h2 className="font-display text-4xl">كل ما تحتاجه لتفهم فعلاً</h2>
        </Reveal>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <li key={f.title}>
              <Reveal delay={(i % 3) * 80} className="h-full">
                <div className="glass h-full space-y-2 rounded-2xl p-5">
                  <h3 className="font-display text-xl">{f.title}</h3>
                  <p className="text-sm leading-7 text-muted">{f.text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* أسئلة شائعة */}
      <section id="faq" className="mx-auto max-w-3xl px-5 py-20">
        <Reveal className="mb-8">
          <h2 className="font-display text-4xl">أسئلة شائعة</h2>
        </Reveal>

        <div className="space-y-3">
          {faq.map((item) => (
            <details key={item.q} className="glass group rounded-2xl p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {item.q}
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="shrink-0 text-muted transition group-open:rotate-180"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </summary>
              <p className="mt-3 text-sm leading-7 text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* دعوة أخيرة */}
      <section className="mx-auto max-w-4xl px-5 pb-24">
        <Reveal>
          <div className="glass grid place-items-center gap-5 rounded-3xl p-10 text-center">
            <LoopRing
              segments={[{ value: 100 }, { value: 100 }, { value: 100 }, { value: null }]}
              size={96}
              stroke={9}
              label="حلقة شبه مكتملة"
            />
            <h2 className="font-display text-4xl">الحلقة تنتظر قطاعها الأخير</h2>
            <p className="max-w-xl text-muted">
              ابدأ بمحاضرة واحدة، وانظر كيف تتحول إلى مفاهيم وأسئلة وحلقة تمتلئ.
            </p>
            <Link
              to={user ? '/dashboard' : '/register'}
              className={linkButton('primary', '!px-7 !py-3')}
            >
              {user ? 'افتح لوحتك' : 'ابدأ الآن'}
            </Link>
          </div>
        </Reveal>
      </section>
      </main>

      <footer className="border-t border-line/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted">
          <div className="flex items-center gap-2.5">
            <LoopLogo size={24} />
            <span className="font-display text-lg text-ink">StudyLoop</span>
          </div>

          <nav className="flex flex-wrap gap-4">
            <a href="#demo" className="hover:text-ink">جرّبها</a>
            <a href="#how" className="hover:text-ink">كيف تعمل</a>
            <a href="#trust" className="hover:text-ink">الثقة</a>
            <a href="#faq" className="hover:text-ink">أسئلة شائعة</a>
            <a
              href="https://github.com/pierre-salameh/StudyLoop"
              target="_blank"
              rel="noreferrer"
              className="hover:text-ink"
            >
              الكود على GitHub
            </a>
          </nav>

          <span>© 2026 StudyLoop</span>
        </div>
      </footer>
    </div>
  )
}