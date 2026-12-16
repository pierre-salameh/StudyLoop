import { ApiError } from '../lib/errors'
import raw from './data.json'

// ===== شكل البيانات المصدَّرة (demo:export) =====
interface DemoExplanation {
  id: number
  concept_id: number
  style: string
  explanation: string | null
  example: string | null
  status: string
  attempts: number
}

interface DemoConcept {
  id: number
  position: number
  title: string
  summary: string
  source_quote: string
  explanations: DemoExplanation[]
}

interface DemoLecture {
  id: number
  course_id: number
  title: string
  content: string
  status: string
  quiz_status?: string | null
  created_at: string
  concepts: DemoConcept[]
}

interface DemoCourse {
  id: number
  title: string
  description: string | null
  created_at: string
  lectures: DemoLecture[]
}

interface DemoQuestion {
  id: number
  concept_id: number
  type: 'mcq' | 'tf'
  prompt: string
  options: string[] | null
  answer: number | boolean
  evidence: string
}

interface DemoData {
  courses: DemoCourse[]
  questions: DemoQuestion[]
}

const data = raw as unknown as DemoData

// ===== حالة الزائر (تُحفظ في متصفحه فقط) =====
interface Attempt {
  id: number
  lecture_id: number
  question_ids: number[]
  completed_at: string | null
}

interface Answer {
  id: number
  attempt_id: number
  question_id: number
  response: number | boolean
  is_correct: boolean
  created_at: string
}

interface State {
  nextId: number
  attempts: Attempt[]
  answers: Answer[]
  reported: number[]
  unlocked: Record<number, string[]>
}

const KEY = 'studyloop_demo_state_v1'

const emptyState = (): State => ({ nextId: 1, attempts: [], answers: [], reported: [], unlocked: {} })

function load(): State {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? 'null')

    return parsed ? { ...emptyState(), ...parsed } : emptyState()
  } catch {
    return emptyState()
  }
}

function save(state: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // التخزين ممتلئ أو معطّل: يعمل العرض لكن بلا حفظ
  }
}

export function resetDemo() {
  localStorage.removeItem(KEY)
}

// ===== فهارس ثابتة =====
const STYLE_ORDER = ['simple', 'example', 'analogy', 'steps']
const DECAY = 0.7
const MAX_REVIEW_QUESTIONS = 8
const WEAK_BELOW = 50

const demoUser = { id: 1, name: 'زائر تجريبي', email: 'demo@studyloop.example' }

const BLOCKED =
  'هذه نسخة تجريبية ثابتة: هذا الإجراء يحتاج خادماً ونماذج ذكاء اصطناعي. شغّل المشروع محلياً لتجربته (التعليمات في صفحة المشروع على GitHub).'

const lectures = data.courses.flatMap((c) => c.lectures)
const concepts = lectures.flatMap((l) => l.concepts)
const conceptById = new Map(concepts.map((c) => [c.id, c] as const))
const questionById = new Map(data.questions.map((q) => [q.id, q] as const))

const round1 = (x: number) => Math.round(x * 10) / 10
const average = (xs: number[]) => round1(xs.reduce((a, b) => a + b, 0) / xs.length)

function fail(status: number, message: string): never {
  throw new ApiError(status, message)
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))

    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }

  return copy
}

// ===== نقل MasteryCalculator و ReviewPlanner من الخادم =====
// results مرتبة من الأحدث إلى الأقدم، والوزن يتناقص 0.7 لكل خطوة للخلف
function score(results: boolean[]): number | null {
  if (results.length === 0) return null

  let earned = 0
  let total = 0

  results.forEach((correct, i) => {
    const weight = DECAY ** i

    total += weight

    if (correct) earned += weight
  })

  return round1((100 * earned) / total)
}

const intervalHours = (mastery: number | null) =>
  mastery === null || mastery < 40 ? 0 : mastery < 70 ? 24 : mastery < 85 ? 72 : 168

const activeQuestions = (conceptId: number, state: State) =>
  data.questions.filter((q) => q.concept_id === conceptId && !state.reported.includes(q.id))

const lectureQuestions = (lecture: DemoLecture, state: State) =>
  lecture.concepts.flatMap((c) => activeQuestions(c.id, state))

interface Row {
  concept: DemoConcept
  mastery: number | null
  answered: number
  due: boolean
  next_review_at: string | null
  last_answered_at: string | null
}

function lectureAnswers(lecture: DemoLecture, state: State): Answer[] {
  const attemptIds = new Set(state.attempts.filter((a) => a.lecture_id === lecture.id).map((a) => a.id))

  // الأحدث أولاً (المعرّفات تتزايد مع الزمن)
  return state.answers
    .filter((a) => attemptIds.has(a.attempt_id) && !state.reported.includes(a.question_id))
    .sort((a, b) => b.id - a.id)
}

