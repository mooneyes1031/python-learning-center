import { afterEach, describe, expect, it, vi } from 'vitest'
import { findLesson, findModule } from '@/data/courses'
import { findLearningPath, learningPaths } from '@/data/learningPaths'
import { findPyLabPack, tasksForPack } from '@/data/pyLabs'
import { findProject } from '@/data/projects'
import { findTopic } from '@/data/topics'
import { quizSets } from '@/data/quizzes'
import type { LearningPathStage } from '@/types/content'
import { createEmptyProgress, type ProgressState } from './progress'
import {
  DEFAULT_LEARNING_PATH_ID,
  LEARNING_PATH_STORAGE_KEY,
  isLabDone,
  isLearningPathId,
  isLessonDone,
  isModuleDone,
  isPackDone,
  isProjectDone,
  isQuizPassed,
  isTopicDone,
  moduleMinutes,
  moduleShortTitle,
  normalizeLearningPathId,
  readSelectedLearningPath,
  resolvePath,
  resolveStage,
  storeSelectedLearningPath,
  summarizePath,
  summarizeStage,
} from './learningPath'

const PASSED_AT = '2026-12-01T00:00:00.000Z'

function stateWith(overrides: Partial<ProgressState>): ProgressState {
  return { ...createEmptyProgress(), ...overrides }
}

function attempt(setId: string, score: number, total: number) {
  return { setId, score, total, at: PASSED_AT }
}

