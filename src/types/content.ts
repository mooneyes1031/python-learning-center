export type Level = '入门' | '进阶' | '实战'

export type BlockTone = 'tip' | 'warn' | 'info'

export interface CodeSnippet {
  lang: string
  title?: string
  code: string
}

export interface PlainTerm {
  term: string
  meaning: string
}

export type Block =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'list'; items: string[]; ordered?: boolean }
  | { type: 'code'; snippet: CodeSnippet }
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'callout'; tone: BlockTone; title: string; text: string }
  | { type: 'steps'; items: Array<{ title: string; text: string }> }
  | { type: 'quote'; text: string; by?: string }
  | { type: 'plain'; focus: string; text: string; terms: PlainTerm[]; example: string }

export interface LessonExercise {
  question: string
  hint: string
  answer: string
}

export interface TroubleshootingRow {
  symptom: string
  likelyCause: string
  action: string
  plain?: string
}

export interface ChecklistItem {
  text: string
  note?: string
}

export interface LessonDeepDive {
  extraMinutes: number
  scenario: string
  troubleshooting: TroubleshootingRow[]
  checklist: ChecklistItem[]
  exercises: LessonExercise[]
  references: Array<{ label: string; url: string }>
}

export interface LessonContext {
  /** 一个真实会遇到的场景 */
  scene: string
  /** 为什么值得学 */
  why: string
  /** 一般在什么地方使用 */
  where: string
  /** 在整条系统链路里承担什么职责 */
  role: string
}

export interface LessonPlainTalk {
  /** 用一句不含术语的话说清这一节讲什么 */
  oneLiner: string
  /** 一个日常类比 */
  analogy: string
  /** 初学者最常见的误解与正确理解 */
  misconception: string
}

export interface Lesson {
  slug: string
  moduleId: string
  order: number
  title: string
  summary: string
  minutes: number
  level: Level
  tags: string[]
  objectives: string[]
  context: LessonContext
  plain: LessonPlainTalk
  blocks: Block[]
  exercise: LessonExercise
  deepDive: LessonDeepDive
}

export interface CourseModule {
  id: string
  order: number
  label: string
  title: string
  description: string
  accent: string
  lessons: Lesson[]
}

export interface QuizOption {
  id: string
  text: string
}

export interface QuizQuestion {
  id: string
  moduleId: string
  type: 'single' | 'multiple'
  difficulty: Level
  prompt: string
  /** 代码片段语言，省略时按 python 处理 */
  lang?: string
  code?: string
  options: QuizOption[]
  correct: string[]
  explanation: string
}

export interface QuizSet {
  id: string
  title: string
  description: string
  moduleIds: string[]
  count: number
  level: Level
  accent: string
}

export interface QuizAttempt {
  setId: string
  score: number
  total: number
  at: string
}

export interface QuizReviewRecord {
  questionId: string
  setId: string
  wrongAt: string
  attempts: number
}

export interface DataModelRow {
  name: string
  kind: string
  example: string
  purpose: string
}

export interface ProjectStep {
  title: string
  text: string
  code?: CodeSnippet
}

export interface ProjectRunnable {
  status: 'ready' | 'spec'
  label: string
  detail: string
}

export interface ProjectLocalRun {
  /** 相对仓库根目录的项目路径 */
  path: string
  /** 在项目目录下依次执行的命令，按行展示 */
  commands: string
  /** 运行后会生成的关键产物 */
  outputs: string[]
  /** 本地运行说明或边界提示 */
  note: string
}

export interface Project {
  slug: string
  title: string
  subtitle: string
  level: Level
  duration: string
  stack: string[]
  runnable: ProjectRunnable
  /** 可选：真实可下载/可运行的本地项目说明 */
  localRun?: ProjectLocalRun
  summary: string
  outcomes: string[]
  architecture: string[]
  dataModel: DataModelRow[]
  steps: ProjectStep[]
  checklist: string[]
  pitfalls: string[]
  extensions: string[]
}

export type TopicCategory = '语言内功' | '并发' | '工程化' | '数据' | 'Web' | '交付'

export interface TopicSection {
  id: string
  title: string
  why: string
  how: string[]
  accept: string
  code?: CodeSnippet
}

export interface TopicAction {
  title: string
  detail: string
}

export interface Topic {
  slug: string
  order: number
  category: TopicCategory
  title: string
  subtitle: string
  level: Level
  minutes: number
  summary: string
  scenario: string
  outcomes: string[]
  sections: TopicSection[]
  checklist: TopicAction[]
  pitfalls: string[]
  references: Array<{ label: string; url: string }>
  relatedLessons: string[]
}

export interface CheatEntry {
  id: string
  title: string
  syntax: string
  description: string
  example: string
  output: string
  /** 示例代码语言；默认 python，CLI 命令类条目使用 bash */
  lang?: 'python' | 'bash'
  /** 示例校验方式；默认直接 exec 并比对 stdout/stderr，pytest 测试用例用 pytest 运行验证 */
  verify?: 'exec' | 'pytest'
}

export interface CheatCategory {
  id: string
  name: string
  label: string
  description: string
  accent: string
  entries: CheatEntry[]
}

export interface PyLabTest {
  name: string
  /** 在测试命名空间内执行的 Python 代码；可用 assert_eq / assert_close / assert_raises / assert_true。 */
  code: string
}

export interface PyLabTask {
  id: string
  packId: string
  lessonSlug: string
  title: string
  level: Level
  minutes: number
  prompt: string
  requirements: string[]
  /** 题目要求定义的函数或类名 */
  entry: string
  starter: string
  hint: string
  solution: string
  explanation: string
  tests: PyLabTest[]
}

export interface PyLabPack {
  id: string
  label: string
  title: string
  description: string
  accent: string
  lessonSlugs: string[]
}

export interface SearchItem {
  type: 'lesson' | 'project' | 'topic' | 'quiz' | 'practice' | 'cheatsheet' | 'path'
  title: string
  subtitle: string
  href: string
  keywords: string
  /** 课程正文、代码示例等完整可检索文本 */
  body?: string
}

export type LearningPathId = 'full' | 'backend' | 'analytics' | 'quality' | 'career'

export interface LearningPathStage {
  id: string
  title: string
  summary: string
  /** 完成本阶段后应该拿得出的产出物 */
  deliverable: string
  moduleIds: string[]
  /** 可选：直接列出的课程，用于把大模块拆进不同阶段；与 moduleIds 同时出现时作为补充课程并去重 */
  lessonSlugs?: string[]
  packIds?: string[]
  projectSlugs?: string[]
  topicSlugs?: string[]
  quizSetIds: string[]
}

export interface LearningPath {
  id: LearningPathId
  order: number
  label: string
  shortTitle: string
  title: string
  tagline: string
  description: string
  /** 起点诊断用的一句话目标，帮助学习者判断这条路线是否适合自己 */
  goal: string
  audience: string
  outcome: string
  /** 走完路线后应该具备的核心能力标签 */
  skills: string[]
  accent: string
  stages: LearningPathStage[]
}
