import { describe, expect, it } from 'vitest'
import {
  addQuizAttempt,
  checklistProgress,
  completeLesson,
  completePyLab,
  courseProgress,
  createEmptyProgress,
  dailySummary,
  DEFAULT_DAILY_GOAL_MINUTES,
  dueReviews,
  exerciseProgress,
  masteryLevel,
  mergeProgress,
  moduleMastery,
  moduleProgress,
  nextIncompleteLesson,
  NOTE_MAX_LENGTH,
  parseProgress,
  parseProgressExport,
  practiceProgress,
  projectProgress,
  pyLabSummary,
  quizReviewRecords,
  quizSummary,
  recordActivity,
  recordQuizAnswer,
  resolveQuizReview,
  reviewIntervalDays,
  scheduledReviews,
  serializeProgress,
  setDailyGoal,
  setLessonNote,
  streakSummary,
  toggleChecklistItem,
  toggleExerciseMastery,
  toggleFavoriteLesson,
  toggleLesson,
  toggleProjectStep,
  toggleTopicAction,
  topicProgress,
  topicsSummary,
  weeklyActivity,
} from './progress'
import { buildLearningReport } from './learningReport'
import type { Lesson, Topic } from '@/types/content'
import { allLessons, courseModules } from '@/data/courses'
import { projects } from '@/data/projects'
import { engineeringTopics } from '@/data/topics'
import { quizQuestions } from '@/data/quizzes'
import { pyLabTasks } from '@/data/pyLabs'

function lesson(slug: string, minutes: number): Lesson {
  return {
    slug,
    moduleId: 'basics',
    order: 1,
    title: slug,
    summary: '',
    minutes,
    level: '入门',
    tags: [],
    objectives: [],
    context: { scene: '', why: '', where: '', role: '' },
    plain: { oneLiner: '', analogy: '', misconception: '' },
    blocks: [],
    exercise: { question: '', hint: '', answer: '' },
    deepDive: {
      extraMinutes: 0,
      scenario: '',
      troubleshooting: [],
      checklist: [],
      exercises: [],
      references: [],
    },
  }
}

function lessonWithPractice(
  slug: string,
  checklistCount: number,
  extraExercises: number,
): Lesson {
  const base = lesson(slug, 10)
  return {
    ...base,
    deepDive: {
      extraMinutes: 10,
      scenario: '',
      troubleshooting: [],
      checklist: Array.from({ length: checklistCount }, (_, index) => ({
        text: `check ${index}`,
      })),
      exercises: Array.from({ length: extraExercises }, () => ({
        question: '',
        hint: '',
        answer: '',
      })),
      references: [],
    },
  }
}

describe('parseProgress', () => {
  it('returns an empty state for missing or invalid input', () => {
    expect(parseProgress(null)).toEqual(createEmptyProgress())
    expect(parseProgress('not json')).toEqual(createEmptyProgress())
    expect(parseProgress('[]')).toEqual(createEmptyProgress())
  })

  it('deduplicates lessons and filters invalid attempts and steps', () => {
    const raw = JSON.stringify({
      completedLessons: ['a', 'a', 'b'],
      projectSteps: {
        'ledger-api': [0, 0, 1, -1, 2.5, '3'],
        broken: 'nope',
        strings: ['0', '1'],
      },
      checklist: {
        'python-values-types': [0, 0, 2, -1, 1.5, '3'],
        broken: 'nope',
      },
      exercises: {
        'python-values-types': [1, 1, 2, -1, 1.5, '3'],
        broken: 'nope',
      },
      topics: {
        'python-data-integrity': [0, 0, 2, -1, 1.5, '3'],
        broken: 'nope',
      },
      quizAttempts: [
        { setId: 'basics', score: 7, total: 8, at: '2026-01-01T00:00:00.000Z' },
        { setId: 'bad', score: 9, total: 8, at: '2026-01-01T00:00:00.000Z' },
        { setId: 'bad', score: 2, total: 0, at: '2026-01-01T00:00:00.000Z' },
      ],
    })
    const state = parseProgress(raw)
    expect(state.completedLessons).toEqual(['a', 'b'])
    expect(state.projectSteps['ledger-api']).toEqual([0, 1])
    expect(state.projectSteps.broken).toBeUndefined()
    expect(state.projectSteps.strings).toEqual([])
    expect(state.checklist['python-values-types']).toEqual([0, 2])
    expect(state.checklist.broken).toBeUndefined()
    expect(state.exercises['python-values-types']).toEqual([1, 2])
    expect(state.exercises.broken).toBeUndefined()
    expect(state.topics['python-data-integrity']).toEqual([0, 2])
    expect(state.topics.broken).toBeUndefined()
    expect(state.quizAttempts).toHaveLength(1)
  })

  it('keeps only the latest 50 attempts', () => {
    const attempts = Array.from({ length: 60 }, (_, index) => ({
      setId: 'basics',
      score: 1,
      total: 2,
      at: new Date(2026, 0, index + 1).toISOString(),
    }))
    const state = parseProgress(JSON.stringify({ quizAttempts: attempts }))
    expect(state.quizAttempts).toHaveLength(50)
    expect(state.quizAttempts[0]?.at).toBe(attempts[10]?.at)
  })

  it('restores favorites and notes while dropping malformed entries', () => {
    const state = parseProgress(
      JSON.stringify({
        favorites: ['a', 'a', '', 'b', 42],
        notes: {
          a: '  第一段\n第二段  ',
          empty: '   ',
          broken: 42,
          long: 'x'.repeat(NOTE_MAX_LENGTH + 20),
        },
      }),
    )
    expect(state.favorites).toEqual(['a', 'b'])
    expect(state.notes.a).toBe('第一段\n第二段')
    expect(state.notes.empty).toBeUndefined()
    expect(state.notes.broken).toBeUndefined()
    expect(state.notes.long).toHaveLength(NOTE_MAX_LENGTH)
  })
})

