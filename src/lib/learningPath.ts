import type {
  CourseModule,
  LearningPath,
  LearningPathStage,
  Lesson,
  Project,
  PyLabPack,
  PyLabTask,
  QuizSet,
  Topic,
} from '@/types/content'
import { courseModules, findLesson } from '@/data/courses'
import { learningPaths } from '@/data/learningPaths'
import { findProject } from '@/data/projects'
import { findTopic } from '@/data/topics'
import { quizSets } from '@/data/quizzes'
import { findPyLabPack, tasksForPack } from '@/data/pyLabs'
import type { ProgressState } from './progress'

export const LEARNING_PATH_STORAGE_KEY = 'python-learning-center-learning-path-v1'
export const DEFAULT_LEARNING_PATH_ID: LearningPath['id'] = learningPaths[0]?.id ?? 'full'
const QUIZ_PASS_RATIO = 0.8
const PROJECT_STEP_MINUTES = 20
const QUIZ_MINUTES = 6

export function isLearningPathId(value: unknown): value is LearningPath['id'] {
  return typeof value === 'string' && learningPaths.some((path) => path.id === value)
}

/** 把任意输入（查询参数、旧存储值）归一化为合法路线 id；无法识别时返回 null。 */
export function normalizeLearningPathId(value: unknown): LearningPath['id'] | null {
  return isLearningPathId(value) ? value : null
}

export function readSelectedLearningPath(
  fallback: LearningPath['id'] = DEFAULT_LEARNING_PATH_ID,
): LearningPath['id'] {
  try {
    if (typeof localStorage === 'undefined') return fallback
    const raw = localStorage.getItem(LEARNING_PATH_STORAGE_KEY)
    return isLearningPathId(raw) ? raw : fallback
  } catch {
    return fallback
  }
}

export function storeSelectedLearningPath(id: LearningPath['id']): void {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(LEARNING_PATH_STORAGE_KEY, id)
  } catch {
    // 本地存储不可用时仍保留当前会话内的选择。
  }
}

export interface PathResources {
  modules: CourseModule[]
  lessons: Lesson[]
  packs: PyLabPack[]
  tasks: PyLabTask[]
  topics: Topic[]
  projects: Project[]
  quizSets: QuizSet[]
}

function pushUnique<T>(list: T[], seen: Set<string>, key: string, item: T | undefined): void {
  if (!item || seen.has(key)) return
  seen.add(key)
  list.push(item)
}

function buildResources(
  resolve: (stage: LearningPathStage) => Partial<PathResources>,
  stages: readonly LearningPathStage[],
): PathResources {
  const resources: PathResources = {
    modules: [],
    lessons: [],
    packs: [],
    tasks: [],
    topics: [],
    projects: [],
    quizSets: [],
  }
  const seen = {
    modules: new Set<string>(),
    lessons: new Set<string>(),
    packs: new Set<string>(),
    tasks: new Set<string>(),
    topics: new Set<string>(),
    projects: new Set<string>(),
    quizSets: new Set<string>(),
  }
  for (const stage of stages) {
    const part = resolve(stage)
    for (const item of part.modules ?? []) pushUnique(resources.modules, seen.modules, item.id, item)
    for (const item of part.lessons ?? []) {
      pushUnique(resources.lessons, seen.lessons, item.slug, item)
    }
    for (const item of part.packs ?? []) pushUnique(resources.packs, seen.packs, item.id, item)
    for (const item of part.tasks ?? []) pushUnique(resources.tasks, seen.tasks, item.id, item)
    for (const item of part.topics ?? []) pushUnique(resources.topics, seen.topics, item.slug, item)
    for (const item of part.projects ?? []) {
      pushUnique(resources.projects, seen.projects, item.slug, item)
    }
    for (const item of part.quizSets ?? []) {
      pushUnique(resources.quizSets, seen.quizSets, item.id, item)
    }
  }
  return resources
}

