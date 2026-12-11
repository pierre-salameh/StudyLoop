import { Link } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { LoopLogo } from '../components/LoopRing'
import Reveal from '../components/Reveal'
import { Chip, linkButton } from '../components/ui'
import { useDocumentTitle } from '../lib/useDocumentTitle'

const ar = (n: number) => n.toLocaleString('ar')

const journey = [
  { title: 'ارفع', text: 'نص أو ملف PDF يُقرأ داخل متصفحك.' },
  { title: 'مفاهيم', text: 'يستخرجها نموذج، ويتحقق الكود أن اقتباس كل مفهوم موجود حرفياً في نصّك.' },
  { title: 'شرح', text: 'بأربعة أنماط، ويمر على مرحلة تحقق قبل أن يُعرض.' },
  { title: 'اختبار', text: 'أسئلة تكشف بعد كل إجابة الجملة التي تثبتها.' },
  { title: 'مراجعة', text: 'تكرار متباعد يقدّم أضعف مفاهيمك.' },
]

const tiers = [
  {
    title: 'شرح مُدقَّق',
    text: 'الأصل: شرح يُقارن كل ادعاء فيه بنصّك. وتُحذف الجمل غير المدعومة إن بقي ما يكفي، وإلا يُعاد التوليد مع ملاحظات.',
  },
  {
    title: 'إعادة صياغة لنصك',
    text: 'إن تعذّر ما سبق: يُعاد كتابة نصّك نفسه بكلمات أبسط دون أي إضافة، ويُدقَّق أيضاً.',
  },
  {
    title: 'نصّك كما هو',
    text: 'وإن تعذّر هذا كذلك نعرض نصّك الأصلي ونذكر ذلك صراحة، بدل أن نترك الطالب بلا شيء.',
  },
]

const stack = [
  { group: 'الخادم', items: ['Laravel 12', 'PostgreSQL', 'Sanctum', 'طوابير قاعدة البيانات'] },
  {
    group: 'الذكاء الاصطناعي',
    items: ['Ollama محلياً', 'Aya Expanse 8B · استخراج المفاهيم', 'Gemma 3 12B · الشرح والتدقيق'],
  },
  { group: 'الواجهة', items: ['React', 'TypeScript', 'Vite', 'Tailwind v4', 'pdf.js', 'Motion'] },
]

const metrics = [
  {
    title: 'استخراج المفاهيم',
    value: '٨ – ٩',
    text: 'مفاهيم من محاضرة React Hooks (2,216 حرفاً)، وكل اقتباس طابق النص حرفياً.',
  },
  {
    title: 'مدقّق التأريض',
    value: '٤ / ٤',
    text: 'على حالات محجوزة لم تُستعمل في ضبطه، و٦ / ٧ على حالات الضبط.',
  },
  {
    title: 'مفاتيح الإجابة',
    value: '٢ / ٢',
    text: 'على حالات محجوزة، و٢ / ٣ على حالات الضبط.',
  },
]

const limits = [
  'المدقّق مرشّح لا ضمان، وقد يمرّ خطأ دقيق.',
  'الأسئلة في معظمها تذكّر، وبنك كل مفهوم صغير (سؤال أو سؤالان).',
  'النماذج المحلية بطيئة: دقائق للمفهوم الواحد على لابتوب عادي.',
  'جُرّب أساساً على محاضرات برمجية، ولم يُختبر بالعمق نفسه على مواد أخرى.',
  'لا يدعم الـ PDF الممسوح ضوئياً (OCR) بعد.',
  'ترخيص نموذج Aya غير تجاري (CC-BY-NC).',
]