function analyze(lecture: DemoLecture, state: State): Row[] {
  const answers = lectureAnswers(lecture, state)

  return lecture.concepts.map((concept) => {
    const own = answers.filter((a) => questionById.get(a.question_id)?.concept_id === concept.id)
    const mastery = score(own.map((a) => a.is_correct))
    const last = own[0]?.created_at ?? null
    const next = last ? new Date(new Date(last).getTime() + intervalHours(mastery) * 3_600_000) : null
    const hasQuestions = activeQuestions(concept.id, state).length > 0
    const due = hasQuestions && (next === null || next.getTime() <= Date.now())

    return {
      concept,
      mastery,
      answered: own.length,
      due,
      next_review_at: next ? next.toISOString() : null,
      last_answered_at: last,
    }
  })
}

// أسئلة جلسة المراجعة: من المفاهيم المستحقة، الأضعف أولاً
function plan(lecture: DemoLecture, state: State): number[] {
  const due = analyze(lecture, state)
    .filter((row) => row.due)
    .sort((a, b) => (a.mastery ?? 50) - (b.mastery ?? 50))

  if (due.length === 0) return []

  const lastByQuestion = new Map<number, Answer>()

  for (const answer of [...state.answers].sort((a, b) => b.id - a.id)) {
    if (!lastByQuestion.has(answer.question_id)) lastByQuestion.set(answer.question_id, answer)
  }

  // أخطأ فيه أخيراً أولاً، ثم لم يُسأل عنه، ثم أجابه صحيحاً
  const rank = (questionId: number) => {
    const last = lastByQuestion.get(questionId)

    return last === undefined ? 1 : last.is_correct ? 2 : 0
  }

  const queues = new Map<number, number[]>(
    due.map((row) => [
      row.concept.id,
      activeQuestions(row.concept.id, state)
        .map((q) => ({ id: q.id, rank: rank(q.id) }))
        .sort((a, b) => a.rank - b.rank)
        .map((q) => q.id),
    ]),
  )

  const ids: number[] = []

  for (const row of due) {
    const first = queues.get(row.concept.id)?.[0]

    if (first !== undefined && ids.length < MAX_REVIEW_QUESTIONS) ids.push(first)
  }

  for (const row of due) {
    const second = queues.get(row.concept.id)?.[1]
    const weak = row.mastery !== null && row.mastery < WEAK_BELOW

    if (weak && second !== undefined && ids.length < MAX_REVIEW_QUESTIONS) ids.push(second)
  }

  return ids
}

// ===== بناء الاستجابات =====
function masteryPayload(lecture: DemoLecture, state: State) {
  const rows = analyze(lecture, state)

  const list = rows.map((r) => ({
    concept_id: r.concept.id,
    title: r.concept.title,
    answered: r.answered,
    mastery: r.mastery,
    due: r.due,
    next_review_at: r.next_review_at,
    last_answered_at: r.last_answered_at,
  }))

  const scored = list.map((c) => c.mastery).filter((m): m is number => m !== null)
  const upcoming = list
    .filter((c) => !c.due)
    .map((c) => c.next_review_at)
    .filter((t): t is string => t !== null)
    .sort()

  return {
    lecture_id: lecture.id,
    overall: scored.length ? average(scored) : null,
    due_count: list.filter((c) => c.due).length,
    next_review_at: upcoming[0] ?? null,
    concepts: list,
  }
}

// يُظهر شرحاً واحداً لكل مفهوم، والباقي يُكشف عند طلب «لم أفهم» (مولَّد سلفاً)
function visibleExplanations(concept: DemoConcept, state: State): DemoExplanation[] {
  const unlocked = state.unlocked[concept.id] ?? []

  return concept.explanations
    .filter((e) => e.status === 'ready')
    .sort((a, b) => STYLE_ORDER.indexOf(a.style) - STYLE_ORDER.indexOf(b.style))
    .filter((e, i) => i === 0 || unlocked.includes(e.style))
}

function lectureSummary(lecture: DemoLecture, state: State) {
  const count = lectureQuestions(lecture, state).length

  return {
    id: lecture.id,
    course_id: lecture.course_id,
    title: lecture.title,
    status: lecture.status,
    created_at: lecture.created_at,
    quiz_status: lecture.quiz_status ?? (count > 0 ? 'ready' : null),
    questions_count: count,
    ring:
      lecture.status === 'ready'
        ? analyze(lecture, state).map((r) => ({ value: r.mastery, due: r.due && r.answered > 0 }))
        : [],
  }
}