/** 解析单个阶段引用的真实内容；引用不存在的 id 会被忽略，数据完整性由内容测试保证。 */
export function resolveStage(stage: LearningPathStage): PathResources {
  const modules = stage.moduleIds
    .map((id) => courseModules.find((module) => module.id === id))
    .filter((module): module is CourseModule => Boolean(module))
  const lessons: Lesson[] = []
  const seenLessons = new Set<string>()
  for (const module of modules) {
    for (const lesson of module.lessons) pushUnique(lessons, seenLessons, lesson.slug, lesson)
  }
  for (const slug of stage.lessonSlugs ?? []) {
    pushUnique(lessons, seenLessons, slug, findLesson(slug))
  }
  const packs = (stage.packIds ?? [])
    .map((id) => findPyLabPack(id))
    .filter((pack): pack is PyLabPack => Boolean(pack))
  const tasks: PyLabTask[] = []
  const seenTasks = new Set<string>()
  for (const pack of packs) {
    for (const task of tasksForPack(pack.id)) pushUnique(tasks, seenTasks, task.id, task)
  }
  const topics = (stage.topicSlugs ?? [])
    .map((slug) => findTopic(slug))
    .filter((topic): topic is Topic => Boolean(topic))
  const projects = (stage.projectSlugs ?? [])
    .map((slug) => findProject(slug))
    .filter((project): project is Project => Boolean(project))
  const quizSetList = stage.quizSetIds
    .map((id) => quizSets.find((set) => set.id === id))
    .filter((set): set is QuizSet => Boolean(set))
  return {
    modules,
    lessons,
    packs,
    tasks,
    topics,
    projects,
    quizSets: quizSetList,
  }
}

/** 解析整条路线引用的全部内容（按阶段顺序去重）。 */
export function resolvePath(path: LearningPath): PathResources {
  return buildResources((stage) => resolveStage(stage), path.stages)
}

export function moduleShortTitle(module: CourseModule): string {
  return module.title.split('：')[0] ?? module.title
}

export function moduleMinutes(module: CourseModule): number {
  return module.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0)
}

export type PathStepKind = 'lesson' | 'lab' | 'topic' | 'project' | 'quiz'

export interface PathNextStep {
  kind: PathStepKind
  kindLabel: string
  title: string
  href: string
  minutes: number
  stageId: string
  stageTitle: string
  stageIndex: number
}

export interface PathCategoryStats {
  done: number
  total: number
}

export interface PathStageSummary {
  stage: LearningPathStage
  stageIndex: number
  resources: PathResources
  done: number
  total: number
  percent: number
  started: boolean
  complete: boolean
  minutes: number
  lessons: PathCategoryStats
  labs: PathCategoryStats
  topics: PathCategoryStats
  projects: PathCategoryStats
  quizzes: PathCategoryStats
  nextStep: PathNextStep | null
}

export interface LearningPathSummary {
  path: LearningPath
  done: number
  total: number
  percent: number
  minutes: number
  hours: number
  lessons: PathCategoryStats
  labs: PathCategoryStats
  topics: PathCategoryStats
  projects: PathCategoryStats
  quizzes: PathCategoryStats
  stages: PathStageSummary[]
  nextStep: PathNextStep | null
}

function percentOf(done: number, total: number): number {
  return total === 0 ? 0 : Math.round((done / total) * 100)
}

export function isLessonDone(state: ProgressState, slug: string): boolean {
  return (state.completedLessons ?? []).includes(slug)
}

export function isLabDone(state: ProgressState, taskId: string): boolean {
  return (state.pyLabs ?? []).includes(taskId)
}

/** 任意一次测验达到 80% 及格线即视为该题组通过；错题重练不计入测验历史。 */
export function isQuizPassed(state: ProgressState, setId: string): boolean {
  return (state.quizAttempts ?? []).some(
    (attempt) =>
      attempt.setId === setId &&
      attempt.total > 0 &&
      attempt.score / attempt.total >= QUIZ_PASS_RATIO,
  )
}

function topicSelection(topic: Topic, state: ProgressState): Set<number> {
  const actionCount = topic.checklist.length
  return new Set(
    (state.topics?.[topic.slug] ?? []).filter(
      (index) => Number.isInteger(index) && index >= 0 && index < actionCount,
    ),
  )
}

function projectSelection(project: Project, state: ProgressState): Set<number> {
  const stepCount = project.steps.length
  return new Set(
    (state.projectSteps?.[project.slug] ?? []).filter(
      (index) => Number.isInteger(index) && index >= 0 && index < stepCount,
    ),
  )
}

export function isTopicDone(state: ProgressState, topic: Topic): boolean {
  return topic.checklist.length > 0 && topicSelection(topic, state).size === topic.checklist.length
}

export function isProjectDone(state: ProgressState, project: Project): boolean {
  return project.steps.length > 0 && projectSelection(project, state).size === project.steps.length
}

export function isModuleDone(state: ProgressState, module: CourseModule): boolean {
  return module.lessons.length > 0 && module.lessons.every((lesson) => isLessonDone(state, lesson.slug))
}

export function isPackDone(state: ProgressState, pack: PyLabPack, tasks: readonly PyLabTask[]): boolean {
  const scoped = tasks.filter((task) => task.packId === pack.id)
  return scoped.length > 0 && scoped.every((task) => isLabDone(state, task.id))
}