describe('Python lab progress', () => {
  it('parses valid lab ids, deduplicates and drops malformed entries', () => {
    const state = parseProgress(
      JSON.stringify({ pyLabs: ['inspect-value', 'inspect-value', '', 42, 'apply-transfer'] }),
    )
    expect(state.pyLabs).toEqual(['inspect-value', 'apply-transfer'])
  })

  it('marks labs complete once and summarizes against known tasks', () => {
    let state = createEmptyProgress()
    state = completePyLab(state, 'inspect-value')
    const once = state
    state = completePyLab(state, 'inspect-value')
    expect(state).toBe(once)
    state = completePyLab(state, 'not-a-task')
    expect(state.pyLabs).toEqual(['inspect-value', 'not-a-task'])

    const summary = pyLabSummary(state, pyLabTasks)
    expect(summary.completed).toBe(1)
    expect(summary.total).toBe(pyLabTasks.length)
    expect(summary.percent).toBe(Math.round((1 / pyLabTasks.length) * 100))
  })

  it('merges lab ids across progress files without duplicates', () => {
    const merged = mergeProgress(
      { ...createEmptyProgress(), pyLabs: ['inspect-value', 'paginate-items'] },
      { ...createEmptyProgress(), pyLabs: ['paginate-items', 'apply-transfer'] },
    )
    expect(merged.pyLabs).toEqual(['inspect-value', 'paginate-items', 'apply-transfer'])
  })
})

describe('quiz review notebook', () => {
  it('restores valid review records and drops malformed entries', () => {
    const state = parseProgress(
      JSON.stringify({
        quizReview: {
          q1: {
            questionId: 'q1',
            setId: 'basics',
            wrongAt: '2026-01-01T00:00:00.000Z',
            attempts: 2,
          },
          badDate: {
            questionId: 'q2',
            setId: 'basics',
            wrongAt: 'not-a-date',
            attempts: 1,
          },
          zeroAttempts: {
            questionId: 'q3',
            setId: 'basics',
            wrongAt: '2026-01-01T00:00:00.000Z',
            attempts: 0,
          },
          missingSet: {
            questionId: 'q4',
            setId: '',
            wrongAt: '2026-01-01T00:00:00.000Z',
            attempts: 1,
          },
          broken: 'nope',
        },
      }),
    )
    expect(Object.keys(state.quizReview)).toEqual(['q1'])
    expect(state.quizReview.q1).toEqual({
      questionId: 'q1',
      setId: 'basics',
      wrongAt: '2026-01-01T00:00:00.000Z',
      attempts: 2,
    })
  })

  it('records wrong answers, increments attempts, and removes after a correct answer', () => {
    let state = createEmptyProgress()
    state = recordQuizAnswer(state, {
      questionId: 'r1',
      setId: 'basics',
      correct: false,
      at: '2026-01-01T00:00:00.000Z',
    })
    state = recordQuizAnswer(state, {
      questionId: 'r1',
      setId: 'basics',
      correct: false,
      at: '2026-01-02T00:00:00.000Z',
    })
    expect(state.quizReview.r1).toEqual({
      questionId: 'r1',
      setId: 'basics',
      wrongAt: '2026-01-02T00:00:00.000Z',
      attempts: 2,
    })

    state = recordQuizAnswer(state, {
      questionId: 'r2',
      setId: 'mixed',
      correct: false,
      at: '2026-01-03T00:00:00.000Z',
    })
    expect(quizReviewRecords(state).map((record) => record.questionId)).toEqual(['r2', 'r1'])

    state = recordQuizAnswer(state, {
      questionId: 'r1',
      setId: 'basics',
      correct: true,
    })
    expect(state.quizReview.r1).toBeUndefined()
    expect(recordQuizAnswer(state, { questionId: 'unknown', setId: 'basics', correct: true })).toBe(
      state,
    )

    state = resolveQuizReview(state, 'r2')
    expect(state.quizReview).toEqual({})
    expect(resolveQuizReview(state, 'r2')).toBe(state)
  })
})

