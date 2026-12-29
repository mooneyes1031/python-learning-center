import type { QuizAttempt, QuizQuestion, QuizSet } from '@/types/content'

export type QuizAnswers = Record<string, string[]>

export const REVIEW_SESSION_LIMIT = 20

export function normalizeSelection(selected: readonly string[]): string[] {
  return [...new Set(selected)].sort()
}

export function isQuestionCorrect(question: QuizQuestion, selected: readonly string[]): boolean {
  const expected = normalizeSelection(question.correct)
  const actual = normalizeSelection(selected)
  return expected.length === actual.length && expected.every((value, index) => value === actual[index])
}

export function scoreQuiz(questions: readonly QuizQuestion[], answers: QuizAnswers) {
  const details = questions.map((question) => {
    const selected = answers[question.id] ?? []
    return {
      questionId: question.id,
      selected: normalizeSelection(selected),
      correct: isQuestionCorrect(question, selected),
    }
  })
  const correct = details.filter((detail) => detail.correct).length
  const total = questions.length
  const percent = total === 0 ? 0 : Math.round((correct / total) * 100)
  return {
    correct,
    total,
    percent,
    passed: percent >= 80,
    details,
  }
}

export function toQuizAttempt(set: QuizSet, result: ReturnType<typeof scoreQuiz>, at = new Date()): QuizAttempt {
  return {
    setId: set.id,
    score: result.correct,
    total: result.total,
    at: at.toISOString(),
  }
}

function hashSeed(input: string): number {
  let hash = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function mulberry32(seed: number): () => number {
  let value = seed
  return () => {
    value += 0x6d2b79f5
    let next = value
    next = Math.imul(next ^ (next >>> 15), next | 1)
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61)
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffleWithSeed<T>(items: readonly T[], seed: string): T[] {
  const result = [...items]
  const random = mulberry32(hashSeed(seed))
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    const current = result[index]
    const swap = result[swapIndex]
    if (current === undefined || swap === undefined) continue
    result[index] = swap
    result[swapIndex] = current
  }
  return result
}

function shuffleQuestionOptions(question: QuizQuestion, seed: string): QuizQuestion {
  const shuffled = shuffleWithSeed(question.options, seed)
  const idMap = new Map<string, string>()
  const options = shuffled.map((option, index) => {
    const id = String.fromCharCode(97 + index)
    idMap.set(option.id, id)
    return { ...option, id }
  })
  return {
    ...question,
    options,
    correct: question.correct.map((id) => idMap.get(id) ?? id),
  }
}

export function buildQuizQuestions(
  set: QuizSet,
  questions: readonly QuizQuestion[],
  seed: string,
): QuizQuestion[] {
  const moduleIds = [...new Set(set.moduleIds)]
  const pools = moduleIds.map((moduleId) =>
    shuffleWithSeed(
      questions.filter((question) => question.moduleId === moduleId),
      `${seed}:${moduleId}`,
    ),
  )

  // 多模块题组按模块轮转抽题，避免随机结果全部落在某一个模块。
  const selected: QuizQuestion[] = []
  let round = 0
  while (selected.length < set.count) {
    let added = false
    for (const pool of pools) {
      const question = pool[round]
      if (!question) continue
      selected.push(question)
      added = true
      if (selected.length >= set.count) break
    }
    if (!added) break
    round += 1
  }

  return shuffleWithSeed(selected, `${seed}:order`).map((question) =>
    shuffleQuestionOptions(question, `${seed}:${question.id}`),
  )
}

export function buildReviewQuestions(
  questionIds: readonly string[],
  questions: readonly QuizQuestion[],
  seed: string,
): QuizQuestion[] {
  const byId = new Map(questions.map((question) => [question.id, question]))
  return questionIds
    .map((id) => byId.get(id))
    .filter((question): question is QuizQuestion => Boolean(question))
    .slice(0, REVIEW_SESSION_LIMIT)
    .map((question) => shuffleQuestionOptions(question, `${seed}:${question.id}`))
}

export function quizSeed(setId: string, nonce = Date.now()): string {
  return `${setId}:${nonce}`
}