export default function About() {
    useDocumentTitle('عن المشروع')
  return (
    
    <AppShell>
      <section className="rise grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <Chip tone="good">عن المشروع</Chip>

          <h1 className="font-display text-4xl leading-[1.4] sm:text-5xl">
            مدرّس ذكي <span className="text-accent">يُثبت</span> كل ما يقوله
          </h1>

          <p className="max-w-2xl text-lg leading-8 text-muted">
            StudyLoop منصة دراسة تحوّل محاضرتك إلى مفاهيم وشروح وأسئلة ومراجعة متباعدة.
            كل ما تراه فيها معه أثر في نصّك أنت، وما لا نستطيع إثباته نقوله لك صراحة.
          </p>
        </div>

        <div className="glass grid place-items-center gap-4 rounded-3xl p-8 text-center">
          <LoopLogo size={72} />
          <p className="font-display text-2xl leading-snug">كل جملة تراها لها أصل في محاضرتك</p>
          <p className="text-sm text-muted">وإن لم يكن لها أصل فهي موسومة بذلك.</p>
        </div>
      </section>

      <Reveal className="mt-16 max-w-3xl space-y-3">
        <h2 className="font-display text-3xl">لماذا بنينا StudyLoop؟</h2>
        <p className="leading-8 text-muted">
          المساعدات الذكية تشرح بثقة حتى حين تخطئ، والطالب لا يملك وسيلة سريعة ليعرف
          الفرق. فجعلنا القاعدة: لا شيء يظهر لك بلا أثر في محاضرتك. المفهوم له اقتباس
          حرفي، والشرح يُقارن بالنص قبل عرضه، والسؤال يحمل الجملة التي تثبت جوابه.
        </p>
      </Reveal>

      <section className="mt-16">
        <Reveal className="mb-8">
          <h2 className="font-display text-3xl">رحلة المحاضرة</h2>
        </Reveal>

        <ol className="relative grid gap-4 md:grid-cols-5">
          <div className="absolute inset-x-10 top-5 hidden h-px bg-line md:block" />

          {journey.map((step, i) => (
            <li key={step.title}>
              <Reveal delay={i * 80} className="h-full">
                <div className="relative space-y-3">
                  <span className="relative z-10 grid h-10 w-10 place-items-center rounded-full border border-accent/50 bg-bg font-display text-accent">
                    {ar(i + 1)}
                  </span>
                  <h3 className="font-display text-xl">{step.title}</h3>
                  <p className="text-sm leading-7 text-muted">{step.text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16">
        <Reveal className="mb-8 max-w-3xl space-y-2">
          <h2 className="font-display text-3xl">ثلاثة مستويات للشرح</h2>
          <p className="text-muted">
            لا يوجد طريق مسدود، لكن دون التضحية بالصدق: كلما فشل مستوى ننزل إلى ما هو
            أقرب إلى نصّك.
          </p>
        </Reveal>

        <ol className="space-y-3">
          {tiers.map((tier, i) => (
            <li key={tier.title}>
              <Reveal delay={i * 90}>
                <div
                  className="glass flex items-start gap-4 rounded-2xl p-5"
                  style={{ marginInlineStart: `${i * 24}px` }}
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line font-display text-accent">
                    {ar(i + 1)}
                  </span>
                  <div className="space-y-1">
                    <h3 className="font-display text-xl">{tier.title}</h3>
                    <p className="text-sm leading-7 text-muted">{tier.text}</p>
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>

        <p className="mt-3 text-xs text-muted">
          وإن لم يستجب النموذج أصلاً تظهر رسالة فشل مع زر لإعادة المحاولة.
        </p>
      </section>

      <section className="mt-16">
        <Reveal className="mb-8 max-w-3xl space-y-2">
          <h2 className="font-display text-3xl">ماذا قسنا؟</h2>
          <p className="text-muted">
            مجموعات تقييم صغيرة جداً، فهي مؤشر على السلوك لا إثبات إحصائي.
          </p>
        </Reveal>

        <ul className="grid gap-4 md:grid-cols-3">
          {metrics.map((m, i) => (
            <li key={m.title}>
              <Reveal delay={i * 90} className="h-full">
                <div className="glass h-full space-y-2 rounded-2xl p-5">
                  <p className="text-sm text-muted">{m.title}</p>
                  <p className="font-display text-4xl text-accent">{m.value}</p>
                  <p className="text-sm leading-7 text-muted">{m.text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16">
        <Reveal className="mb-8">
          <h2 className="font-display text-3xl">تحت الغطاء</h2>
        </Reveal>

        <div className="grid gap-4 md:grid-cols-3">
          {stack.map((s, i) => (
            <Reveal key={s.group} delay={i * 90} className="h-full">
              <div className="glass h-full space-y-3 rounded-2xl p-5">
                <h3 className="font-display text-xl">{s.group}</h3>
                <div className="flex flex-wrap gap-2">
                  {s.items.map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-line px-3 py-1 text-sm text-muted"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        <p className="mt-3 text-xs text-muted">
          مرحلة التدقيق منفصلة عن مرحلة الشرح بتعليمات صارمة وحرارة صفر، ويمكن إسنادها
          إلى نموذج مختلف بتغيير إعداد واحد في ملف البيئة.
        </p>
      </section>

      <Reveal className="mt-16">
        <div className="rounded-2xl border border-warn/40 bg-warn/10 p-6">
          <h2 className="font-display text-2xl text-warn">حدودنا بصراحة</h2>
          <ul className="mt-3 grid gap-x-8 gap-y-2 text-sm leading-7 text-warn md:grid-cols-2">
            {limits.map((limit) => (
              <li key={limit} className="flex gap-2">
                <span aria-hidden="true">◦</span>
                {limit}
              </li>
            ))}
          </ul>
        </div>
      </Reveal>

      <Reveal className="mt-16">
        <div className="glass flex flex-wrap items-center justify-between gap-5 rounded-3xl p-7">
          <div className="space-y-1">
            <p className="text-sm text-muted">صُمّم وبُني بواسطة</p>
            <p className="font-display text-2xl">Pierre Salameh</p>
            <p className="text-sm text-muted">مطوّر ويب · React و Laravel</p>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href="https://github.com/pierre-salameh/StudyLoop"
              target="_blank"
              rel="noreferrer"
              className={linkButton('ghost')}
            >
              الكود على GitHub
            </a>
            <Link to="/dashboard" className={linkButton('primary')}>
              العودة إلى مقرراتي
            </Link>
          </div>
        </div>
      </Reveal>
    </AppShell>
  )
}