describe('progress export and import', () => {
  it('round-trips progress through the export envelope', () => {
    let state = createEmptyProgress()
    state = completeLesson(state, 'python-values-types')
    state = addQuizAttempt(state, {
      setId: 'basics',
      score: 6,
      total: 8,
      at: '2026-01-01T00:00:00.000Z',
    })
    state = recordQuizAnswer(state, {
      questionId: 'py-basics-01',
      setId: 'basics',
      correct: false,
      at: '2026-01-01T00:01:00.000Z',
    })
    const exported = serializeProgress(state, new Date('2026-03-04T05:06:07.000Z'))
    const envelope = JSON.parse(exported) as Record<string, unknown>
    expect(envelope.app).toBe('python-learning-center')
    expect(envelope.version).toBe(1)
    expect(envelope.exportedAt).toBe('2026-03-04T05:06:07.000Z')
    expect(parseProgressExport(exported)).toEqual(state)
    expect(parseProgressExport(JSON.stringify(state))).toEqual(state)
  })

  it('rejects invalid exports with readable errors', () => {
    expect(() => parseProgressExport('not json')).toThrow('文件不是有效的 JSON')
    expect(() => parseProgressExport('[]')).toThrow('进度文件格式不正确')
    expect(() =>
      parseProgressExport(JSON.stringify({ app: 'node-learning-center', progress: {} })),
    ).toThrow('这不是 Python 学习中心导出的进度文件')
    expect(() =>
      parseProgressExport(JSON.stringify({ app: 'python-learning-center', progress: null })),
    ).toThrow('文件里没有可导入的进度')
    expect(() => parseProgressExport(JSON.stringify({ version: 2 }))).toThrow(
      '进度文件版本不兼容',
    )
  })
})

describe('favorites and notes', () => {
  it('toggles favorites and trims or removes notes', () => {
    let state = createEmptyProgress()
    state = toggleFavoriteLesson(state, 'python-values-types')
    expect(state.favorites).toEqual(['python-values-types'])
    state = toggleFavoriteLesson(state, 'python-values-types')
    expect(state.favorites).toEqual([])

    state = setLessonNote(state, 'python-values-types', '  记住可变对象共享引用  ')
    expect(state.notes['python-values-types']).toBe('记住可变对象共享引用')
    state = setLessonNote(state, 'python-values-types', '   ')
    expect(state.notes['python-values-types']).toBeUndefined()
  })

  it('round-trips favorites and notes through export and import', () => {
    let state = createEmptyProgress()
    state = toggleFavoriteLesson(state, 'python-iterators-generators')
    state = setLessonNote(state, 'python-iterators-generators', '生成器函数调用时返回生成器对象，不执行函数体')
    const imported = parseProgressExport(serializeProgress(state))
    expect(imported.favorites).toEqual(['python-iterators-generators'])
    expect(imported.notes['python-iterators-generators']).toBe(
      '生成器函数调用时返回生成器对象，不执行函数体',
    )
  })
})