function lectureDetail(lecture: DemoLecture, state: State) {
  return {
    ...lectureSummary(lecture, state),
    content: lecture.content,
    concepts: lecture.concepts
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((c) => ({ ...c, explanations: visibleExplanations(c, state) })),
  }
}

function courseSummary(course: DemoCourse, state: State) {
  const ring: { value: number | null; due: boolean }[] = []
  const scores: number[] = []
  let due = 0

  for (const lecture of course.lectures) {
    const rows = analyze(lecture, state)
    const values = rows.map((r) => r.mastery).filter((m): m is number => m !== null)
    const dueRows = rows.filter((r) => r.due && r.answered > 0)

    scores.push(...values)
    due += dueRows.length
    ring.push({ value: values.length ? average(values) : null, due: dueRows.length > 0 })
  }

  return {
    id: course.id,
    title: course.title,
    description: course.description,
    created_at: course.created_at,
    lectures_count: course.lectures.length,
    due_count: due,
    mastery: scores.length ? average(scores) : null,
    ring,
  }
}

function attemptPayload(attempt: Attempt, state: State) {
  const questions = attempt.question_ids.flatMap((id) => {
    const q = questionById.get(id)

    if (!q) return []

    return [
      {
        id: q.id,
        concept_id: q.concept_id,
        type: q.type,
        prompt: q.prompt,
        options: q.options,
        concept: { id: q.concept_id, title: conceptById.get(q.concept_id)?.title ?? '' },
      },
    ]
  })

  return {
    id: attempt.id,
    lecture_id: attempt.lecture_id,
    completed: attempt.completed_at !== null,
    questions,
    answered_ids: state.answers.filter((a) => a.attempt_id === attempt.id).map((a) => a.question_id),
  }
}

// null تعني أن صيغة الإجابة لا تناسب نوع السؤال
function grade(question: DemoQuestion, response: unknown): boolean | null {
  if (question.type === 'mcq') {
    if (
      typeof response !== 'number' ||
      !Number.isInteger(response) ||
      response < 0 ||
      response >= (question.options?.length ?? 0)
    ) {
      return null
    }

    return response === question.answer
  }

  return typeof response === 'boolean' ? response === question.answer : null
}

// ===== الموجّه =====
function findCourse(id: number): DemoCourse {
  return data.courses.find((c) => c.id === id) ?? fail(404, 'المقرر غير موجود.')
}

function findLecture(id: number): DemoLecture {
  return lectures.find((l) => l.id === id) ?? fail(404, 'المحاضرة غير موجودة.')
}

function findAttempt(id: number, state: State): Attempt {
  return state.attempts.find((a) => a.id === id) ?? fail(404, 'المحاولة غير موجودة.')
}

