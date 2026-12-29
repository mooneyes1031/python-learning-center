import type { SearchItem } from '@/types/content'
import { allLessons, courseModules } from '@/data/courses'
import { projects } from '@/data/projects'
import { engineeringTopics } from '@/data/topics'
import { quizQuestions, quizSets } from '@/data/quizzes'
import { pyLabPacks, pyLabTasks } from '@/data/pyLabs'
import { allCheatEntries, cheatCategories, cheatEntryCount } from '@/data/cheatsheet'
import { learningPaths } from '@/data/learningPaths'
import { lessonBodyText } from '@/lib/lessonText'

const moduleName = new Map(courseModules.map((module) => [module.id, module.title]))
const lessonName = new Map(allLessons.map((lesson) => [lesson.slug, lesson.title]))
const labPackMap = new Map(pyLabPacks.map((pack) => [pack.id, pack]))
const labLessonCount = new Set(pyLabTasks.map((task) => task.lessonSlug)).size

export const searchIndex: SearchItem[] = [
  ...allLessons.map((lesson) => ({
    type: 'lesson' as const,
    title: lesson.title,
    subtitle: `${moduleName.get(lesson.moduleId) ?? '课程'} · ${
      lesson.minutes + (lesson.deepDive?.extraMinutes ?? 0)
    } 分钟 · ${lesson.level}`,
    href: `/learn/${lesson.slug}`,
    body: lessonBodyText(lesson),
    keywords: [
      lesson.summary,
      lesson.tags.join(' '),
      lesson.objectives.join(' '),
      `${lesson.context.scene} ${lesson.context.why} ${lesson.context.where} ${lesson.context.role}`,
      `${lesson.plain.oneLiner} ${lesson.plain.analogy} ${lesson.plain.misconception}`,
      lesson.deepDive?.scenario ?? '',
      (lesson.deepDive?.troubleshooting ?? [])
        .map((row) => `${row.symptom} ${row.likelyCause} ${row.action} ${row.plain ?? ''}`)
        .join(' '),
      (lesson.deepDive?.checklist ?? []).map((item) => `${item.text} ${item.note ?? ''}`).join(' '),
      lesson.exercise.question,
      lesson.exercise.hint,
      lesson.exercise.answer,
      (lesson.deepDive?.exercises ?? [])
        .map((exercise) => `${exercise.question} ${exercise.hint} ${exercise.answer}`)
        .join(' '),
    ].join(' '),
  })),
  ...projects.map((project) => ({
    type: 'project' as const,
    title: project.title,
    subtitle: `${project.duration} · ${project.stack.join(' / ')}`,
    href: `/projects/${project.slug}`,
    body: [
      project.summary,
      project.outcomes.join(' '),
      project.architecture.join(' '),
      project.steps
        .map((step) => `${step.title} ${step.text} ${step.code?.title ?? ''} ${step.code?.code ?? ''}`)
        .join(' '),
      project.localRun
        ? `${project.localRun.path} ${project.localRun.commands} ${project.localRun.outputs.join(' ')} ${project.localRun.note}`
        : '',
      project.checklist.join(' '),
      project.pitfalls.join(' '),
      project.extensions.join(' '),
    ].join(' '),
    keywords: [
      project.stack.join(' '),
      project.runnable.label,
      project.runnable.detail,
      project.localRun ? `本地运行 local run ${project.localRun.path}` : '',
      project.dataModel.map((row) => `${row.name} ${row.kind} ${row.purpose}`).join(' '),
    ].join(' '),
  })),
  ...engineeringTopics.map((topic) => ({
    type: 'topic' as const,
    title: `工程专题：${topic.title}`,
    subtitle: `${topic.category} · ${topic.minutes} 分钟 · ${topic.sections.length} 个分节`,
    href: `/topics/${topic.slug}`,
    body: [
      topic.summary,
      topic.scenario,
      topic.outcomes.join(' '),
      topic.sections
        .map(
          (section) =>
            `${section.title} ${section.why} ${section.how.join(' ')} ${section.accept} ${
              section.code ? `${section.code.title ?? ''} ${section.code.code}` : ''
            }`,
        )
        .join(' '),
      topic.checklist.map((action) => `${action.title} ${action.detail}`).join(' '),
      topic.pitfalls.join(' '),
    ].join(' '),
    keywords: [
      topic.category,
      topic.subtitle,
      topic.level,
      ...topic.relatedLessons.map((slug) => lessonName.get(slug) ?? slug),
    ].join(' '),
  })),
  ...learningPaths.map((path) => ({
    type: 'path' as const,
    title: `学习路线：${path.shortTitle} · ${path.title}`,
    subtitle: `${path.stages.length} 个阶段 · ${path.tagline} · ${path.outcome}`,
    href: `/paths?path=${path.id}`,
    body: [
      path.description,
      path.tagline,
      path.goal,
      path.audience,
      path.outcome,
      path.skills.join(' '),
      path.stages
        .map(
          (stage) =>
            `${stage.title} ${stage.summary} ${stage.deliverable} ${stage.moduleIds.join(' ')} ${
              stage.lessonSlugs?.join(' ') ?? ''
            } ${stage.packIds?.join(' ') ?? ''} ${stage.topicSlugs?.join(' ') ?? ''} ${
              stage.projectSlugs?.join(' ') ?? ''
            } ${stage.quizSetIds.join(' ')}`,
        )
        .join(' '),
    ].join(' '),
    keywords: [
      '学习路线',
      '学习路线图',
      'learning path',
      path.label,
      path.shortTitle,
      path.goal,
      path.audience,
      path.outcome,
      ...path.skills,
    ].join(' '),
  })),
  ...quizSets.map((set) => {
    const pool = quizQuestions.filter((question) => set.moduleIds.includes(question.moduleId))
    const modules = set.moduleIds.map((id) => moduleName.get(id) ?? id).join(' · ')
    return {
      type: 'quiz' as const,
      title: `测验：${set.title}`,
      subtitle: `${set.count} 题 · ${set.level} · ${modules}`,
      href: `/quiz/${set.id}`,
      body: pool
        .map(
          (question) =>
            `${question.prompt} ${question.code ?? ''} ${question.options
              .map((option) => option.text)
              .join(' ')} ${question.explanation}`,
        )
        .join(' '),
      keywords: `${set.title} ${set.description} ${modules}`,
    }
  }),
  {
    type: 'practice',
    title: 'Python 练习场：浏览器内运行的 Python 任务',
    subtitle: `${pyLabPacks.length} 个题包 · ${pyLabTasks.length} 道任务 · 覆盖 ${labLessonCount} 节课程`,
    href: '/practice',
    body: pyLabPacks.map((pack) => `${pack.label} ${pack.title} ${pack.description}`).join(' '),
    keywords: [
      'Python 练习场',
      'Pyodide',
      '浏览器运行 Python',
      'Web Worker',
      '参考答案',
      '测试全绿',
      ...pyLabPacks.map(
        (pack) =>
          `${pack.label} ${pack.title} ${pack.description} ${pack.lessonSlugs
            .map((slug) => lessonName.get(slug) ?? slug)
            .join(' ')}`,
      ),
    ].join(' '),
  },
  ...pyLabTasks.map((task) => {
    const pack = labPackMap.get(task.packId)
    return {
      type: 'practice' as const,
      title: `Python 练习：${task.title}`,
      subtitle: `${pack?.label ?? task.packId} ${pack?.title ?? ''} · ${
        lessonName.get(task.lessonSlug) ?? task.lessonSlug
      } · ${task.level} · ${task.minutes} 分钟`,
      href: `/practice?task=${task.id}`,
      body: `${task.prompt} ${task.requirements.join(' ')}`,
      keywords: [
        task.entry,
        task.hint,
        task.explanation,
        task.starter,
        task.solution,
        task.tests.map((test) => `${test.name} ${test.code}`).join(' '),
      ].join(' '),
    }
  }),
  {
    type: 'cheatsheet',
    title: 'Python 语法速查表：按分类查写法',
    subtitle: `${cheatCategories.length} 个分类 · ${cheatEntryCount} 条可复制示例`,
    href: '/cheatsheet',
    body: cheatCategories.map((category) => `${category.label} ${category.name} ${category.description}`).join(' '),
    keywords: [
      'Python 速查',
      '语法速查表',
      'cheatsheet',
      ...allCheatEntries.map((entry) => entry.title),
    ].join(' '),
  },
  ...cheatCategories.flatMap((category) =>
    category.entries.map((entry) => ({
      type: 'cheatsheet' as const,
      title: entry.title,
      subtitle: `${category.name} · ${entry.syntax.split('\n')[0]}`,
      href: `/cheatsheet?q=${encodeURIComponent(entry.title)}`,
      body: `${entry.description} ${entry.example} ${entry.output}`,
      keywords: `${entry.id} ${category.name} ${entry.syntax} 速查表`,
    })),
  ),
]