describe('merging progress', () => {
  function baseState() {
    let state = createEmptyProgress()
    state = completeLesson(state, 'a')
    state = toggleChecklistItem(state, 'lesson-a', 1)
    state = toggleFavoriteLesson(state, 'a')
    state = setLessonNote(state, 'a', 'base note')
    state = addQuizAttempt(state, {
      setId: 'data',
      score: 8,
      total: 10,
      at: '2026-01-01T00:00:00.000Z',
    })
    state = recordQuizAnswer(state, {
      questionId: 'r1',
      setId: 'data',
      correct: false,
      at: '2026-01-01T00:00:00.000Z',
    })
    return state
  }

  function incomingState() {
    let state = createEmptyProgress()
    state = completeLesson(state, 'b')
    state = toggleChecklistItem(state, 'lesson-a', 2)
    state = toggleFavoriteLesson(state, 'b')
    state = setLessonNote(state, 'b', 'incoming note')
    state = addQuizAttempt(state, {
      setId: 'data',
      score: 8,
      total: 10,
      at: '2026-01-01T00:00:00.000Z',
    })
    state = addQuizAttempt(state, {
      setId: 'mixed',
      score: 9,
      total: 10,
      at: '2026-01-02T00:00:00.000Z',
    })
    state = recordQuizAnswer(state, {
      questionId: 'r1',
      setId: 'data',
      correct: false,
      at: '2026-01-02T00:00:00.000Z',
    })
    state = recordQuizAnswer(state, {
      questionId: 'r1',
      setId: 'data',
      correct: false,
      at: '2026-01-03T00:00:00.000Z',
    })
    state = recordQuizAnswer(state, {
      questionId: 'r2',
      setId: 'mixed',
      correct: false,
      at: '2026-01-02T00:00:00.000Z',
    })
    return state
  }

  it('keeps unique progress from both sides and deduplicates quiz attempts', () => {
    const merged = mergeProgress(baseState(), incomingState())
    expect(merged.completedLessons).toEqual(['a', 'b'])
    expect(merged.checklist['lesson-a']).toEqual([1, 2])
    expect(merged.favorites).toEqual(['a', 'b'])
    expect(merged.notes.a).toBe('base note')
    expect(merged.notes.b).toBe('incoming note')
    expect(merged.quizAttempts).toHaveLength(2)
    expect(merged.quizAttempts.map((attempt) => attempt.setId)).toEqual(['data', 'mixed'])
    expect(merged.quizReview.r1).toMatchObject({
      wrongAt: '2026-01-03T00:00:00.000Z',
      attempts: 2,
    })
    expect(merged.quizReview.r2).toMatchObject({
      wrongAt: '2026-01-02T00:00:00.000Z',
      attempts: 1,
    })
  })

  it('combines different notes for the same lesson and respects the length limit', () => {
    let base = createEmptyProgress()
    base = setLessonNote(base, 'a', '第一段理解')
    let incoming = createEmptyProgress()
    incoming = setLessonNote(incoming, 'a', '第二段补充')
    expect(mergeProgress(base, incoming).notes.a).toBe('第一段理解\n\n第二段补充')

    const longer = mergeProgress(
      { ...base, notes: { a: 'x'.repeat(NOTE_MAX_LENGTH - 10) } },
      { ...incoming, notes: { a: 'y'.repeat(50) } },
    )
    expect(longer.notes.a).toHaveLength(NOTE_MAX_LENGTH)
  })
})

describe('lesson progress', () => {
  const lessons = [lesson('a', 10), lesson('b', 20), lesson('c', 30)]

  it('toggles lessons on and off', () => {
    const first = toggleLesson(createEmptyProgress(), 'a')
    expect(first.completedLessons).toEqual(['a'])
    expect(toggleLesson(first, 'a').completedLessons).toEqual([])
  })

  it('completes idempotently', () => {
    const first = completeLesson(createEmptyProgress(), 'a')
    const second = completeLesson(first, 'a')
    expect(second.completedLessons).toEqual(['a'])
    expect(second).toBe(first)
  })

  it('calculates course and module percentages', () => {
    expect(courseProgress(['a', 'b'], lessons)).toEqual({
      completed: 2,
      total: 3,
      percent: 67,
      minutes: 30,
    })
    expect(moduleProgress(['a'], lessons)).toEqual({ completed: 1, total: 3, percent: 33 })
    expect(courseProgress([], [])).toEqual({ completed: 0, total: 0, percent: 0, minutes: 0 })
  })

  it('finds the first incomplete lesson', () => {
    expect(nextIncompleteLesson(lessons, ['a'])?.slug).toBe('b')
    expect(nextIncompleteLesson(lessons, ['a', 'b', 'c'])).toBeNull()
  })
})