function route(method: string, path: string, body: Record<string, unknown>, state: State): unknown {
  let r: RegExpExecArray | null

  if (method === 'GET' && path === '/user') return demoUser

  if (method === 'POST' && (path === '/login' || path === '/register')) {
    return { user: demoUser, token: 'demo' }
  }

  if (method === 'POST' && path === '/logout') return { message: 'تم الخروج.' }

  if (path === '/courses') {
    if (method === 'GET') return data.courses.map((c) => courseSummary(c, state))

    return fail(403, BLOCKED)
  }

  if ((r = /^\/courses\/(\d+)$/.exec(path))) {
    if (method !== 'GET') return fail(403, BLOCKED)

    const course = findCourse(Number(r[1]))

    return {
      id: course.id,
      title: course.title,
      description: course.description,
      created_at: course.created_at,
    }
  }

  if ((r = /^\/courses\/(\d+)\/lectures$/.exec(path))) {
    if (method !== 'GET') return fail(403, BLOCKED)

    return findCourse(Number(r[1]))
      .lectures.slice()
      .reverse()
      .map((l) => lectureSummary(l, state))
  }

  if ((r = /^\/lectures\/(\d+)$/.exec(path))) {
    if (method !== 'GET') return fail(403, BLOCKED)

    return lectureDetail(findLecture(Number(r[1])), state)
  }

  if (/^\/lectures\/\d+\/reprocess$/.test(path)) return fail(403, BLOCKED)

  if (/^\/lectures\/\d+\/quiz$/.test(path)) {
    return fail(403, 'الأسئلة جاهزة مسبقاً في النسخة التجريبية. توليد أسئلة جديدة يحتاج نماذج ذكاء اصطناعي.')
  }

  if ((r = /^\/lectures\/(\d+)\/mastery$/.exec(path))) {
    return masteryPayload(findLecture(Number(r[1])), state)
  }

  if ((r = /^\/lectures\/(\d+)\/attempts$/.exec(path))) {
    const lecture = findLecture(Number(r[1]))
    const mode = body.mode === 'review' ? 'review' : 'full'
    let ids: number[]

    if (mode === 'review') {
      ids = plan(lecture, state)

      if (ids.length === 0) return fail(409, 'لا شيء يحتاج مراجعة الآن. أحسنت!')
    } else {
      ids = shuffle(lectureQuestions(lecture, state).map((q) => q.id))

      if (ids.length === 0) return fail(409, 'لا توجد أسئلة جاهزة لهذه المحاضرة بعد.')
    }

    const attempt: Attempt = { id: state.nextId++, lecture_id: lecture.id, question_ids: ids, completed_at: null }

    state.attempts.push(attempt)

    return attemptPayload(attempt, state)
  }

  if ((r = /^\/attempts\/(\d+)$/.exec(path))) {
    const attempt = findAttempt(Number(r[1]), state)

    const answers = state.answers
      .filter((a) => a.attempt_id === attempt.id)
      .sort((a, b) => a.id - b.id)
      .map((a) => {
        const q = questionById.get(a.question_id)

        return {
          question_id: a.question_id,
          response: a.response,
          is_correct: a.is_correct,
          correct_answer: q?.answer ?? false,
          evidence: q?.evidence ?? '',
        }
      })

    return {
      ...attemptPayload(attempt, state),
      score: { correct: answers.filter((a) => a.is_correct).length, total: attempt.question_ids.length },
      answers,
    }
  }

  if ((r = /^\/attempts\/(\d+)\/answers$/.exec(path))) {
    const attempt = findAttempt(Number(r[1]), state)

    if (attempt.completed_at !== null) return fail(409, 'انتهى هذا الاختبار.')

    const questionId = Number(body.question_id)

    if (!attempt.question_ids.includes(questionId)) return fail(422, 'هذا السؤال ليس ضمن الاختبار.')

    if (state.answers.some((a) => a.attempt_id === attempt.id && a.question_id === questionId)) {
      return fail(409, 'أجبت عن هذا السؤال سابقاً.')
    }

    const question = questionById.get(questionId) ?? fail(404, 'السؤال غير موجود.')
    const isCorrect = grade(question, body.response)

    if (isCorrect === null) return fail(422, 'صيغة الإجابة غير صالحة لهذا السؤال.')

    state.answers.push({
      id: state.nextId++,
      attempt_id: attempt.id,
      question_id: question.id,
      response: body.response as number | boolean,
      is_correct: isCorrect,
      created_at: new Date().toISOString(),
    })

    if (state.answers.filter((a) => a.attempt_id === attempt.id).length >= attempt.question_ids.length) {
      attempt.completed_at = new Date().toISOString()
    }

    return {
      is_correct: isCorrect,
      correct_answer: question.answer,
      evidence: question.evidence,
      completed: attempt.completed_at !== null,
    }
  }

  if ((r = /^\/questions\/(\d+)\/report$/.exec(path))) {
    const id = Number(r[1])

    if (!questionById.has(id)) return fail(404, 'السؤال غير موجود.')

    if (!state.reported.includes(id)) state.reported.push(id)

    return { message: 'شكراً، استُبعد هذا السؤال من الاختبارات وحساب نسبة الفهم.' }
  }

  if ((r = /^\/concepts\/(\d+)\/explanations$/.exec(path))) {
    const concept = conceptById.get(Number(r[1])) ?? fail(404, 'المفهوم غير موجود.')
    const style = String(body.style)
    const available = concept.explanations.find((e) => e.style === style && e.status === 'ready')

    if (!available) {
      return fail(
        403,
        'هذا النمط من الشرح غير مولَّد في النسخة التجريبية، فالتوليد يحتاج نماذج ذكاء اصطناعي. جرّب مفهوماً آخر أو شغّل المشروع محلياً.',
      )
    }

    const unlocked = (state.unlocked[concept.id] ??= [])

    if (!unlocked.includes(style)) unlocked.push(style)

    return available
  }

  return fail(404, 'المطلوب غير موجود.')
}

export async function demoApi<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase()
  const body = options.body ? (JSON.parse(String(options.body)) as Record<string, unknown>) : {}
  const state = load()

  // تأخير قصير يشبه شبكة حقيقية فلا تبدو الاستجابات فورية على نحو مريب
  await new Promise((resolve) => setTimeout(resolve, 80))

  const result = route(method, path.split('?')[0], body, state)

  save(state)

  return result as T
}