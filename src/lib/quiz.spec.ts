import { describe, expect, it } from 'vitest'
import {
  REVIEW_SESSION_LIMIT,
  buildQuizQuestions,
  buildReviewQuestions,
  isQuestionCorrect,
  normalizeSelection,
  quizSeed,
  scoreQuiz,
  shuffleWithSeed,
  toQuizAttempt,
} from './quiz'
import type { QuizQuestion, QuizSet } from '@/types/content'

const questions: QuizQuestion[] = [
  {
    id: 'q1',
    moduleId: 'basics',
    type: 'multiple',
    difficulty: '入门',
    prompt: 'one',
    options: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
      { id: 'c', text: 'C' },
    ],
    correct: ['a', 'c'],
    explanation: '',
  },
  {
    id: 'q2',
    moduleId: 'oop',
    type: 'single',
    difficulty: '进阶',
    prompt: 'two',
    options: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correct: ['b'],
    explanation: '',
  },
]

const set: QuizSet = {
  id: 'mixed',
  title: '综合挑战',
  description: '',
  moduleIds: ['basics', 'oop'],
  count: 2,
  level: '进阶',
  accent: '#000',
}

describe('normalizeSelection', () => {
  it('deduplicates and sorts without mutating input', () => {
    const input = ['c', 'a', 'c']
    expect(normalizeSelection(input)).toEqual(['a', 'c'])
    expect(input).toEqual(['c', 'a', 'c'])
  })
})

describe('isQuestionCorrect', () => {
  it('requires an exact match regardless of selection order', () => {
    expect(isQuestionCorrect(questions[0]!, ['c', 'a'])).toBe(true)
    expect(isQuestionCorrect(questions[0]!, ['a'])).toBe(false)
    expect(isQuestionCorrect(questions[0]!, ['a', 'b', 'c'])).toBe(false)
    expect(isQuestionCorrect(questions[1]!, [])).toBe(false)
  })
})

describe('scoreQuiz', () => {
  it('scores exact answers and applies the 80 percent threshold', () => {
    const result = scoreQuiz(questions, { q1: ['a', 'c'], q2: ['b'] })
    expect(result.correct).toBe(2)
    expect(result.total).toBe(2)
    expect(result.percent).toBe(100)
    expect(result.passed).toBe(true)
    expect(result.details[0]?.selected).toEqual(['a', 'c'])
  })

  it('fails below the threshold and handles empty sets', () => {
    const result = scoreQuiz(questions, { q1: ['a', 'c'] })
    expect(result.percent).toBe(50)
    expect(result.passed).toBe(false)
    expect(scoreQuiz([], {}).percent).toBe(0)
  })
})

describe('shuffleWithSeed', () => {
  it('is deterministic and does not mutate input', () => {
    const input = [1, 2, 3, 4, 5]
    const first = shuffleWithSeed(input, 'seed')
    const second = shuffleWithSeed(input, 'seed')
    expect(first).toEqual(second)
    expect(input).toEqual([1, 2, 3, 4, 5])
    expect([...first].sort()).toEqual(input)
  })

  it('changes order for a different seed', () => {
    const input = Array.from({ length: 20 }, (_, index) => index)
    expect(shuffleWithSeed(input, 'one')).not.toEqual(shuffleWithSeed(input, 'two'))
  })
})

describe('buildQuizQuestions', () => {
  it('filters by module and respects the count', () => {
    const onlyBasics: QuizSet = { ...set, moduleIds: ['basics'], count: 1 }
    expect(buildQuizQuestions(onlyBasics, questions, 'seed').map((q) => q.id)).toEqual(['q1'])
    expect(buildQuizQuestions(set, questions, 'seed')).toHaveLength(2)
  })

  it('does not fail when the pool is smaller than count', () => {
    expect(buildQuizQuestions({ ...set, count: 99 }, questions, 'seed')).toHaveLength(2)
  })

  it('balances multi-module sets across module pools', () => {
    const pool: QuizQuestion[] = [
      ...questions,
      { ...questions[0]!, id: 'q3' },
      { ...questions[0]!, id: 'q4' },
      { ...questions[1]!, id: 'q5' },
    ]
    const balanced = buildQuizQuestions({ ...set, count: 4 }, pool, 'seed')
    expect(balanced).toHaveLength(4)
    expect(balanced.filter((question) => question.moduleId === 'basics')).toHaveLength(2)
    expect(balanced.filter((question) => question.moduleId === 'oop')).toHaveLength(2)
    expect(new Set(balanced.map((question) => question.id)).size).toBe(4)
  })

  it('shuffles option ids while preserving text and correct answers', () => {
    const optionTexts = (question: QuizQuestion) =>
      [...question.options.map((option) => option.text)].sort()

    for (const seed of ['one', 'two', 'three']) {
      const [shuffled] = buildQuizQuestions({ ...set, moduleIds: ['basics'], count: 1 }, questions, seed)
      expect(shuffled).toBeDefined()
      if (!shuffled) continue

      expect(optionTexts(shuffled)).toEqual(['A', 'B', 'C'])
      expect(shuffled.options.map((option) => option.id)).toEqual(['a', 'b', 'c'])
      expect(new Set(shuffled.options.map((option) => option.text)).size).toBe(3)

      const correctTexts = shuffled.correct
        .map((id) => shuffled.options.find((option) => option.id === id)?.text)
        .sort()
      expect(correctTexts).toEqual(['A', 'C'])
      expect(isQuestionCorrect(shuffled, shuffled.correct)).toBe(true)
      expect(isQuestionCorrect(shuffled, ['a'])).toBe(false)
    }
  })
})

describe('buildReviewQuestions', () => {
  it('keeps requested order, drops unknown ids, and caps the session size', () => {
    const many = Array.from({ length: REVIEW_SESSION_LIMIT + 5 }, (_, index) => ({
      ...questions[0]!,
      id: `q-${index}`,
    }))
    expect(buildReviewQuestions(['q-2', 'missing', 'q-0'], [...questions, ...many], 'seed').map((q) => q.id)).toEqual([
      'q-2',
      'q-0',
    ])
    expect(buildReviewQuestions(many.map((question) => question.id), many, 'seed')).toHaveLength(
      REVIEW_SESSION_LIMIT,
    )
  })

  it('shuffles options while preserving which answers are correct', () => {
    const [review] = buildReviewQuestions(['q1'], questions, 'seed')
    expect(review).toBeDefined()
    if (!review) return
    expect([...review.options.map((option) => option.text)].sort()).toEqual(['A', 'B', 'C'])
    expect(isQuestionCorrect(review, review.correct)).toBe(true)
    expect(isQuestionCorrect(review, ['a'])).toBe(false)
  })
})

describe('attempts and seeds', () => {
  it('creates a stable seed prefix', () => {
    expect(quizSeed('basics', 42)).toBe('basics:42')
  })

  it('converts a result into a stored attempt', () => {
    const result = scoreQuiz(questions, { q1: ['a', 'c'], q2: ['b'] })
    const attempt = toQuizAttempt(set, result, new Date('2026-01-01T00:00:00.000Z'))
    expect(attempt).toEqual({
      setId: 'mixed',
      score: 2,
      total: 2,
      at: '2026-01-01T00:00:00.000Z',
    })
  })
})