describe('project and quiz progress', () => {
  it('toggles steps and ignores out-of-range entries', () => {
    let state = createEmptyProgress()
    state = toggleProjectStep(state, 'demo', 1)
    state = toggleProjectStep(state, 'demo', 2)
    state = toggleProjectStep(state, 'demo', 1)
    expect(projectProgress(state, 'demo', 4)).toEqual({ completed: 1, total: 4, percent: 25 })
    expect(projectProgress({ ...state, projectSteps: { demo: [0, 1, 1, 9, -2] } }, 'demo', 4)).toEqual({
      completed: 2,
      total: 4,
      percent: 50,
    })
  })

  it('toggles checklist items and reports completion', () => {
    let state = createEmptyProgress()
    state = toggleChecklistItem(state, 'python-sql-sqlite', 2)
    state = toggleChecklistItem(state, 'python-sql-sqlite', 0)
    state = toggleChecklistItem(state, 'python-sql-sqlite', 2)
    expect(state.checklist['python-sql-sqlite']).toEqual([0])
    expect(checklistProgress(state, 'python-sql-sqlite', 8)).toEqual({
      completed: 1,
      total: 8,
      percent: 13,
    })
    expect(
      checklistProgress(
        { ...state, checklist: { 'python-sql-sqlite': [0, 1, 9, -1] } },
        'python-sql-sqlite',
        8,
      ),
    ).toEqual({ completed: 2, total: 8, percent: 25 })
  })

  it('toggles exercise mastery and reports completion', () => {
    let state = createEmptyProgress()
    state = toggleExerciseMastery(state, 'python-sql-sqlite', 1)
    state = toggleExerciseMastery(state, 'python-sql-sqlite', 2)
    state = toggleExerciseMastery(state, 'python-sql-sqlite', 1)
    expect(state.exercises['python-sql-sqlite']).toEqual([2])
    expect(exerciseProgress(state, 'python-sql-sqlite', 3)).toEqual({
      completed: 1,
      total: 3,
      percent: 33,
    })
    expect(
      exerciseProgress(
        { ...state, exercises: { 'python-sql-sqlite': [0, 1, 3, -1] } },
        'python-sql-sqlite',
        3,
      ),
    ).toEqual({ completed: 2, total: 3, percent: 67 })
    expect(exerciseProgress(state, 'python-sql-sqlite', 0)).toEqual({
      completed: 0,
      total: 0,
      percent: 0,
    })
  })

  it('aggregates checklist and exercise progress across lessons', () => {
    const lessons = [lessonWithPractice('a', 2, 2), lessonWithPractice('b', 1, 1)]
    expect(
      practiceProgress(
        lessons,
        { a: [0, 1, 1, 5], b: [0] },
        { a: [0, 2, 9], b: [1] },
      ),
    ).toEqual({
      checklist: { completed: 3, total: 3, percent: 100 },
      exercises: { completed: 3, total: 5, percent: 60 },
    })
    expect(practiceProgress([], {}, {})).toEqual({
      checklist: { completed: 0, total: 0, percent: 0 },
      exercises: { completed: 0, total: 0, percent: 0 },
    })
  })

  it('summarizes attempts and keeps 50 in state', () => {
    expect(quizSummary([])).toEqual({ attempts: 0, average: 0, best: 0, lastAt: null })
    let state = createEmptyProgress()
    state = addQuizAttempt(state, {
      setId: 'basics',
      score: 6,
      total: 8,
      at: '2026-01-01T00:00:00.000Z',
    })
    state = addQuizAttempt(state, {
      setId: 'mixed',
      score: 10,
      total: 12,
      at: '2026-01-02T00:00:00.000Z',
    })
    expect(quizSummary(state.quizAttempts)).toEqual({
      attempts: 2,
      average: 79,
      best: 83,
      lastAt: '2026-01-02T00:00:00.000Z',
    })
  })
})

function topic(slug: string, actions: number): Topic {
  return {
    slug,
    order: 1,
    category: '数据',
    title: slug,
    subtitle: '',
    level: '实战',
    minutes: 20,
    summary: '',
    scenario: '',
    outcomes: [],
    sections: [],
    checklist: Array.from({ length: actions }, (_, index) => ({
      title: `action ${index}`,
      detail: '',
    })),
    pitfalls: [],
    references: [],
    relatedLessons: [],
  }
}

describe('topic progress', () => {
  it('toggles topic actions and keeps them sorted', () => {
    let state = createEmptyProgress()
    state = toggleTopicAction(state, 'python-data-integrity', 3)
    state = toggleTopicAction(state, 'python-data-integrity', 1)
    state = toggleTopicAction(state, 'python-data-integrity', 3)
    expect(state.topics['python-data-integrity']).toEqual([1])
    expect(topicProgress(state, 'python-data-integrity', 5)).toEqual({
      completed: 1,
      total: 5,
      percent: 20,
    })
    state = toggleTopicAction(state, 'python-data-integrity', 0)
    state = toggleTopicAction(state, 'python-data-integrity', 4)
    expect(state.topics['python-data-integrity']).toEqual([0, 1, 4])
    expect(topicProgress(state, 'missing', 4)).toEqual({ completed: 0, total: 4, percent: 0 })
  })

  it('summarizes valid action indexes across topics', () => {
    const topics = [topic('integrity', 3), topic('api', 2)]
    expect(
      topicsSummary(topics, {
        integrity: [0, 2, 9, -1],
        api: [1, 1],
      }),
    ).toEqual({ completed: 3, total: 5, percent: 60 })
    expect(topicsSummary(topics, {})).toEqual({ completed: 0, total: 5, percent: 0 })
    expect(topicsSummary([], {})).toEqual({ completed: 0, total: 0, percent: 0 })
  })

  it('restores topic progress from storage and drops malformed entries', () => {
    const state = parseProgress(
      JSON.stringify({
        topics: { integrity: [1, 1, 2], api: 'nope', platform: [0, -1, 1.5, '2'] },
      }),
    )
    expect(state.topics.integrity).toEqual([1, 2])
    expect(state.topics.platform).toEqual([0])
    expect(state.topics.api).toBeUndefined()
  })
})