/** 计算单个阶段进度与“下一项未完成内容”。 */
export function summarizeStage(
  stage: LearningPathStage,
  state: ProgressState,
  stageIndex = 0,
): PathStageSummary {
  const resources = resolveStage(stage)
  const steps: PathNextStep[] = []
  let done = 0
  let total = 0
  let minutes = 0

  const lessons = { done: 0, total: resources.lessons.length }
  for (const lesson of resources.lessons) {
    minutes += lesson.minutes
    total += 1
    if (isLessonDone(state, lesson.slug)) {
      done += 1
      lessons.done += 1
    } else {
      steps.push({
        kind: 'lesson',
        kindLabel: '课程',
        title: lesson.title,
        href: `/learn/${lesson.slug}`,
        minutes: lesson.minutes,
        stageId: stage.id,
        stageTitle: stage.title,
        stageIndex,
      })
    }
  }

  const labs = { done: 0, total: resources.tasks.length }
  for (const task of resources.tasks) {
    minutes += task.minutes
    total += 1
    if (isLabDone(state, task.id)) {
      done += 1
      labs.done += 1
    } else {
      steps.push({
        kind: 'lab',
        kindLabel: '练习场',
        title: task.title,
        href: `/practice?task=${task.id}`,
        minutes: task.minutes,
        stageId: stage.id,
        stageTitle: stage.title,
        stageIndex,
      })
    }
  }

  const topics = { done: 0, total: 0 }
  for (const topic of resources.topics) {
    const selected = topicSelection(topic, state)
    const actionCount = topic.checklist.length
    minutes += topic.minutes
    done += selected.size
    topics.done += selected.size
    total += actionCount
    topics.total += actionCount
    if (selected.size < actionCount) {
      steps.push({
        kind: 'topic',
        kindLabel: '工程专题',
        title: topic.title,
        href: `/topics/${topic.slug}`,
        minutes: topic.minutes,
        stageId: stage.id,
        stageTitle: stage.title,
        stageIndex,
      })
    }
  }

  const projects = { done: 0, total: 0 }
  for (const project of resources.projects) {
    const selected = projectSelection(project, state)
    const stepCount = project.steps.length
    minutes += stepCount * PROJECT_STEP_MINUTES
    done += selected.size
    projects.done += selected.size
    total += stepCount
    projects.total += stepCount
    if (selected.size < stepCount) {
      steps.push({
        kind: 'project',
        kindLabel: '项目实战',
        title: project.title,
        href: `/projects/${project.slug}`,
        minutes: stepCount * PROJECT_STEP_MINUTES,
        stageId: stage.id,
        stageTitle: stage.title,
        stageIndex,
      })
    }
  }

  const quizzes = { done: 0, total: resources.quizSets.length }
  for (const set of resources.quizSets) {
    minutes += QUIZ_MINUTES
    total += 1
    if (isQuizPassed(state, set.id)) {
      done += 1
      quizzes.done += 1
    } else {
      steps.push({
        kind: 'quiz',
        kindLabel: '测验',
        title: set.title,
        href: `/quiz/${set.id}`,
        minutes: QUIZ_MINUTES,
        stageId: stage.id,
        stageTitle: stage.title,
        stageIndex,
      })
    }
  }

  return {
    stage,
    stageIndex,
    resources,
    done,
    total,
    percent: percentOf(done, total),
    started: done > 0,
    complete: total > 0 && done === total,
    minutes,
    lessons,
    labs,
    topics,
    projects,
    quizzes,
    nextStep: steps[0] ?? null,
  }
}

/** 计算整条路线进度：汇总各阶段，并给出当前最该继续的一项。 */
export function summarizePath(path: LearningPath, state: ProgressState): LearningPathSummary {
  const stages = path.stages.map((stage, index) => summarizeStage(stage, state, index))
  const aggregate = (pick: (stage: PathStageSummary) => PathCategoryStats): PathCategoryStats => ({
    done: stages.reduce((sum, stage) => sum + pick(stage).done, 0),
    total: stages.reduce((sum, stage) => sum + pick(stage).total, 0),
  })
  const done = stages.reduce((sum, stage) => sum + stage.done, 0)
  const total = stages.reduce((sum, stage) => sum + stage.total, 0)
  const minutes = stages.reduce((sum, stage) => sum + stage.minutes, 0)
  return {
    path,
    done,
    total,
    percent: percentOf(done, total),
    minutes,
    hours: Math.max(1, Math.round(minutes / 60)),
    lessons: aggregate((stage) => stage.lessons),
    labs: aggregate((stage) => stage.labs),
    topics: aggregate((stage) => stage.topics),
    projects: aggregate((stage) => stage.projects),
    quizzes: aggregate((stage) => stage.quizzes),
    stages,
    nextStep: stages.find((stage) => stage.nextStep)?.nextStep ?? null,
  }
}