function completedStateFor(resources: ReturnType<typeof resolvePath>): ProgressState {
  return stateWith({
    completedLessons: resources.lessons.map((lesson) => lesson.slug),
    pyLabs: resources.tasks.map((task) => task.id),
    topics: Object.fromEntries(
      resources.topics.map((topic) => [topic.slug, topic.checklist.map((_, index) => index)]),
    ),
    projectSteps: Object.fromEntries(
      resources.projects.map((project) => [project.slug, project.steps.map((_, index) => index)]),
    ),
    quizAttempts: resources.quizSets.map((set) => attempt(set.id, 8, 10)),
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('learning path helpers', () => {
  it('validates route ids and normalizes query or storage values', () => {
    for (const path of learningPaths) {
      expect(isLearningPathId(path.id)).toBe(true)
      expect(normalizeLearningPathId(path.id)).toBe(path.id)
    }
    expect(isLearningPathId('unknown')).toBe(false)
    expect(isLearningPathId('')).toBe(false)
    expect(isLearningPathId(null)).toBe(false)
    expect(isLearningPathId(3)).toBe(false)
    expect(normalizeLearningPathId('backend')).toBe('backend')
    expect(normalizeLearningPathId('BACKEND')).toBeNull()
    expect(normalizeLearningPathId(undefined)).toBeNull()
    expect(normalizeLearningPathId(['full'])).toBeNull()
  })

  it('reads and stores the selected route only from the dedicated localStorage key', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
    })

    expect(LEARNING_PATH_STORAGE_KEY).toBe('python-learning-center-learning-path-v1')
    expect(DEFAULT_LEARNING_PATH_ID).toBe('full')
    expect(readSelectedLearningPath()).toBe('full')

    store.set(LEARNING_PATH_STORAGE_KEY, 'analytics')
    expect(readSelectedLearningPath()).toBe('analytics')
    expect(readSelectedLearningPath('quality')).toBe('analytics')

    store.set(LEARNING_PATH_STORAGE_KEY, 'bogus')
    expect(readSelectedLearningPath('quality')).toBe('quality')

    storeSelectedLearningPath('backend')
    expect(store.get(LEARNING_PATH_STORAGE_KEY)).toBe('backend')
    expect(readSelectedLearningPath()).toBe('backend')

    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('storage blocked')
      },
      setItem: () => {
        throw new Error('storage blocked')
      },
    })
    expect(readSelectedLearningPath('quality')).toBe('quality')
    expect(() => storeSelectedLearningPath('backend')).not.toThrow()

    vi.stubGlobal('localStorage', undefined)
    expect(readSelectedLearningPath('analytics')).toBe('analytics')
    expect(() => storeSelectedLearningPath('full')).not.toThrow()
  })

  it('summarizes module names and reading minutes', () => {
    const basics = findModule('basics')
    if (!basics) throw new Error('missing basics module')
    expect(moduleShortTitle(basics)).toBe('Python 基础')
    expect(moduleMinutes(basics)).toBe(basics.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0))

    const analytics = findModule('analytics')
    if (!analytics) throw new Error('missing analytics module')
    expect(moduleShortTitle(analytics)).toBe('数据分析')
    expect(moduleMinutes(analytics)).toBeGreaterThan(0)
  })

  it('passes a quiz set only when any attempt reaches the 80% threshold', () => {
    expect(isQuizPassed(createEmptyProgress(), 'basics')).toBe(false)
    expect(isQuizPassed(stateWith({ quizAttempts: [attempt('basics', 7, 10)] }), 'basics')).toBe(false)
    expect(isQuizPassed(stateWith({ quizAttempts: [attempt('basics', 8, 10)] }), 'basics')).toBe(true)
    expect(isQuizPassed(stateWith({ quizAttempts: [attempt('basics', 4, 5)] }), 'basics')).toBe(true)
    expect(isQuizPassed(stateWith({ quizAttempts: [attempt('basics', 3, 4)] }), 'basics')).toBe(false)
    expect(isQuizPassed(stateWith({ quizAttempts: [attempt('mixed', 24, 24)] }), 'basics')).toBe(false)
    expect(isQuizPassed(stateWith({ quizAttempts: [attempt('basics', 0, 0)] }), 'basics')).toBe(false)
    expect(
      isQuizPassed(
        stateWith({ quizAttempts: [attempt('basics', 5, 10), attempt('basics', 16, 20)] }),
        'basics',
      ),
    ).toBe(true)
  })

  it('evaluates lesson, lab, module, pack, topic and project completion with valid indexes only', () => {
    const lesson = findLesson('python-values-types')
    const lesson2 = findLesson('python-strings-formatting')
    const basics = findModule('basics')
    const pack = findPyLabPack('basics-core')
    const topic = findTopic('python-object-model')
    const project = findProject('ledger-api')
    if (!lesson || !lesson2 || !basics || !pack || !topic || !project) {
      throw new Error('missing reference content')
    }

    expect(isLessonDone(createEmptyProgress(), lesson.slug)).toBe(false)
    expect(isLessonDone(stateWith({ completedLessons: [lesson.slug] }), lesson.slug)).toBe(true)

    const packTasks = tasksForPack(pack.id)
    expect(packTasks.length).toBeGreaterThan(0)
    expect(isLabDone(stateWith({ pyLabs: [packTasks[0]!.id] }), packTasks[0]!.id)).toBe(true)
    expect(isLabDone(stateWith({ pyLabs: [packTasks[0]!.id] }), packTasks[1]!.id)).toBe(false)

    const basicsSlugs = basics.lessons.map((item) => item.slug)
    expect(isModuleDone(stateWith({ completedLessons: basicsSlugs.slice(0, -1) }), basics)).toBe(false)
    expect(isModuleDone(stateWith({ completedLessons: basicsSlugs }), basics)).toBe(true)

    expect(isPackDone(createEmptyProgress(), pack, packTasks)).toBe(false)
    expect(isPackDone(stateWith({ pyLabs: packTasks.map((task) => task.id) }), pack, packTasks)).toBe(true)
    expect(isPackDone(createEmptyProgress(), pack, [])).toBe(false)

    const topicIndexes = topic.checklist.map((_, index) => index)
    expect(topicIndexes.length).toBeGreaterThan(1)
    expect(isTopicDone(createEmptyProgress(), topic)).toBe(false)
    expect(isTopicDone(stateWith({ topics: { [topic.slug]: topicIndexes.slice(1) } }), topic)).toBe(false)
    expect(
      isTopicDone(stateWith({ topics: { [topic.slug]: [...topicIndexes, topicIndexes.length] } }), topic),
    ).toBe(true)
    expect(isTopicDone(stateWith({ topics: { [topic.slug]: [...topicIndexes, -1, 1.5] } }), topic)).toBe(true)

    const projectIndexes = project.steps.map((_, index) => index)
    expect(projectIndexes.length).toBeGreaterThan(1)
    expect(isProjectDone(createEmptyProgress(), project)).toBe(false)
    expect(isProjectDone(stateWith({ projectSteps: { [project.slug]: projectIndexes.slice(1) } }), project)).toBe(
      false,
    )
    expect(
      isProjectDone(
        stateWith({ projectSteps: { [project.slug]: [...projectIndexes, projectIndexes.length, -2] } }),
        project,
      ),
    ).toBe(true)
  })

  it('resolves real lessons and stages without duplicating split analytics modules', () => {
    const analytics = findLearningPath('analytics')
    const analyticsModule = findModule('analytics')
    if (!analytics || !analyticsModule) throw new Error('missing analytics path or analytics module')
    const pandasStage = analytics.stages.find((stage) => stage.id === 'analytics-pandas')
    const qualityStage = analytics.stages.find((stage) => stage.id === 'analytics-quality')
    if (!pandasStage || !qualityStage) throw new Error('missing analytics stages')

    const pandas = resolveStage(pandasStage)
    const quality = resolveStage(qualityStage)
    expect(pandas.lessons).toHaveLength(5)
    expect(quality.lessons).toHaveLength(4)
    expect(new Set([...pandas.lessons, ...quality.lessons].map((lesson) => lesson.slug)).size).toBe(9)
    expect(new Set([...pandas.lessons, ...quality.lessons].map((lesson) => lesson.slug))).toEqual(
      new Set(analyticsModule.lessons.map((lesson) => lesson.slug)),
    )

    const resolved = resolvePath(analytics)
    expect(resolved.lessons).toHaveLength(4 + 4 + 9)
    expect(resolved.lessons.filter((lesson) => lesson.moduleId === 'analytics')).toHaveLength(9)
    expect(resolved.packs.map((pack) => pack.id)).toEqual([
      'basics-core',
      'functions-flow',
      'data-persistence',
      'data-analytics',
    ])
  })

  it('recommends the next step in lesson → lab → topic → project → quiz order', () => {
    const lesson = findLesson('python-values-types')
    const pack = findPyLabPack('basics-core')
    const topic = findTopic('python-object-model')
    const project = findProject('ledger-api')
    const quiz = quizSets.find((set) => set.id === 'basics')
    if (!lesson || !pack || !topic || !project || !quiz) throw new Error('missing reference content')
    const tasks = tasksForPack(pack.id)
    const topicIndexes = topic.checklist.map((_, index) => index)
    const projectIndexes = project.steps.map((_, index) => index)

    const stage: LearningPathStage = {
      id: 'synthetic-stage',
      title: '推荐顺序验证',
      summary: '',
      deliverable: '',
      moduleIds: [],
      lessonSlugs: [lesson.slug],
      packIds: [pack.id],
      topicSlugs: [topic.slug],
      projectSlugs: [project.slug],
      quizSetIds: [quiz.id],
    }

    const expectedTotal = 1 + tasks.length + topic.checklist.length + project.steps.length + 1
    const expectedMinutes =
      lesson.minutes +
      tasks.reduce((sum, task) => sum + task.minutes, 0) +
      topic.minutes +
      project.steps.length * 20 +
      6
    const expectedDoneAfter = {
      lesson: 1,
      lab: 1 + tasks.length,
      topic: 1 + tasks.length + topic.checklist.length,
      project: 1 + tasks.length + topic.checklist.length + project.steps.length,
    }
    const baseState = { completedLessons: [lesson.slug], pyLabs: tasks.map((task) => task.id) }
    const topicDoneState = { ...baseState, topics: { [topic.slug]: topicIndexes } }

    const empty = summarizeStage(stage, createEmptyProgress(), 2)
    expect(empty.stageIndex).toBe(2)
    expect(empty.done).toBe(0)
    expect(empty.total).toBe(expectedTotal)
    expect(empty.minutes).toBe(expectedMinutes)
    expect(empty.percent).toBe(0)
    expect(empty.started).toBe(false)
    expect(empty.complete).toBe(false)
    expect(empty.lessons).toEqual({ done: 0, total: 1 })
    expect(empty.labs).toEqual({ done: 0, total: tasks.length })
    expect(empty.topics).toEqual({ done: 0, total: topic.checklist.length })
    expect(empty.projects).toEqual({ done: 0, total: project.steps.length })
    expect(empty.quizzes).toEqual({ done: 0, total: 1 })
    expect(empty.nextStep).toMatchObject({
      kind: 'lesson',
      kindLabel: '课程',
      title: lesson.title,
      href: `/learn/${lesson.slug}`,
      minutes: lesson.minutes,
      stageId: 'synthetic-stage',
      stageTitle: '推荐顺序验证',
      stageIndex: 2,
    })

    const lessonDone = summarizeStage(stage, stateWith({ completedLessons: [lesson.slug] }))
    expect(lessonDone.done).toBe(expectedDoneAfter.lesson)
    expect(lessonDone.nextStep).toMatchObject({
      kind: 'lab',
      kindLabel: '练习场',
      title: tasks[0]!.title,
      href: `/practice?task=${tasks[0]!.id}`,
      minutes: tasks[0]!.minutes,
    })

    const labsDone = summarizeStage(stage, stateWith(baseState))
    expect(labsDone.done).toBe(expectedDoneAfter.lab)
    expect(labsDone.nextStep).toMatchObject({
      kind: 'topic',
      kindLabel: '工程专题',
      title: topic.title,
      href: `/topics/${topic.slug}`,
      minutes: topic.minutes,
    })

    const partialTopic = summarizeStage(
      stage,
      stateWith({ ...baseState, topics: { [topic.slug]: [0, 0, 999, -1] } }),
    )
    expect(partialTopic.topics).toEqual({ done: 1, total: topicIndexes.length })
    expect(partialTopic.nextStep?.kind).toBe('topic')

    const topicsDone = summarizeStage(stage, stateWith(topicDoneState))
    expect(topicsDone.done).toBe(expectedDoneAfter.topic)
    expect(topicsDone.nextStep).toMatchObject({
      kind: 'project',
      kindLabel: '项目实战',
      title: project.title,
      href: `/projects/${project.slug}`,
      minutes: project.steps.length * 20,
    })

    const partialProject = summarizeStage(
      stage,
      stateWith({ ...topicDoneState, projectSteps: { [project.slug]: [0, 0, 100, -1] } }),
    )
    expect(partialProject.projects).toEqual({ done: 1, total: projectIndexes.length })
    expect(partialProject.nextStep?.kind).toBe('project')

    const projectsDoneState = {
      ...topicDoneState,
      projectSteps: { [project.slug]: projectIndexes },
    }
    const projectsDone = summarizeStage(stage, stateWith(projectsDoneState))
    expect(projectsDone.done).toBe(expectedDoneAfter.project)
    expect(projectsDone.started).toBe(true)
    expect(projectsDone.complete).toBe(false)
    expect(projectsDone.nextStep).toMatchObject({
      kind: 'quiz',
      kindLabel: '测验',
      title: quiz.title,
      href: `/quiz/${quiz.id}`,
      minutes: 6,
    })

    const quizFailed = summarizeStage(
      stage,
      stateWith({ ...projectsDoneState, quizAttempts: [attempt(quiz.id, 3, 4)] }),
    )
    expect(quizFailed.complete).toBe(false)
    expect(quizFailed.nextStep?.kind).toBe('quiz')

    const complete = summarizeStage(
      stage,
      stateWith({ ...projectsDoneState, quizAttempts: [attempt(quiz.id, 8, 10)] }),
    )
    expect(complete.done).toBe(expectedTotal)
    expect(complete.complete).toBe(true)
    expect(complete.percent).toBe(100)
    expect(complete.nextStep).toBeNull()
  })
})