function localIso(year: number, month: number, day: number, hour = 12, minute = 0): string {
  return new Date(year, month - 1, day, hour, minute).toISOString()
}

describe('learning loop: daily goal and activity', () => {
  it('defaults new fields for legacy progress files and parses valid activity', () => {
    const legacy = parseProgress(JSON.stringify({ completedLessons: ['a'], dailyGoalMinutes: 999 }))
    expect(legacy.dailyGoalMinutes).toBe(DEFAULT_DAILY_GOAL_MINUTES)
    expect(legacy.activityLog).toEqual([])

    const state = parseProgress(
      JSON.stringify({
        dailyGoalMinutes: 30,
        activityLog: [
          { id: 'lesson:a', kind: 'lesson', minutes: 12.4, at: localIso(2026, 3, 2, 9) },
          { id: 'lesson:a', kind: 'lesson', minutes: 12, at: localIso(2026, 3, 2, 10) },
          { id: 'bad-kind', kind: 'other', minutes: 5, at: localIso(2026, 3, 2) },
          { id: 'bad-minutes', kind: 'lesson', minutes: 0, at: localIso(2026, 3, 2) },
          { id: 'bad-date', kind: 'lesson', minutes: 5, at: 'nope' },
        ],
      }),
    )
    expect(state.dailyGoalMinutes).toBe(30)
    expect(state.activityLog).toEqual([
      { id: 'lesson:a', kind: 'lesson', minutes: 12, at: localIso(2026, 3, 2, 9) },
    ])
  })

  it('records activity idempotently per day and rejects invalid input', () => {
    let state = createEmptyProgress()
    state = recordActivity(state, {
      id: 'lesson:a',
      kind: 'lesson',
      minutes: 12,
      at: localIso(2026, 3, 2, 9),
    })
    const once = state
    state = recordActivity(state, {
      id: 'lesson:a',
      kind: 'lesson',
      minutes: 12,
      at: localIso(2026, 3, 2, 11),
    })
    expect(state).toBe(once)
    state = recordActivity(state, {
      id: 'lesson:a',
      kind: 'lesson',
      minutes: 12,
      at: localIso(2026, 3, 3, 9),
    })
    expect(state.activityLog).toHaveLength(2)
    expect(recordActivity(state, { id: '', kind: 'lesson', minutes: 5 })).toBe(state)
    expect(recordActivity(state, { id: 'x', kind: 'lesson', minutes: 0 })).toBe(state)
  })

  it('sets daily goal within bounds and computes daily and weekly summaries', () => {
    let state = createEmptyProgress()
    state = setDailyGoal(state, 30)
    expect(state.dailyGoalMinutes).toBe(30)
    expect(setDailyGoal(state, 2).dailyGoalMinutes).toBe(30)
    expect(setDailyGoal(state, 500).dailyGoalMinutes).toBe(30)
    state = recordActivity(state, {
      id: 'lesson:a',
      kind: 'lesson',
      minutes: 12,
      at: localIso(2026, 3, 2, 9),
    })
    state = recordActivity(state, {
      id: 'lab:a',
      kind: 'pyLab',
      minutes: 10,
      at: localIso(2026, 3, 2, 10),
    })
    state = recordActivity(state, {
      id: 'lesson:b',
      kind: 'lesson',
      minutes: 8,
      at: localIso(2026, 3, 1, 10),
    })
    const now = new Date(2026, 2, 2, 18)
    expect(dailySummary(state, now)).toEqual({
      date: '2026-03-02',
      minutes: 22,
      actions: 2,
      goalMinutes: 30,
      percent: 73,
      remainingMinutes: 8,
      met: false,
    })
    expect(weeklyActivity(state, now, 3)).toEqual([
      { date: '2026-02-28', minutes: 0, actions: 0 },
      { date: '2026-03-01', minutes: 8, actions: 1 },
      { date: '2026-03-02', minutes: 22, actions: 2 },
    ])
    const met = recordActivity(state, {
      id: 'exercise:a',
      kind: 'exercise',
      minutes: 8,
      at: localIso(2026, 3, 2, 11),
    })
    expect(dailySummary(met, now)).toMatchObject({
      minutes: 30,
      percent: 100,
      remainingMinutes: 0,
      met: true,
    })
  })

  it('computes current and longest streaks', () => {
    let state = createEmptyProgress()
    for (const [day, id] of [
      [1, 'a'],
      [2, 'b'],
      [3, 'c'],
      [6, 'd'],
      [7, 'e'],
    ] as const) {
      state = recordActivity(state, {
        id: `lesson:${id}`,
        kind: 'lesson',
        minutes: 10,
        at: localIso(2026, 3, day, 9),
      })
    }
    expect(streakSummary(state, new Date(2026, 2, 7, 20))).toEqual({
      current: 2,
      longest: 3,
      activeToday: true,
    })
    // 当天尚未学习但昨天学过：连续天数不中断
    expect(streakSummary(state, new Date(2026, 2, 8, 9))).toEqual({
      current: 2,
      longest: 3,
      activeToday: false,
    })
    expect(streakSummary(state, new Date(2026, 2, 9, 9))).toEqual({
      current: 0,
      longest: 3,
      activeToday: false,
    })
    expect(streakSummary(createEmptyProgress(), new Date(2026, 2, 9))).toEqual({
      current: 0,
      longest: 0,
      activeToday: false,
    })
  })
})

