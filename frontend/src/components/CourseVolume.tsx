import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { Course } from '../lib/types'
import LoopRing from './LoopRing'

const ar = (n: number) => n.toLocaleString('ar')

// ست درجات متناسقة مع هوية الموقع، يختار منها اسمُ المقرر لونَ جلده ثابتاً
const HUES = [172, 212, 262, 334, 28, 148]

const hueOf = (text: string) => {
  let h = 0

  for (const ch of text) h = (h * 31 + (ch.codePointAt(0) ?? 0)) % 997

  return HUES[h % HUES.length]
}

interface Props {
  course: Course
  index: number
  onDelete: (id: number) => void
}

export default function CourseVolume({ course, index, onDelete }: Props) {
  const lectures = course.lectures_count ?? 0
  const due = course.due_count ?? 0
  const mastery = course.mastery ?? null

  return (
    <li className="shelf-cell group rise" style={{ '--i': index } as CSSProperties}>
      <div className="relative mx-auto w-full max-w-[190px]">
        <Link
          to={`/courses/${course.id}`}
          className="volume-link"
          aria-label={`فتح المقرر ${course.title}`}
        >
          <div className="volume" style={{ '--h': hueOf(course.title) } as CSSProperties}>
            {due > 0 && (
              <span className="volume-ribbon" title={`${due} من المفاهيم تنتظر المراجعة`}>
                {ar(due)}
              </span>
            )}

            <div className="flex items-center justify-between text-[11px] tracking-wide text-[#e8c97a]/85">
              <span>مقرر</span>
              <span>{ar(lectures)} محاضرة</span>
            </div>

            <h2 dir="auto" className="line-clamp-4 font-display text-xl leading-snug">
              {course.title}
            </h2>

            <div className="flex items-end justify-between gap-2">
              <LoopRing
                segments={course.ring ?? []}
                size={64}
                stroke={9}
                label="حلقة فهم المقرر"
              >
                <span className="font-display text-sm" style={{ color: '#f4efe2' }}>
                  {mastery === null ? '—' : `${Math.round(mastery)}%`}
                </span>
              </LoopRing>

              <span className="text-[11px] leading-5 text-[#f4efe2]/70">
                {due > 0 ? 'تنتظر مراجعتك' : mastery === null ? 'لم تُختبر بعد' : 'مستوى فهمك'}
              </span>
            </div>
          </div>
        </Link>

        <button
          onClick={() => onDelete(course.id)}
          aria-label={`حذف المقرر ${course.title}`}
          className="absolute left-2 top-2 z-10 grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-black/45 text-white/80 backdrop-blur transition hover:border-bad hover:text-bad md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M6 6l1 14h10l1-14" />
          </svg>
        </button>
      </div>
    </li>
  )
}