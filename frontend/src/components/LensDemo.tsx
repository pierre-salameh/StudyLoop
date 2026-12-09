import { useState } from 'react'
import LectureReader from './LectureReader'
import { Chip } from './ui'

// بيانات توضيحية فقط. الاقتباسات مبنية من الجمل نفسها فتطابق النص حرفياً
const S = {
  hooks:
    'الـ Hooks هي دوال خاصة أُضيفت إلى React في الإصدار 16.8، وتسمح لنا باستخدام الحالة (state) داخل المكونات الدالّية دون الحاجة إلى كتابة Class Components.',
  state1: 'تُستخدم الدالة useState لإضافة حالة محلية إلى المكوّن.',
  state2: 'تُرجع مصفوفة من عنصرين: القيمة الحالية، ودالة لتحديثها.',
  state3: 'عند استدعاء دالة التحديث يعيد React رسم المكوّن بالقيمة الجديدة.',
  effect1: 'تُستخدم الدالة useEffect لتنفيذ الآثار الجانبية، مثل جلب البيانات من الخادم.',
  effect2: 'إذا مررنا مصفوفة فارغة فإن التأثير يُنفَّذ مرة واحدة فقط بعد أول رسم للمكوّن.',
}

const content = [
  S.hooks,
  `${S.state1} ${S.state2} ${S.state3}`,
  `${S.effect1} ${S.effect2}`,
].join('\n')

const concepts = [
  {
    id: 1,
    title: 'ما هي الـ Hooks؟',
    summary: 'دوال تتيح استخدام الحالة داخل المكونات الدالّية.',
    source_quote: S.hooks,
  },
  {
    id: 2,
    title: 'useState',
    summary: 'تضيف حالة محلية وتُرجع قيمتها الحالية ودالة تحديثها.',
    source_quote: `${S.state1} ${S.state2}`,
  },
  {
    id: 3,
    title: 'useEffect',
    summary: 'تنفّذ الآثار الجانبية، وبمصفوفة فارغة تعمل مرة واحدة.',
    source_quote: `${S.effect1} ${S.effect2}`,
  },
]

export default function LensDemo() {
  const [hoverId, setHoverId] = useState<number | null>(null)
  const [pinnedId, setPinnedId] = useState<number | null>(null)
  const activeId = hoverId ?? pinnedId

  return (
    <div className="space-y-4">
      <Chip tone="warn">مثال توضيحي بمحاضرة نموذجية</Chip>

      <div className="grid gap-5 lg:grid-cols-2">
        <ul className="space-y-3">
          {concepts.map((c) => (
            <li key={c.id}>
              <button
                onMouseEnter={() => setHoverId(c.id)}
                onMouseLeave={() => setHoverId(null)}
                onFocus={() => setHoverId(c.id)}
                onBlur={() => setHoverId(null)}
                onClick={() => setPinnedId(c.id)}
                className={`glass w-full rounded-2xl p-4 text-start transition ${
                  activeId === c.id ? 'lens-active' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line font-display text-xs text-accent">
                    {c.id}
                  </span>
                  <div className="min-w-0 space-y-2">
                    <h3 dir="auto" className="font-display text-lg leading-snug">
                      {c.title}
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      <Chip tone="good">✓ اقتباس حرفي</Chip>
                      <Chip>ملخص بالذكاء الاصطناعي</Chip>
                    </div>
                    <p dir="auto" className="text-sm text-ink/90">
                      {c.summary}
                    </p>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>

        <div className="glass flex h-80 flex-col rounded-2xl p-4">
          <LectureReader
            content={content}
            concepts={concepts}
            activeId={activeId}
            pinnedId={pinnedId}
            onHover={setHoverId}
            onSelect={setPinnedId}
            onClear={() => setPinnedId(null)}
          />
        </div>
      </div>
    </div>
  )
}