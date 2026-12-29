import { describe, expect, it } from 'vitest'
import {
  allLessons,
  courseModules,
  findLesson,
  findModule,
  lessonNeighbors,
  totalLessonMinutes,
} from './courses'
import { findQuizSet, quizQuestions, quizSets } from './quizzes'
import { findPyLabPack, findPyLabTask, pyLabPacks, pyLabTasks, tasksForLesson, tasksForPack } from './pyLabs'
import { findProject, projects } from './projects'
import {
  engineeringTopics,
  findTopic,
  topicActionCount,
  topicCategories,
  topicNeighbors,
  topicSectionCount,
  topicsForLesson,
} from './topics'
import {
  allCheatEntries,
  cheatCategories,
  cheatEntryCount,
  cheatsForLesson,
  findCheatEntry,
} from './cheatsheet'
import { searchIndex } from '@/lib/searchIndex'
import { searchItems, searchItemsDetailed } from '@/lib/search'
import { resolvePath, resolveStage } from '@/lib/learningPath'
import { findLearningPath, learningPaths } from './learningPaths'

describe('course data', () => {
  it('contains ten ordered modules with the Python foundation first', () => {
    expect(courseModules.map((module) => module.id)).toEqual([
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
    ])
    expect(courseModules.map((module) => module.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(courseModules.map((module) => module.lessons.length)).toEqual([4, 4, 3, 3, 3, 3, 3, 9, 4, 4])
    expect(allLessons).toHaveLength(40)
    expect(allLessons[0]?.slug).toBe('python-values-types')
    expect(courseModules[0]?.label).toContain('MODULE 01')
    expect(courseModules[7]?.label).toBe('MODULE 08 · 数据分析')
    expect(courseModules[8]?.label).toBe('MODULE 09 · SQL 与数据建模')
    expect(courseModules[9]?.label).toBe('MODULE 10 · 工程协作')
    expect(totalLessonMinutes).toBe(506)
    expect(totalLessonMinutes).toBe(allLessons.reduce((sum, lesson) => sum + lesson.minutes, 0))
  })

  it('has unique slugs and locally sequential lesson order', () => {
    expect(new Set(allLessons.map((lesson) => lesson.slug)).size).toBe(allLessons.length)
    for (const module of courseModules) {
      expect(module.lessons.map((lesson) => lesson.order)).toEqual(
        Array.from({ length: module.lessons.length }, (_, index) => index + 1),
      )
      for (const lesson of module.lessons) {
        expect(lesson.moduleId).toBe(module.id)
      }
    }
  })

  it('gives every lesson objectives, context, plain talk, content, tags and an exercise', () => {
    for (const lesson of allLessons) {
      expect(lesson.title.length, lesson.slug).toBeGreaterThan(0)
      expect(lesson.summary.length, lesson.slug).toBeGreaterThan(20)
      expect(lesson.minutes, lesson.slug).toBeGreaterThan(0)
      expect(lesson.objectives.length, lesson.slug).toBeGreaterThanOrEqual(3)
      expect(lesson.tags.length, lesson.slug).toBeGreaterThan(0)
      expect(lesson.blocks.length, lesson.slug).toBeGreaterThan(3)
      expect(lesson.exercise.question.length, lesson.slug).toBeGreaterThan(8)
      expect(lesson.exercise.hint.length, lesson.slug).toBeGreaterThan(8)
      expect(lesson.exercise.answer.length, lesson.slug).toBeGreaterThan(20)
      expect(lesson.exercise.answer, lesson.slug).not.toBe(lesson.exercise.hint)

      expect(lesson.context.scene.length, lesson.slug).toBeGreaterThan(20)
      expect(lesson.context.why.length, lesson.slug).toBeGreaterThan(20)
      expect(lesson.context.where.length, lesson.slug).toBeGreaterThan(10)
      expect(lesson.context.role.length, lesson.slug).toBeGreaterThan(20)

      expect(lesson.plain.oneLiner.length, lesson.slug).toBeGreaterThan(15)
      expect(lesson.plain.analogy.length, lesson.slug).toBeGreaterThan(15)
      expect(lesson.plain.misconception.length, lesson.slug).toBeGreaterThan(15)
    }
  })

  it('gives every lesson a production deep dive with troubleshooting, checklist and extra practice', () => {
    for (const lesson of allLessons) {
      expect(lesson.deepDive, lesson.slug).toBeDefined()
      const deepDive = lesson.deepDive
      expect(deepDive.extraMinutes, lesson.slug).toBeGreaterThanOrEqual(5)
      expect(deepDive.scenario.length, lesson.slug).toBeGreaterThan(40)
      expect(deepDive.troubleshooting.length, lesson.slug).toBeGreaterThanOrEqual(3)
      expect(deepDive.checklist.length, lesson.slug).toBeGreaterThanOrEqual(3)
      expect(deepDive.exercises.length, lesson.slug).toBeGreaterThanOrEqual(2)
      expect(deepDive.references.length, lesson.slug).toBeGreaterThanOrEqual(2)
      for (const row of deepDive.troubleshooting) {
        expect(row.symptom.length, lesson.slug).toBeGreaterThan(0)
        expect(row.likelyCause.length, lesson.slug).toBeGreaterThan(10)
        expect(row.action.length, lesson.slug).toBeGreaterThan(10)
      }
      for (const item of deepDive.checklist) {
        expect(item.text.length, lesson.slug).toBeGreaterThan(4)
        expect(item.note?.length ?? 0, lesson.slug).toBeGreaterThan(8)
      }
      for (const exercise of deepDive.exercises) {
        expect(exercise.question.length, lesson.slug).toBeGreaterThan(8)
        expect(exercise.hint.length, lesson.slug).toBeGreaterThan(8)
        expect(exercise.answer.length, lesson.slug).toBeGreaterThan(15)
        expect(exercise.answer, lesson.slug).not.toBe(exercise.hint)
      }
      for (const reference of deepDive.references) {
        expect(reference.label.length, lesson.slug).toBeGreaterThan(0)
        expect(reference.url, lesson.slug).toMatch(/^https:\/\//)
      }
    }
  })

  it('exposes the Python foundation lessons in order', () => {
    expect(findModule('basics')?.lessons.map((lesson) => lesson.slug)).toEqual([
      'python-values-types',
      'python-strings-formatting',
      'python-lists-tuples',
      'python-dicts-sets',
    ])
    expect(findModule('web')?.lessons.map((lesson) => lesson.slug)).toEqual([
      'python-typing-validation',
      'python-fastapi-contracts',
      'python-dependency-injection',
    ])
    expect(findModule('analytics')?.lessons.map((lesson) => lesson.slug)).toEqual([
      'python-pandas-model',
      'python-data-cleaning',
      'python-groupby-merge',
      'python-time-series',
      'python-analytics-delivery',
      'python-missing-values-dtypes',
      'python-merge-validation',
      'python-timezone-comparisons',
      'python-experiments-stats',
    ])
    expect(findModule('sql')?.lessons.map((lesson) => lesson.slug)).toEqual([
      'python-sql-window-cte',
      'python-sql-modeling-indexes',
      'python-sqlalchemy-orm',
      'python-postgres-alembic',
    ])
    expect(findModule('workflow')?.lessons.map((lesson) => lesson.slug)).toEqual([
      'python-cli-env',
      'python-git-workflow',
      'python-venv-deps',
      'python-ci-collab',
    ])
  })

  it('looks up lessons, modules and neighbors', () => {
    expect(findLesson('python-values-types')?.title).toContain('一切皆对象')
    expect(findLesson('python-sql-sqlite')?.title).toContain('sqlite3 与事务')
    expect(findLesson('python-data-cleaning')?.title).toContain('读取与清洗')
    expect(findLesson('python-analytics-delivery')?.title).toContain('DuckDB')
    expect(findLesson('python-sql-window-cte')?.title).toContain('窗口函数')
    expect(findLesson('python-postgres-alembic')?.title).toContain('Alembic')
    expect(findLesson('python-cli-env')?.title).toContain('命令行')
    expect(findLesson('python-ci-collab')?.title).toContain('CI')
    expect(findLesson('missing')).toBeUndefined()
    expect(findModule('functions')?.lessons).toHaveLength(4)
    expect(lessonNeighbors(allLessons[0]!.slug).previous).toBeNull()
    expect(lessonNeighbors(allLessons[0]!.slug).next?.slug).toBe(allLessons[1]!.slug)
    expect(lessonNeighbors(allLessons.at(-1)!.slug).next).toBeNull()
    expect(lessonNeighbors('missing')).toEqual({ previous: null, next: null })
  })
})

describe('quiz data', () => {
  it('contains 96 unique questions, with sixteen in analytics, twelve in sql and workflow, and eight in each other module', () => {
    expect(quizQuestions).toHaveLength(96)
    expect(new Set(quizQuestions.map((question) => question.id)).size).toBe(quizQuestions.length)
    expect(new Set(quizQuestions.map((question) => question.moduleId))).toEqual(
      new Set([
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
      ]),
    )
    const counts = quizQuestions.reduce<Record<string, number>>((result, question) => {
      result[question.moduleId] = (result[question.moduleId] ?? 0) + 1
      return result
    }, {})
    expect(counts).toEqual({
      basics: 8,
      functions: 8,
      oop: 8,
      data: 8,
      async: 8,
      testing: 8,
      web: 8,
      analytics: 16,
      sql: 12,
      workflow: 12,
    })
  })

  it('has valid options, answers and explanations', () => {
    for (const question of quizQuestions) {
      expect(question.options.length, question.id).toBeGreaterThanOrEqual(4)
      expect(question.correct.length, question.id).toBeGreaterThan(0)
      expect(question.prompt.length, question.id).toBeGreaterThan(4)
      expect(question.explanation.length, question.id).toBeGreaterThan(20)
      expect(new Set(question.options.map((option) => option.id)).size, question.id).toBe(
        question.options.length,
      )
      for (const answer of question.correct) {
        expect(
          question.options.some((option) => option.id === answer),
          `${question.id} -> ${answer}`,
        ).toBe(true)
      }
      if (question.type === 'single') expect(question.correct, question.id).toHaveLength(1)
      else expect(question.correct.length, question.id).toBeGreaterThan(1)
      for (const option of question.options) {
        expect(option.text.length, `${question.id}:${option.id}`).toBeGreaterThan(0)
      }
    }
  })

  it('has one set per module plus a balanced mixed challenge', () => {
    expect(quizSets.map((set) => set.id)).toEqual([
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
    for (const id of [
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
    ]) {
      const set = quizSets.find((item) => item.id === id)
      expect(set?.moduleIds).toEqual([id])
      expect(set?.count).toBe(id === 'analytics' ? 16 : id === 'sql' || id === 'workflow' ? 12 : 8)
    }
    const mixed = quizSets.find((set) => set.id === 'mixed')
    expect(mixed?.count).toBe(30)
    expect(mixed?.description).toContain('96')
    expect(mixed?.moduleIds).toEqual([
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
    ])
    for (const set of quizSets) {
      const pool = quizQuestions.filter((question) => set.moduleIds.includes(question.moduleId))
      expect(pool.length, set.id).toBeGreaterThanOrEqual(set.count)
      expect(set.description.length, set.id).toBeGreaterThan(10)
      expect(findQuizSet(set.id)).toBe(set)
    }
    expect(findQuizSet('missing')).toBeUndefined()
  })
})

describe('project data', () => {
  it('contains five complete projects with unique slugs', () => {
    expect(projects).toHaveLength(5)
    expect(projects.map((project) => project.slug)).toEqual([
      'ledger-api',
      'job-queue',
      'vaultdrop',
      'pulseboard',
      'retail-analytics',
    ])
    expect(new Set(projects.map((project) => project.slug)).size).toBe(projects.length)
    for (const project of projects) {
      expect(project.steps.length, project.slug).toBeGreaterThanOrEqual(7)
      expect(project.dataModel.length, project.slug).toBeGreaterThan(0)
      expect(project.outcomes.length, project.slug).toBeGreaterThanOrEqual(4)
      expect(project.checklist.length, project.slug).toBeGreaterThanOrEqual(6)
      expect(project.pitfalls.length, project.slug).toBeGreaterThanOrEqual(4)
      expect(project.extensions.length, project.slug).toBeGreaterThanOrEqual(3)
      expect(project.architecture.length, project.slug).toBeGreaterThanOrEqual(4)
      if (project.slug === 'retail-analytics') {
        expect(project.runnable.status, project.slug).toBe('ready')
        expect(project.localRun, project.slug).toBeDefined()
        expect(project.localRun?.path).toBe('local-projects/retail-analytics')
        expect(project.localRun?.commands).toContain('python -m retail_analytics run')
        expect(project.localRun?.commands).toContain('python -m pytest -q')
        expect(project.localRun?.outputs).toContain('reports/report.md')
        expect(project.localRun?.outputs.length).toBeGreaterThanOrEqual(4)
        expect(project.localRun?.note.length).toBeGreaterThan(20)
        expect(project.runnable.detail).toContain('local-projects/retail-analytics')
      } else if (project.slug === 'ledger-api') {
        expect(project.runnable.status, project.slug).toBe('ready')
        expect(project.localRun, project.slug).toBeDefined()
        expect(project.localRun?.path).toBe('local-projects/ledger-flow')
        expect(project.localRun?.commands).toContain('python -m pytest -q')
        expect(project.localRun?.commands).toContain('python -m ledger_flow demo')
        expect(project.localRun?.outputs).toContain('reports/reconcile_report.json')
        expect(project.localRun?.outputs).toContain('reports/openapi.json')
        expect(project.localRun?.note.length).toBeGreaterThan(20)
        expect(project.localRun?.note).toContain('Docker')
        expect(project.localRun?.note).toContain('PostgreSQL')
        expect(project.runnable.detail).toContain('local-projects/ledger-flow')
      } else {
        expect(project.runnable.status, project.slug).toBe('spec')
        expect(project.localRun, project.slug).toBeUndefined()
        expect(project.runnable.detail, project.slug).toContain('local-projects/project-acceptance')
      }
      expect(project.runnable.label.length, project.slug).toBeGreaterThan(0)
      expect(project.runnable.detail.length, project.slug).toBeGreaterThan(20)
      expect(project.stack.length, project.slug).toBeGreaterThanOrEqual(4)
      for (const row of project.dataModel) {
        expect(row.name.length, project.slug).toBeGreaterThan(0)
        expect(row.kind.length, project.slug).toBeGreaterThan(0)
        expect(row.example.length, project.slug).toBeGreaterThan(0)
        expect(row.purpose.length, project.slug).toBeGreaterThan(10)
      }
      for (const step of project.steps) {
        expect(step.title.length, project.slug).toBeGreaterThan(2)
        expect(step.text.length, project.slug).toBeGreaterThan(20)
        if (step.code) {
          expect(step.code.code.length, project.slug).toBeGreaterThan(20)
          expect(step.code.lang.length, project.slug).toBeGreaterThan(1)
        }
      }
      expect(findProject(project.slug)).toBe(project)
    }
    expect(findProject('missing')).toBeUndefined()
  })

  it('assigns the expected step counts to each project', () => {
    expect(projects.map((project) => project.steps.length)).toEqual([9, 7, 8, 7, 8])
  })
})

describe('Python lab data', () => {
  it('contains nine packs and 48 unique runnable tasks', () => {
    expect(pyLabPacks).toHaveLength(9)
    expect(pyLabTasks).toHaveLength(48)
    expect(pyLabPacks.map((pack) => pack.id)).toEqual([
      'basics-core',
      'functions-flow',
      'oop-protocols',
      'data-persistence',
      'concurrency-async',
      'testing-quality',
      'web-service',
      'data-analytics',
      'sql-workflow',
    ])
    expect(pyLabPacks.map((pack) => tasksForPack(pack.id).length)).toEqual([4, 4, 4, 3, 4, 3, 3, 11, 12])
    expect(new Set(pyLabTasks.map((task) => task.id)).size).toBe(pyLabTasks.length)

    for (const pack of pyLabPacks) {
      expect(pack.label, pack.id).toMatch(/^PACK \d{2}$/)
      expect(pack.title.length, pack.id).toBeGreaterThan(3)
      expect(pack.description.length, pack.id).toBeGreaterThan(20)
      expect(pack.lessonSlugs.length, pack.id).toBeGreaterThan(0)
      for (const slug of pack.lessonSlugs) {
        expect(findLesson(slug), `${pack.id} -> ${slug}`).toBeDefined()
      }
      expect(findPyLabPack(pack.id)).toBe(pack)
    }
    expect(findPyLabPack('missing')).toBeUndefined()
  })

  it('gives every task requirements, tests and links back to real lessons', () => {
    const coveredLessons = new Set<string>()
    for (const task of pyLabTasks) {
      expect(task.title.length, task.id).toBeGreaterThan(2)
      expect(task.prompt.length, task.id).toBeGreaterThan(20)
      expect(task.hint.length, task.id).toBeGreaterThan(20)
      expect(task.explanation.length, task.id).toBeGreaterThan(20)
      expect(task.requirements.length, task.id).toBeGreaterThanOrEqual(3)
      expect(task.tests.length, task.id).toBeGreaterThanOrEqual(3)
      expect(task.entry, task.id).toMatch(/^[A-Za-z_][A-Za-z0-9_]*$/)
      expect(task.starter.trim(), task.id).not.toBe(task.solution.trim())
      expect(task.minutes, task.id).toBeGreaterThan(0)
      expect(findPyLabPack(task.packId), task.id).toBeDefined()
      expect(findLesson(task.lessonSlug), task.id).toBeDefined()
      expect(findPyLabTask(task.id)).toBe(task)
      for (const test of task.tests) {
        expect(test.name.length, task.id).toBeGreaterThan(0)
        expect(test.code.length, task.id).toBeGreaterThan(10)
      }
      coveredLessons.add(task.lessonSlug)
      expect(tasksForLesson(task.lessonSlug).map((item) => item.id)).toContain(task.id)
    }
    expect(findPyLabTask('missing')).toBeUndefined()
    expect(coveredLessons.size).toBe(allLessons.length)
    expect(tasksForLesson('missing')).toEqual([])
  })
})

describe('engineering topics data', () => {
  it('contains fifteen ordered topics across six categories', () => {
    expect(engineeringTopics).toHaveLength(15)
    expect(engineeringTopics.map((topic) => topic.order)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
    ])
    expect(new Set(engineeringTopics.map((topic) => topic.slug)).size).toBe(engineeringTopics.length)
    expect(topicCategories).toEqual(['语言内功', '并发', '工程化', '数据', 'Web', '交付'])
    expect(new Set(engineeringTopics.map((topic) => topic.category))).toEqual(new Set(topicCategories))
    expect(topicSectionCount).toBe(71)
    expect(topicActionCount).toBe(75)
  })

  it('gives every topic a scene, outcomes, sections, actions, pitfalls and references', () => {
    for (const topic of engineeringTopics) {
      expect(topic.title.length, topic.slug).toBeGreaterThan(8)
      expect(topic.subtitle.length, topic.slug).toBeGreaterThan(8)
      expect(topic.summary.length, topic.slug).toBeGreaterThan(60)
      expect(topic.scenario.length, topic.slug).toBeGreaterThan(60)
      expect(topic.minutes, topic.slug).toBeGreaterThan(15)
      expect(topic.outcomes.length, topic.slug).toBeGreaterThanOrEqual(4)
      expect(topic.sections.length, topic.slug).toBeGreaterThanOrEqual(4)
      expect(topic.checklist.length, topic.slug).toBe(5)
      expect(topic.pitfalls.length, topic.slug).toBeGreaterThanOrEqual(4)
      expect(topic.references.length, topic.slug).toBeGreaterThanOrEqual(3)

      const sectionIds = new Set<string>()
      for (const section of topic.sections) {
        expect(section.id.length, topic.slug).toBeGreaterThan(2)
        expect(sectionIds.has(section.id), `${topic.slug} duplicate section ${section.id}`).toBe(false)
        sectionIds.add(section.id)
        expect(section.title.length, section.id).toBeGreaterThan(4)
        expect(section.why.length, section.id).toBeGreaterThan(30)
        expect(section.how.length, section.id).toBeGreaterThanOrEqual(2)
        expect(section.accept.length, section.id).toBeGreaterThan(15)
        for (const step of section.how) {
          expect(step.length, section.id).toBeGreaterThan(15)
        }
        if (section.code) {
          expect(section.code.code.length, section.id).toBeGreaterThan(20)
          expect(section.code.lang.length, section.id).toBeGreaterThan(1)
        }
      }

      for (const action of topic.checklist) {
        expect(action.title.length, topic.slug).toBeGreaterThan(3)
        expect(action.detail.length, topic.slug).toBeGreaterThan(15)
      }
      for (const reference of topic.references) {
        expect(reference.label.length, topic.slug).toBeGreaterThan(0)
        expect(reference.url, topic.slug).toMatch(/^https:\/\//)
      }
      for (const lessonSlug of topic.relatedLessons) {
        expect(findLesson(lessonSlug), `${topic.slug} -> ${lessonSlug}`).toBeDefined()
      }

      expect(findTopic(topic.slug)).toBe(topic)
    }
    expect(findTopic('missing')).toBeUndefined()
  })

  it('links topics in reading order', () => {
    expect(topicNeighbors(engineeringTopics[0]!.slug).previous).toBeNull()
    expect(topicNeighbors(engineeringTopics[0]!.slug).next?.slug).toBe(engineeringTopics[1]!.slug)
    expect(topicNeighbors(engineeringTopics.at(-1)!.slug).next).toBeNull()
    expect(topicNeighbors('missing')).toEqual({ previous: null, next: null })
  })

  it('maps lessons back to their related topics', () => {
    expect(topicsForLesson('python-async-patterns').map((topic) => topic.slug)).toEqual([
      'python-concurrency-model',
      'python-async-resilience',
      'python-observability',
    ])
    expect(topicsForLesson('python-mocking-boundaries')).toEqual([])
    expect(topicsForLesson('python-analytics-delivery').map((topic) => topic.slug)).toEqual([
      'python-analytics-reproducibility',
      'python-experiment-time-stats',
    ])
    expect(topicsForLesson('python-pandas-model').map((topic) => topic.slug)).toEqual([
      'python-pandas-performance',
    ])
    expect(topicsForLesson('python-missing-values-dtypes').map((topic) => topic.slug)).toEqual([
      'python-pandas-data-quality',
    ])
    expect(topicsForLesson('python-merge-validation').map((topic) => topic.slug)).toEqual([
      'python-pandas-data-quality',
    ])
    expect(topicsForLesson('python-timezone-comparisons').map((topic) => topic.slug)).toEqual([
      'python-experiment-time-stats',
    ])
    expect(topicsForLesson('python-experiments-stats').map((topic) => topic.slug)).toEqual([
      'python-experiment-time-stats',
    ])

    for (const topic of engineeringTopics) {
      for (const lessonSlug of topic.relatedLessons) {
        expect(topicsForLesson(lessonSlug), `${lessonSlug} -> ${topic.slug}`).toContain(topic)
      }
    }
  })

  it('covers the production gaps in plain searchable wording', () => {
    const text = engineeringTopics
      .flatMap((topic) => [
        topic.title,
        topic.summary,
        topic.scenario,
        ...topic.sections.flatMap((section) => [
          section.title,
          section.why,
          section.how.join(' '),
          section.accept,
        ]),
        ...topic.checklist.map((action) => `${action.title} ${action.detail}`),
        ...topic.pitfalls,
      ])
      .join(' ')
    for (const keyword of [
      'GIL',
      '错误预算',
      '幂等键',
      'SLO',
      'copy.deepcopy',
      'TaskGroup',
      'Pydantic',
      '优雅停机',
      'Copy-on-Write',
      'DuckDB',
      '质量门禁',
      'Dockerfile',
      '就绪探针',
      'STAR',
      '投递漏斗',
    ]) {
      expect(text).toContain(keyword)
    }
  })
})

describe('cheatsheet data', () => {
  it('contains seven categories with analytics expanded to sixteen entries', () => {
    expect(cheatCategories.map((category) => category.id)).toEqual([
      'basics',
      'collections',
      'functions-oop',
      'data',
      'async-testing',
      'web',
      'analytics',
    ])
    expect(cheatCategories.map((category) => category.entries.length)).toEqual([8, 8, 8, 8, 8, 8, 16])
    expect(allCheatEntries).toHaveLength(64)
    expect(cheatEntryCount).toBe(64)
    expect(new Set(allCheatEntries.map((entry) => entry.id)).size).toBe(allCheatEntries.length)
    for (const category of cheatCategories) {
      expect(category.name.length, category.id).toBeGreaterThan(1)
      expect(category.label.length, category.id).toBeGreaterThan(1)
      expect(category.description.length, category.id).toBeGreaterThan(10)
      expect(category.accent, category.id).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('gives every entry syntax, description, example and output', () => {
    for (const entry of allCheatEntries) {
      expect(entry.title.length, entry.id).toBeGreaterThan(2)
      expect(entry.syntax.length, entry.id).toBeGreaterThan(2)
      expect(entry.description.length, entry.id).toBeGreaterThan(15)
      expect(entry.example.length, entry.id).toBeGreaterThan(10)
      expect(entry.output.length, entry.id).toBeGreaterThan(0)
      expect(findCheatEntry(entry.id)).toBe(entry)
    }
    expect(findCheatEntry('missing')).toBeUndefined()
  })

  it('maps every lesson to at least one real cheat entry', () => {
    for (const lesson of allLessons) {
      const entries = cheatsForLesson(lesson.slug)
      expect(entries.length, lesson.slug).toBeGreaterThan(0)
      for (const entry of entries) {
        expect(findCheatEntry(entry.id), `${lesson.slug} -> ${entry.id}`).toBeDefined()
      }
    }
    expect(cheatsForLesson('python-sql-sqlite').map((entry) => entry.id)).toContain(
      'sqlite-transaction',
    )
    expect(cheatsForLesson('python-fastapi-contracts').map((entry) => entry.id)).toContain(
      'fastapi-route',
    )
    expect(cheatsForLesson('python-data-cleaning').map((entry) => entry.id)).toContain(
      'pandas-read-csv',
    )
    expect(cheatsForLesson('python-groupby-merge').map((entry) => entry.id)).toContain(
      'pandas-merge-validate',
    )
    expect(cheatsForLesson('python-analytics-delivery').map((entry) => entry.id)).toContain(
      'duckdb-parquet-sql',
    )
    expect(cheatsForLesson('python-sql-window-cte').map((entry) => entry.id)).toContain(
      'duckdb-window-functions',
    )
    expect(cheatsForLesson('python-cli-env').map((entry) => entry.id)).toContain('uv-commands')
    expect(cheatsForLesson('python-ci-collab').map((entry) => entry.id)).toContain('pytest-cli')
    expect(cheatsForLesson('missing')).toEqual([])
  })
})

describe('learning path data', () => {
  it('contains five ordered routes with complete overview metadata', () => {
    expect(learningPaths).toHaveLength(5)
    expect(learningPaths.map((path) => path.id)).toEqual([
      'full',
      'backend',
      'analytics',
      'quality',
      'career',
    ])
    expect(learningPaths.map((path) => path.order)).toEqual([1, 2, 3, 4, 5])
    for (const path of learningPaths) {
      expect(path.label, path.id).toContain(`ROUTE 0${path.order}`)
      expect(path.shortTitle.length, path.id).toBeGreaterThan(1)
      expect(path.title.length, path.id).toBeGreaterThan(4)
      expect(path.tagline.length, path.id).toBeGreaterThan(4)
      expect(path.description.length, path.id).toBeGreaterThan(20)
      expect(path.goal.length, path.id).toBeGreaterThan(6)
      expect(path.audience.length, path.id).toBeGreaterThan(4)
      expect(path.outcome.length, path.id).toBeGreaterThan(6)
      expect(path.skills.length, path.id).toBeGreaterThanOrEqual(4)
      expect(new Set(path.skills).size, path.id).toBe(path.skills.length)
      expect(path.accent, path.id).toMatch(/^#[0-9a-f]{6}$/i)
      expect(path.stages, path.id).toHaveLength(4)
      expect(findLearningPath(path.id), path.id).toBe(path)
    }
    expect(findLearningPath('missing')).toBeUndefined()
  })

  it('references only real content from every stage without duplicate ids', () => {
    const stageIds = new Set<string>()
    for (const path of learningPaths) {
      for (const stage of path.stages) {
        const key = `${path.id}/${stage.id}`
        expect(stage.id.length, key).toBeGreaterThan(2)
        expect(stageIds.has(stage.id), key).toBe(false)
        stageIds.add(stage.id)
        expect(stage.title.length, key).toBeGreaterThan(3)
        expect(stage.summary.length, key).toBeGreaterThan(10)
        expect(stage.deliverable.startsWith('产出：'), key).toBe(true)

        const unique = (values: string[] | undefined) => {
          const list = values ?? []
          expect(new Set(list).size, key).toBe(list.length)
          return list
        }
        const moduleIds = unique(stage.moduleIds)
        const lessonSlugs = unique(stage.lessonSlugs)
        const packIds = unique(stage.packIds)
        const topicSlugs = unique(stage.topicSlugs)
        const projectSlugs = unique(stage.projectSlugs)
        const quizSetIds = unique(stage.quizSetIds)

        for (const id of moduleIds) expect(findModule(id), `${key} module ${id}`).toBeDefined()
        for (const slug of lessonSlugs) expect(findLesson(slug), `${key} lesson ${slug}`).toBeDefined()
        for (const id of packIds) expect(findPyLabPack(id), `${key} pack ${id}`).toBeDefined()
        for (const slug of topicSlugs) expect(findTopic(slug), `${key} topic ${slug}`).toBeDefined()
        for (const slug of projectSlugs) expect(findProject(slug), `${key} project ${slug}`).toBeDefined()
        for (const id of quizSetIds) expect(findQuizSet(id), `${key} quiz ${id}`).toBeDefined()

        const resources = resolveStage(stage)
        const resourceCount =
          resources.lessons.length +
          resources.tasks.length +
          resources.topics.length +
          resources.projects.length +
          resources.quizSets.length
        expect(resourceCount, key).toBeGreaterThan(0)
        if (moduleIds.length && lessonSlugs.length) {
          const covered = new Set(
            resolveStage({ ...stage, lessonSlugs: undefined }).lessons.map((lesson) => lesson.slug),
          )
          for (const slug of lessonSlugs) {
            expect(covered.has(slug), `${key} explicit lesson ${slug} is already covered by a module`).toBe(
              false,
            )
          }
        }
      }
    }
    expect(stageIds.size).toBe(20)
  })

  it('keeps stage resources disjoint inside each route so totals are additive', () => {
    for (const path of learningPaths) {
      const seen = {
        modules: new Set<string>(),
        lessons: new Set<string>(),
        packs: new Set<string>(),
        topics: new Set<string>(),
        projects: new Set<string>(),
        quizSets: new Set<string>(),
      }
      for (const stage of path.stages) {
        const resources = resolveStage(stage)
        for (const module of resources.modules) {
          expect(seen.modules.has(module.id), `${path.id} duplicate module ${module.id}`).toBe(false)
          seen.modules.add(module.id)
        }
        for (const lesson of resources.lessons) {
          expect(seen.lessons.has(lesson.slug), `${path.id} duplicate lesson ${lesson.slug}`).toBe(false)
          seen.lessons.add(lesson.slug)
        }
        for (const pack of resources.packs) {
          expect(seen.packs.has(pack.id), `${path.id} duplicate pack ${pack.id}`).toBe(false)
          seen.packs.add(pack.id)
        }
        for (const topic of resources.topics) {
          expect(seen.topics.has(topic.slug), `${path.id} duplicate topic ${topic.slug}`).toBe(false)
          seen.topics.add(topic.slug)
        }
        for (const project of resources.projects) {
          expect(seen.projects.has(project.slug), `${path.id} duplicate project ${project.slug}`).toBe(false)
          seen.projects.add(project.slug)
        }
        for (const quizSet of resources.quizSets) {
          expect(seen.quizSets.has(quizSet.id), `${path.id} duplicate quiz ${quizSet.id}`).toBe(false)
          seen.quizSets.add(quizSet.id)
        }
      }
    }
  })

  it('makes the full route cover the whole curriculum and keeps focused routes scoped', () => {
    const full = findLearningPath('full')
    const backend = findLearningPath('backend')
    const analytics = findLearningPath('analytics')
    const quality = findLearningPath('quality')
    const career = findLearningPath('career')
    if (!full || !backend || !analytics || !quality || !career) {
      throw new Error('missing learning path')
    }

    const fullResources = resolvePath(full)
    expect(fullResources.modules.map((module) => module.id)).toEqual(courseModules.map((module) => module.id))
    expect(fullResources.lessons.map((lesson) => lesson.slug)).toEqual(allLessons.map((lesson) => lesson.slug))
    expect(fullResources.packs.map((pack) => pack.id)).toEqual(pyLabPacks.map((pack) => pack.id))
    expect(fullResources.tasks.map((task) => task.id)).toEqual(pyLabTasks.map((task) => task.id))
    expect(fullResources.topics.map((topic) => topic.slug).sort()).toEqual(
      engineeringTopics.map((topic) => topic.slug).sort(),
    )
    expect(fullResources.projects.map((project) => project.slug)).toEqual(
      projects.map((project) => project.slug),
    )
    expect(fullResources.quizSets.map((set) => set.id)).toEqual(quizSets.map((set) => set.id))

    const backendResources = resolvePath(backend)
    expect(backendResources.modules.map((module) => module.id)).toEqual([
      'basics',
      'functions',
      'oop',
      'data',
      'async',
      'testing',
      'web',
      'sql',
      'workflow',
    ])
    expect(backendResources.projects.map((project) => project.slug)).toEqual([
      'ledger-api',
      'job-queue',
      'vaultdrop',
      'pulseboard',
    ])
    expect(backendResources.lessons.some((lesson) => lesson.moduleId === 'analytics')).toBe(false)

    const analyticsResources = resolvePath(analytics)
    expect(analytics.stages[1]?.moduleIds).toEqual([])
    expect(analytics.stages[1]?.lessonSlugs).toHaveLength(5)
    expect(analytics.stages[2]?.moduleIds).toEqual([])
    expect(analytics.stages[2]?.lessonSlugs).toHaveLength(4)
    expect(analyticsResources.lessons).toHaveLength(17)
    expect(analyticsResources.lessons.filter((lesson) => lesson.moduleId === 'analytics')).toHaveLength(9)
    expect(analyticsResources.projects.map((project) => project.slug)).toEqual(['retail-analytics'])
    expect(analytics.stages.some((stage) => stage.moduleIds.includes('data'))).toBe(false)

    const qualityResources = resolvePath(quality)
    expect(qualityResources.lessons).toHaveLength(31)
    expect(qualityResources.projects.map((project) => project.slug)).toEqual([
      'retail-analytics',
      'ledger-api',
      'job-queue',
      'vaultdrop',
      'pulseboard',
    ])
    expect(qualityResources.topics).toHaveLength(12)
    expect(qualityResources.quizSets.map((set) => set.id)).toEqual([
      'basics',
      'functions',
      'oop',
      'data',
      'async',
      'testing',
      'web',
      'sql',
      'workflow',
      'mixed',
    ])

    const careerResources = resolvePath(career)
    expect(careerResources.modules.map((module) => module.id)).toEqual([
      'basics',
      'functions',
      'oop',
      'data',
      'web',
      'sql',
      'workflow',
      'async',
      'testing',
    ])
    expect(careerResources.lessons).toHaveLength(31)
    expect(careerResources.lessons.some((lesson) => lesson.moduleId === 'analytics')).toBe(false)
    expect(careerResources.packs).toHaveLength(8)
    expect(careerResources.projects.map((project) => project.slug)).toEqual([
      'ledger-api',
      'job-queue',
      'vaultdrop',
      'pulseboard',
      'retail-analytics',
    ])
    expect(careerResources.topics.map((topic) => topic.slug)).toContain('python-job-search')
    expect(careerResources.topics).toHaveLength(10)
    expect(careerResources.quizSets.map((set) => set.id)).toEqual([
      'basics',
      'functions',
      'oop',
      'data',
      'web',
      'sql',
      'workflow',
      'async',
      'testing',
      'mixed',
    ])
    expect(careerResources.quizSets.some((set) => set.id === 'analytics')).toBe(false)
  })
})

describe('search index', () => {
  it('indexes every lesson, learning path, project, topic, quiz set, practice task and cheat entry', () => {
    expect(searchIndex).toHaveLength(190)
    expect(searchIndex).toHaveLength(
      allLessons.length +
        learningPaths.length +
        projects.length +
        engineeringTopics.length +
        quizSets.length +
        (1 + pyLabTasks.length) +
        (1 + allCheatEntries.length),
    )
    expect(searchIndex.filter((item) => item.type === 'lesson')).toHaveLength(40)
    expect(searchIndex.filter((item) => item.type === 'path')).toHaveLength(5)
    expect(searchIndex.filter((item) => item.type === 'project')).toHaveLength(5)
    expect(searchIndex.filter((item) => item.type === 'topic')).toHaveLength(15)
    expect(searchIndex.filter((item) => item.type === 'quiz')).toHaveLength(11)
    expect(searchIndex.filter((item) => item.type === 'practice')).toHaveLength(49)
    expect(searchIndex.filter((item) => item.type === 'cheatsheet')).toHaveLength(65)
    expect(new Set(searchIndex.map((item) => item.href)).size).toBe(searchIndex.length)
    for (const item of searchIndex) {
      expect(item.href.startsWith('/'), item.title).toBe(true)
      expect(item.title.length, item.href).toBeGreaterThan(0)
      expect(item.subtitle.length, item.href).toBeGreaterThan(0)
      expect(item.keywords.length, item.href).toBeGreaterThan(0)
    }
  })

  it('indexes full lesson body text, including code examples and metadata', () => {
    const lesson = searchIndex.find((item) => item.href === '/learn/python-values-types')
    expect(lesson?.body).toContain('copy.deepcopy(matrix)')
    expect(lesson?.body).toContain('price = price * 0.8')
    expect(lesson?.keywords).toContain('apply_discount(order, 0.8)')
    expect(lesson?.keywords).toContain('变量不是装数据的盒子')
    expect(searchItems(searchIndex, 'copy.deepcopy(matrix)').some((item) => item.href === '/learn/python-values-types')).toBe(true)
    const [detail] = searchItemsDetailed(searchIndex, 'apply_discount(order, 0.8)')
    expect(detail?.item.href).toBe('/learn/python-values-types')
    expect(detail?.snippet).toContain('apply_discount(order, 0.8)')

    const cleaning = searchIndex.find((item) => item.href === '/learn/python-data-cleaning')
    expect(cleaning?.body).toContain('invalid_order_id')
    expect(cleaning?.body).toContain('source_row')
    expect(cleaning?.keywords).toContain('read_csv')

    const delivery = searchIndex.find((item) => item.href === '/learn/python-analytics-delivery')
    expect(delivery?.body).toContain('read_parquet')
    expect(delivery?.keywords).toContain('DuckDB')
  })

  it('indexes quiz questions, options and explanations', () => {
    const first = quizQuestions.find((question) => question.id === 'py-basics-01')
    if (!first) throw new Error('missing basics quiz question')
    const basics = searchIndex.find((item) => item.href === '/quiz/basics')
    expect(basics?.title).toBe('测验：Python 基础')
    expect(basics?.subtitle).toContain('8 题')
    expect(basics?.body).toContain(first.prompt)
    expect(basics?.body).toContain(first.explanation)
    expect(basics?.body).toContain(first.options[0]!.text)
    expect(searchItems(searchIndex, 'b = a 没有复制列表').some((item) => item.href === '/quiz/basics')).toBe(true)

    const mixed = searchIndex.find((item) => item.href === '/quiz/mixed')
    const webQuestion = quizQuestions.find((question) => question.moduleId === 'web')
    const analyticsQuestion = quizQuestions.find((question) => question.moduleId === 'analytics')
    if (!webQuestion) throw new Error('missing web quiz question')
    if (!analyticsQuestion) throw new Error('missing analytics quiz question')
    expect(mixed?.title).toBe('测验：综合挑战')
    expect(mixed?.subtitle).toContain('30 题')
    expect(mixed?.body).toContain(webQuestion.prompt)
    expect(mixed?.body).toContain(webQuestion.explanation)
    expect(mixed?.body).toContain(analyticsQuestion.prompt)
    expect(mixed?.body).toContain(analyticsQuestion.explanation)

    const analytics = searchIndex.find((item) => item.href === '/quiz/analytics')
    expect(analytics?.title).toBe('测验：数据分析与可复现交付')
    expect(analytics?.subtitle).toContain('16 题')
    expect(analytics?.body).toContain(analyticsQuestion.explanation)

    const sqlQuiz = searchIndex.find((item) => item.href === '/quiz/sql')
    expect(sqlQuiz?.title).toBe('测验：SQL、建模与迁移')
    expect(sqlQuiz?.subtitle).toContain('12 题')
    expect(sqlQuiz?.body).toContain('DENSE_RANK')
    const workflowQuiz = searchIndex.find((item) => item.href === '/quiz/workflow')
    expect(workflowQuiz?.title).toBe('测验：工程协作与 CI')
    expect(workflowQuiz?.subtitle).toContain('12 题')
    expect(workflowQuiz?.body).toContain('pull_request_target')
  })

  it('makes engineering topics and projects searchable by section, code and checklist', () => {
    const objectModel = searchIndex.find((item) => item.href === '/topics/python-object-model')
    expect(objectModel?.title).toBe('工程专题：Python 对象模型：可变性、身份与协议')
    expect(objectModel?.body).toContain('copy.deepcopy(config)')
    expect(objectModel?.keywords).toContain('语言内功')

    const gil = searchItemsDetailed(searchIndex, '的真面目')
    const hit = gil.find((result) => result.item.href === '/topics/python-concurrency-model')
    expect(hit).toBeDefined()
    expect(hit?.snippet).toContain('GIL 的真面目')

    const ledger = searchIndex.find((item) => item.href === '/projects/ledger-api')
    expect(ledger?.title).toContain('LedgerFlow')
    expect(ledger?.body).toContain('account_balances')
    expect(ledger?.keywords).toContain('FastAPI')
    expect(ledger?.body).toContain('python -m ledger_flow demo')
    expect(ledger?.keywords).toContain('local-projects/ledger-flow')
    expect(searchItems(searchIndex, 'account_balances').some((item) => item.href === '/projects/ledger-api')).toBe(true)
    expect(searchItems(searchIndex, 'ledger_flow demo').some((item) => item.href === '/projects/ledger-api')).toBe(true)

    const dockerTopic = searchIndex.find((item) => item.href === '/topics/python-docker-deployment')
    expect(dockerTopic?.title).toContain('Docker 与生产部署')
    expect(dockerTopic?.body).toContain('redact_config')
    const jobTopic = searchIndex.find((item) => item.href === '/topics/python-job-search')
    expect(jobTopic?.title).toContain('Python 求职冲刺')
    expect(jobTopic?.body).toContain('funnel_rates')

    const retail = searchIndex.find((item) => item.href === '/projects/retail-analytics')
    expect(retail?.title).toContain('RetailPulse')
    expect(retail?.body).toContain('python -m retail_analytics run')
    expect(retail?.keywords).toContain('local-projects/retail-analytics')
    expect(retail?.keywords).toContain('pandas')
    expect(retail?.keywords).toContain('DuckDB')
    expect(searchItems(searchIndex, 'retail_analytics run').some((item) => item.href === '/projects/retail-analytics')).toBe(true)

    const reproducibility = searchIndex.find(
      (item) => item.href === '/topics/python-analytics-reproducibility',
    )
    expect(reproducibility?.title).toBe('工程专题：数据分析可复现交付：口径契约、质量门禁与独立复算')
    expect(reproducibility?.body).toContain('duckdb_matches_pandas')
    expect(reproducibility?.keywords).toContain('可复现交付：matplotlib、Parquet 与 DuckDB 复算')

    const performance = searchIndex.find((item) => item.href === '/topics/python-pandas-performance')
    expect(performance?.title).toContain('pandas 性能与内存')
    expect(performance?.body).toContain('read_parquet')
  })

  it('makes the Python practice lab and its runnable tasks searchable', () => {
    const overview = searchIndex.find((item) => item.href === '/practice')
    expect(overview?.type).toBe('practice')
    expect(overview?.title).toContain('Python 练习场')
    expect(overview?.subtitle).toBe('9 个题包 · 48 道任务 · 覆盖 40 节课程')
    expect(overview?.keywords).toContain('Pyodide')
    expect(searchItems(searchIndex, 'Pyodide').some((item) => item.href === '/practice')).toBe(true)

    const inspect = searchIndex.find((item) => item.href === '/practice?task=inspect-value')
    expect(inspect?.title).toBe('Python 练习：先判断类型与可变性')
    expect(inspect?.subtitle).toContain('PACK 01 对象、文本与容器')
    expect(inspect?.subtitle).toContain('变量、对象与类型')
    expect(inspect?.body).toContain('inspect_value')
    expect(inspect?.keywords).toContain('isinstance(value, bool)')
    expect(searchItems(searchIndex, 'inspect_value').some((item) => item.href === '/practice?task=inspect-value')).toBe(true)

    for (const task of pyLabTasks) {
      expect(searchIndex.some((item) => item.href === `/practice?task=${task.id}`), task.id).toBe(true)
    }
  })

  it('makes the cheatsheet and every entry searchable by title, syntax and example', () => {
    const overview = searchIndex.find((item) => item.href === '/cheatsheet')
    expect(overview?.type).toBe('cheatsheet')
    expect(overview?.title).toBe('Python 语法速查表：按分类查写法')
    expect(overview?.subtitle).toBe('7 个分类 · 64 条可复制示例')
    expect(overview?.keywords).toContain('cheatsheet')

    const unpacking = searchIndex.find((item) => item.href === '/cheatsheet?q=%E8%A7%A3%E5%8C%85%E4%B8%8E%E6%98%9F%E5%8F%B7%E6%94%B6%E9%9B%86')
    expect(unpacking?.title).toBe('解包与星号收集')
    expect(unpacking?.subtitle).toContain('基础语法')
    expect(searchItems(searchIndex, '解包与星号收集')[0]?.href).toBe(
      `/cheatsheet?q=${encodeURIComponent('解包与星号收集')}`,
    )

    const sqlite = findCheatEntry('sqlite-transaction')
    if (!sqlite) throw new Error('missing sqlite cheat entry')
    expect(
      searchItems(searchIndex, 'BEGIN IMMEDIATE').some(
        (item) => item.href === `/cheatsheet?q=${encodeURIComponent(sqlite.title)}`,
      ),
    ).toBe(true)

    const duckdb = findCheatEntry('duckdb-parquet-sql')
    if (!duckdb) throw new Error('missing duckdb cheat entry')
    expect(
      searchItems(searchIndex, 'read_parquet').some(
        (item) => item.href === `/cheatsheet?q=${encodeURIComponent(duckdb.title)}`,
      ),
    ).toBe(true)
    expect(duckdb.output).toContain('15000')
    for (const entry of allCheatEntries) {
      expect(
        searchIndex.some((item) => item.href === `/cheatsheet?q=${encodeURIComponent(entry.title)}`),
        entry.id,
      ).toBe(true)
    }
  })

  it('makes learning paths searchable by goal, stage, deliverable and skills', () => {
    const analytics = searchIndex.find((item) => item.href === '/paths?path=analytics')
    expect(analytics?.type).toBe('path')
    expect(analytics?.title).toBe('学习路线：数据分析 · 从清洗、口径到可复现交付')
    expect(analytics?.subtitle).toContain('4 个阶段')
    expect(analytics?.body).toContain('pandas 清洗、分组与时间序列')
    expect(analytics?.body).toContain('RetailPulse 报告')
    expect(analytics?.keywords).toContain('数据分析')
    expect(
      searchItems(searchIndex, 'DuckDB 独立复算').some((item) => item.href === '/paths?path=analytics'),
    ).toBe(true)

    const backend = searchIndex.find((item) => item.href === '/paths?path=backend')
    expect(backend?.title).toBe('学习路线：后端服务 · 把接口、异步与交付练成主线')
    expect(backend?.keywords).toContain('后台服务')
    expect(backend?.body).toContain('服务项目作品集')
    expect(searchItems(searchIndex, '后台服务').some((item) => item.href === '/paths?path=backend')).toBe(true)

    const career = searchIndex.find((item) => item.href === '/paths?path=career')
    expect(career?.type).toBe('path')
    expect(career?.title).toBe('学习路线：就业冲刺 · 从语法底座到可投递的作品集')
    expect(career?.body).toContain('求职冲刺专题')
    expect(career?.keywords).toContain('作品集与面试表达')
    expect(
      searchItems(searchIndex, '可投递的作品集').some((item) => item.href === '/paths?path=career'),
    ).toBe(true)

    for (const path of learningPaths) {
      expect(
        searchIndex.some((item) => item.href === `/paths?path=${path.id}` && item.type === 'path'),
        path.id,
      ).toBe(true)
    }
  })
})
