export interface Course {
  id: number
  title: string
  description: string | null
  created_at: string
  lectures_count?: number

  ready_count?: number
  due_count?: number
  mastery?: number | null
  ring?: { value: number | null; due: boolean }[]
}

export interface LectureSummary {
  id: number
  course_id: number
  title: string
  status: string
  created_at: string
  quiz_status?: string | null
  questions_count?: number
  ring?: { value: number | null; due: boolean }[]
}

export interface Lecture extends LectureSummary {
  content: string
}


export interface Explanation {
  id: number
  concept_id: number
  style: string
  explanation: string | null
  example: string | null
  status: string
  attempts: number
  tier?: string
}

export interface Concept {
  id: number
  position: number
  title: string
  summary: string
  source_quote: string
  explanations: Explanation[]
}

export interface LectureDetail extends Lecture {
  concepts: Concept[]
  quiz_status: string | null
  questions_count: number
}

export interface QuizQuestion {
  id: number
  concept_id: number
  type: 'mcq' | 'tf'
  prompt: string
  options: string[] | null
  concept: { id: number; title: string }
}

export interface Attempt {
  id: number
  lecture_id: number
  completed: boolean
  questions: QuizQuestion[]
  answered_ids: number[]
}

export interface AnswerResult {
  is_correct: boolean
  correct_answer: number | boolean
  evidence: string
  completed: boolean
}

export interface AttemptSummary extends Attempt {
  score: { correct: number; total: number }
  answers: {
    question_id: number
    response: number | boolean
    is_correct: boolean
    correct_answer: number | boolean
    evidence: string
  }[]
}

export interface Mastery {
  lecture_id: number
  overall: number | null
  due_count: number
  next_review_at: string | null
  concepts: {
    concept_id: number
    title: string
    answered: number
    mastery: number | null
    due: boolean
    next_review_at: string | null
    last_answered_at: string | null
  }[]
}