describe('learning path summaries', () => {
  it('starts from zero on the full path and recommends its first lesson', () => {
    const full = findLearningPath('full')
    if (!full) throw new Error('missing full path')
    const summary = summarizePath(full, createEmptyProgress())
    const resolved = resolvePath(full)
    const firstLesson = resolved.lessons[0]

    expect(summary.done).toBe(0)
    expect(summary.total).toBe(40 + 48 + 75 + 39 + 11)
    expect(resolved.lessons).toHaveLength(40)
    expect(resolved.tasks).toHaveLength(48)
    expect(resolved.projects.reduce((sum, project) => sum + project.steps.length, 0)).toBe(39)
    expect(resolved.quizSets).toHaveLength(11)
    expect(summary.percent).toBe(0)
    expect(summary.stages).toHaveLength(4)
    expect(summary.lessons).toEqual({ done: 0, total: 40 })
    expect(summary.labs).toEqual({ done: 0, total: 48 })
    expect(summary.topics).toEqual({ done: 0, total: 75 })
    expect(summary.projects).toEqual({ done: 0, total: 39 })
    expect(summary.quizzes).toEqual({ done: 0, total: 11 })
    expect(summary.nextStep).toMatchObject({
      kind: 'lesson',
      href: `/learn/${firstLesson?.slug}`,
      stageId: full.stages[0]?.id,
      stageIndex: 0,
    })
    expect(summary.stages[1]?.nextStep?.stageId).toBe(full.stages[1]?.id)
    expect(summary.stages[1]?.nextStep?.stageIndex).toBe(1)
    expect(summary.hours).toBe(Math.max(1, Math.round(summary.minutes / 60)))
  })

  it('reaches 100% for every route once all referenced content is done', () => {
    for (const path of learningPaths) {
      const resolved = resolvePath(path)
      const expectedTotal =
        resolved.lessons.length +
        resolved.tasks.length +
        resolved.topics.reduce((sum, topic) => sum + topic.checklist.length, 0) +
        resolved.projects.reduce((sum, project) => sum + project.steps.length, 0) +
        resolved.quizSets.length
      const summary = summarizePath(path, completedStateFor(resolved))

      expect(summary.total, path.id).toBe(expectedTotal)
      expect(summary.done, path.id).toBe(expectedTotal)
      expect(summary.percent, path.id).toBe(100)
      expect(summary.nextStep, path.id).toBeNull()
      expect(summary.hours, path.id).toBe(Math.max(1, Math.round(summary.minutes / 60)))
      expect(summary.lessons, path.id).toEqual({ done: resolved.lessons.length, total: resolved.lessons.length })
      expect(summary.labs, path.id).toEqual({ done: resolved.tasks.length, total: resolved.tasks.length })
      expect(summary.quizzes, path.id).toEqual({
        done: resolved.quizSets.length,
        total: resolved.quizSets.length,
      })
      for (const stage of summary.stages) {
        expect(stage.complete, `${path.id}/${stage.stage.id}`).toBe(true)
        expect(stage.percent, `${path.id}/${stage.stage.id}`).toBe(100)
        expect(stage.nextStep, `${path.id}/${stage.stage.id}`).toBeNull()
      }
      expect(summary.done).toBe(summary.stages.reduce((sum, stage) => sum + stage.done, 0))
      expect(summary.minutes).toBe(summary.stages.reduce((sum, stage) => sum + stage.minutes, 0))
    }
  })

  it('moves the recommendation to the next stage after finishing an earlier stage', () => {
    const analytics = findLearningPath('analytics')
    if (!analytics) throw new Error('missing analytics path')
    const firstStage = analytics.stages[0]!
    const secondStage = analytics.stages[1]!
    const firstResources = resolveStage(firstStage)
    const secondResources = resolveStage(secondStage)
    const state = stateWith({
      completedLessons: firstResources.lessons.map((lesson) => lesson.slug),
      pyLabs: firstResources.tasks.map((task) => task.id),
      quizAttempts: firstResources.quizSets.map((set) => attempt(set.id, 8, 8)),
    })
    const summary = summarizePath(analytics, state)
    const emptySummary = summarizePath(analytics, createEmptyProgress())

    expect(summary.stages[0]?.complete).toBe(true)
    expect(summary.stages[1]?.started).toBe(false)
    expect(summary.stages[1]?.complete).toBe(false)
    expect(summary.done).toBe(summary.stages[0]?.total)
    expect(summary.percent).toBe(
      Math.round(((summary.stages[0]?.total ?? 0) / emptySummary.total) * 100),
    )
    expect(summary.nextStep).toMatchObject({
      kind: 'lesson',
      title: secondResources.lessons[0]?.title,
      href: `/learn/${secondResources.lessons[0]?.slug}`,
      stageId: secondStage.id,
      stageIndex: 1,
    })
    expect(summary.lessons.total).toBe(17)
    expect(summary.stages[1]?.lessons.total).toBe(5)
    expect(summary.stages[2]?.lessons.total).toBe(4)
  })

  it('keeps full path totals consistent with all site content', () => {
    const full = findLearningPath('full')
    if (!full) throw new Error('missing full path')
    const resources = resolvePath(full)
    expect(resources.modules).toHaveLength(10)
    expect(resources.lessons).toHaveLength(40)
    expect(resources.packs).toHaveLength(9)
    expect(resources.tasks).toHaveLength(48)
    expect(resources.topics).toHaveLength(15)
    expect(resources.projects).toHaveLength(5)
    expect(resources.quizSets).toHaveLength(11)
    expect(resources.quizSets.map((set) => set.id)).toEqual([
      'basics',
      'functions',
      'oop',
      'data',
      'async',
      'testing',
      'web',
      'analytics',
      'sql',
      'workflow',
      'mixed',
    ])
    const stageLessonSlugs = full.stages.flatMap((stage) =>
      resolveStage(stage).lessons.map((lesson) => lesson.slug),
    )
    expect(new Set(stageLessonSlugs).size).toBe(stageLessonSlugs.length)
  })
})