describe('spaced review queue', () => {
  function wrongState(attempts: number, wrongAt: string) {
    let state = createEmptyProgress()
    for (let index = 0; index < attempts; index += 1) {
      state = recordQuizAnswer(state, {
        questionId: 'q1',
        setId: 'basics',
        correct: false,
        at: wrongAt,
      })
    }
    return state
  }

  it('schedules wrong questions after 1, 3 and 7 days by attempts', () => {
    expect(reviewIntervalDays(1)).toBe(1)
    expect(reviewIntervalDays(2)).toBe(3)
    expect(reviewIntervalDays(3)).toBe(7)
    expect(reviewIntervalDays(5)).toBe(7)

    const wrongAt = localIso(2026, 3, 1, 9)
    const state = wrongState(1, wrongAt)
    const schedule = scheduledReviews(state, new Date(2026, 2, 1, 10))
    expect(schedule).toHaveLength(1)
    expect(schedule[0]).toMatchObject({
      questionId: 'q1',
      stage: 1,
      intervalDays: 1,
      due: false,
      overdueDays: 0,
    })
    expect(schedule[0]?.dueAt).toBe(new Date(Date.parse(wrongAt) + 86_400_000).toISOString())

    expect(dueReviews(state, new Date(2026, 2, 1, 23))).toHaveLength(0)
    const due = dueReviews(state, new Date(2026, 2, 2, 9, 30))
    expect(due).toHaveLength(1)
    expect(due[0]).toMatchObject({ questionId: 'q1', due: true, intervalDays: 1 })
    expect(due[0]?.overdueDays).toBeGreaterThanOrEqual(0)

    expect(reviewIntervalDays(wrongState(2, wrongAt).quizReview.q1?.attempts ?? 0)).toBe(3)
    expect(reviewIntervalDays(wrongState(4, wrongAt).quizReview.q1?.attempts ?? 0)).toBe(7)
    expect(dueReviews(wrongState(2, wrongAt), new Date(2026, 2, 3, 9))).toHaveLength(0)
    expect(dueReviews(wrongState(2, wrongAt), new Date(2026, 2, 4, 9))).toHaveLength(1)
  })

  it('shifts the schedule after another wrong answer and clears it after a correct one', () => {
    const wrongAt = localIso(2026, 3, 1, 9)
    let state = wrongState(1, wrongAt)
    state = recordQuizAnswer(state, {
      questionId: 'q1',
      setId: 'basics',
      correct: false,
      at: localIso(2026, 3, 2, 9),
    })
    expect(state.quizReview.q1).toMatchObject({ attempts: 2, wrongAt: localIso(2026, 3, 2, 9) })
    expect(dueReviews(state, new Date(2026, 2, 3, 9))).toHaveLength(0)
    const due = dueReviews(state, new Date(2026, 2, 5, 9))
    expect(due[0]).toMatchObject({ intervalDays: 3, stage: 2 })
    state = recordQuizAnswer(state, { questionId: 'q1', setId: 'basics', correct: true })
    expect(dueReviews(state, new Date(2026, 2, 20))).toHaveLength(0)
  })
})

describe('module mastery and learning report', () => {
  it('combines lessons, practice, labs and quiz scores into mastery', () => {
    const basics = courseModules.find((module) => module.id === 'basics')
    expect(basics).toBeDefined()
    if (!basics) return
    let state = createEmptyProgress()
    const empty = moduleMastery(state, basics, pyLabTasks)
    expect(empty.score).toBe(0)
    expect(empty.level).toBe('未开始')

    state = { ...state, completedLessons: basics.lessons.map((lesson) => lesson.slug) }
    state = addQuizAttempt(state, {
      setId: 'basics',
      score: 8,
      total: 8,
      at: localIso(2026, 3, 2),
    })
    const partial = moduleMastery(state, basics, pyLabTasks)
    expect(partial.lessons.percent).toBe(100)
    expect(partial.quiz.best).toBe(100)
    expect(partial.score).toBe(60)
    expect(partial.level).toBe('巩固中')

    const basicsLabs = pyLabTasks.filter((task) =>
      basics.lessons.some((lesson) => lesson.slug === task.lessonSlug),
    )
    for (const task of basicsLabs) state = completePyLab(state, task.id)
    const withLabs = moduleMastery(state, basics, pyLabTasks)
    expect(withLabs.labs).toEqual({
      completed: basicsLabs.length,
      total: basicsLabs.length,
      percent: 100,
    })
    expect(withLabs.score).toBe(80)
    expect(withLabs.level).toBe('熟练')
    expect(masteryLevel(90)).toBe('已掌握')
    expect(masteryLevel(1)).toBe('起步')
  })

  it('merges activity logs and takes the higher daily goal', () => {
    let base = createEmptyProgress()
    base = setDailyGoal(base, 30)
    base = recordActivity(base, {
      id: 'lesson:a',
      kind: 'lesson',
      minutes: 12,
      at: localIso(2026, 3, 2, 9),
    })
    let incoming = createEmptyProgress()
    incoming = setDailyGoal(incoming, 10)
    incoming = recordActivity(incoming, {
      id: 'lesson:a',
      kind: 'lesson',
      minutes: 12,
      at: localIso(2026, 3, 2, 10),
    })
    incoming = recordActivity(incoming, {
      id: 'lab:b',
      kind: 'pyLab',
      minutes: 8,
      at: localIso(2026, 3, 2, 10),
    })
    const merged = mergeProgress(base, incoming)
    expect(merged.dailyGoalMinutes).toBe(30)
    expect(merged.activityLog.map((event) => event.id)).toEqual(['lesson:a', 'lab:b'])

    const legacy = parseProgressExport(serializeProgress(base))
    expect(legacy.activityLog).toEqual(base.activityLog)
    expect(legacy.dailyGoalMinutes).toBe(30)
  })

  it('builds a Markdown learning report with weekly stats, mastery and due reviews', () => {
    const now = new Date(2026, 2, 2, 20, 15)
    let state = createEmptyProgress()
    state = setDailyGoal(state, 30)
    state = completeLesson(state, 'python-values-types')
    state = recordActivity(state, {
      id: 'lesson:python-values-types',
      kind: 'lesson',
      minutes: 22,
      at: localIso(2026, 3, 1, 9),
    })
    state = recordActivity(state, {
      id: 'lesson:python-strings-formatting',
      kind: 'lesson',
      minutes: 12,
      at: localIso(2026, 3, 2, 9),
    })
    state = recordQuizAnswer(state, {
      questionId: 'py-basics-01',
      setId: 'basics',
      correct: false,
      at: localIso(2026, 2, 28, 9),
    })
    state = recordQuizAnswer(state, {
      questionId: 'py-basics-02',
      setId: 'basics',
      correct: false,
      at: localIso(2026, 3, 2, 9),
    })
    state = addQuizAttempt(state, {
      setId: 'basics',
      score: 6,
      total: 8,
      at: localIso(2026, 3, 2, 10),
    })
    state = completePyLab(state, 'inspect-value')

    const report = buildLearningReport({
      state,
      now,
      modules: courseModules,
      lessons: allLessons,
      projects,
      topics: engineeringTopics,
      pyLabTasks,
      quizQuestions,
    })
    expect(report).toContain('# Python 学习中心 · 学习报告')
    expect(report).toContain('- 生成时间：2026-03-02 20:15（本地时间）')
    expect(report).toContain('- 学习投入：34 分钟，完成 2 个学习动作，活跃 2 / 7 天')
    expect(report).toContain('- 每日目标：今日已完成 12 / 30 分钟（40%），还差 18 分钟')
    expect(report).toContain('- 连续学习：当前 2 天，最长 2 天，今天已留下学习记录')
    expect(report).toContain('- 已完成：1 / 40 节')
    expect(report).toContain('## 模块掌握度')
    expect(report).toContain('MODULE 01 · 基础')
    expect(report).toContain('- 错题本：2 道；今日待复习：1 道')
    expect(report).toContain('今日待复习：')
    expect(report).toContain('执行下面的代码')
    expect(report).toContain('| 2026-03-02 | 12 | 1 |')
    expect(report).toContain('Python 练习场：1 / 48 道')
    expect(report.endsWith('\n')).toBe(true)
  })
})
