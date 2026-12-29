import type {
  CourseModule,
  Lesson,
  PyLabTask,
  QuizAttempt,
  QuizReviewRecord,
  Topic,
} from '@/types/content'

export const PROGRESS_VERSION = 1
export const PROGRESS_EXPORT_APP = 'python-learning-center'
export const NOTE_MAX_LENGTH = 2000
export const DEFAULT_DAILY_GOAL_MINUTES = 20
export const DAILY_GOAL_OPTIONS = [10, 20, 30, 45] as const
export const REVIEW_INTERVAL_DAYS = [1, 3, 7] as const
export const ACTIVITY_LOG_LIMIT = 500
export const ACTIVITY_KINDS = [
  'lesson',
  'checklist',
  'exercise',
  'topic',
  'project',
  'pyLab',
  'quiz',
] as const

export type ActivityKind = (typeof ACTIVITY_KINDS)[number]

export const ACTIVITY_KIND_LABELS: Record<ActivityKind, string> = {
  lesson: '课程',
  checklist: '上线检查',
  exercise: '练习题',
  topic: '工程专题',
  project: '项目步骤',
  pyLab: 'Python 练习',
  quiz: '测验与复习',
}

export interface ActivityEvent {
  id: string
  kind: ActivityKind
  minutes: number
  at: string
}

export interface ProgressState {
  version: number
  completedLessons: string[]
  projectSteps: Record<string, number[]>
  checklist: Record<string, number[]>
  exercises: Record<string, number[]>
  topics: Record<string, number[]>
  pyLabs: string[]
  favorites: string[]
  notes: Record<string, string>
  quizAttempts: QuizAttempt[]
  quizReview: Record<string, QuizReviewRecord>
  activityLog: ActivityEvent[]
  dailyGoalMinutes: number
}

export function createEmptyProgress(): ProgressState {
  return {
    version: PROGRESS_VERSION,
    completedLessons: [],
    projectSteps: {},
    checklist: {},
    exercises: {},
    topics: {},
    pyLabs: [],
    favorites: [],
    notes: {},
    quizAttempts: [],
    quizReview: {},
    activityLog: [],
    dailyGoalMinutes: DEFAULT_DAILY_GOAL_MINUTES,
  }
}

function isQuizAttempt(value: unknown): value is QuizAttempt {
  if (!value || typeof value !== 'object') return false
  const attempt = value as Record<string, unknown>
  return (
    typeof attempt.setId === 'string' &&
    typeof attempt.score === 'number' &&
    typeof attempt.total === 'number' &&
    typeof attempt.at === 'string' &&
    attempt.score >= 0 &&
    attempt.total > 0 &&
    attempt.score <= attempt.total
  )
}

function parseIndexMap(value: unknown): Record<string, number[]> {
  const map: Record<string, number[]> = {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) return map
  for (const [slug, items] of Object.entries(value)) {
    if (Array.isArray(items)) {
      map[slug] = [
        ...new Set(items.filter((item): item is number => Number.isInteger(item) && item >= 0)),
      ].sort((a, b) => a - b)
    }
  }
  return map
}

function parseStringSet(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((item): item is string => typeof item === 'string' && item.length > 0))]
}

function parseQuizReview(value: unknown): Record<string, QuizReviewRecord> {
  const review: Record<string, QuizReviewRecord> = {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) return review
  for (const item of Object.values(value)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const record = item as Record<string, unknown>
    const questionId = record.questionId
    const setId = record.setId
    const wrongAt = record.wrongAt
    const attempts = record.attempts
    if (typeof questionId !== 'string' || questionId.length === 0) continue
    if (typeof setId !== 'string' || setId.length === 0) continue
    if (typeof wrongAt !== 'string' || Number.isNaN(Date.parse(wrongAt))) continue
    if (typeof attempts !== 'number' || !Number.isInteger(attempts) || attempts < 1) continue
    review[questionId] = { questionId, setId, wrongAt, attempts }
  }
  return review
}

function parseNotes(value: unknown): Record<string, string> {
  const notes: Record<string, string> = {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) return notes
  for (const [slug, text] of Object.entries(value)) {
    if (typeof text !== 'string') continue
    const trimmed = text.trim()
    if (!trimmed) continue
    notes[slug] = trimmed.slice(0, NOTE_MAX_LENGTH)
  }
  return notes
}

export function normalizeDailyGoalMinutes(
  value: unknown,
  fallback = DEFAULT_DAILY_GOAL_MINUTES,
): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 5 && value <= 180
    ? value
    : fallback
}

function isValidIsoDate(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && !Number.isNaN(Date.parse(value))
}

function parseActivityLog(value: unknown): ActivityEvent[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const events: ActivityEvent[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const record = item as Record<string, unknown>
    const id = record.id
    const kind = record.kind
    const minutes = record.minutes
    const at = record.at
    if (typeof id !== 'string' || id.length === 0) continue
    if (typeof kind !== 'string' || !ACTIVITY_KINDS.includes(kind as ActivityKind)) continue
    if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) continue
    if (!isValidIsoDate(at)) continue
    const date = localDateKey(at)
    if (!date) continue
    const rounded = Math.round(minutes)
    if (rounded <= 0) continue
    const key = `${date}|${id}`
    if (seen.has(key)) continue
    seen.add(key)
    events.push({ id, kind: kind as ActivityKind, minutes: rounded, at })
  }
  return events.slice(-ACTIVITY_LOG_LIMIT)
}

export function localDateKey(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function shiftDateKey(key: string, deltaDays: number): string {
  const [year, month, day] = key.split('-').map(Number)
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + deltaDays))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(
    date.getUTCDate(),
  ).padStart(2, '0')}`
}

export function parseProgress(raw: string | null): ProgressState {
  if (!raw) return createEmptyProgress()
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return createEmptyProgress()
    const record = parsed as Record<string, unknown>
    const quizAttempts = Array.isArray(record.quizAttempts)
      ? record.quizAttempts.filter(isQuizAttempt).slice(-50)
      : []
    return {
      version: PROGRESS_VERSION,
      completedLessons: parseStringSet(record.completedLessons),
      projectSteps: parseIndexMap(record.projectSteps),
      checklist: parseIndexMap(record.checklist),
      exercises: parseIndexMap(record.exercises),
      topics: parseIndexMap(record.topics),
      pyLabs: parseStringSet(record.pyLabs),
      favorites: parseStringSet(record.favorites),
      notes: parseNotes(record.notes),
      quizAttempts,
      quizReview: parseQuizReview(record.quizReview),
      activityLog: parseActivityLog(record.activityLog),
      dailyGoalMinutes: normalizeDailyGoalMinutes(record.dailyGoalMinutes),
    }
  } catch {
    return createEmptyProgress()
  }
}

export function toggleLesson(state: ProgressState, slug: string): ProgressState {
  const exists = state.completedLessons.includes(slug)
  return {
    ...state,
    completedLessons: exists
      ? state.completedLessons.filter((item) => item !== slug)
      : [...state.completedLessons, slug],
  }
}

export function completeLesson(state: ProgressState, slug: string): ProgressState {
  if (state.completedLessons.includes(slug)) return state
  return { ...state, completedLessons: [...state.completedLessons, slug] }
}

export function toggleProjectStep(
  state: ProgressState,
  projectSlug: string,
  stepIndex: number,
): ProgressState {
  const steps = state.projectSteps[projectSlug] ?? []
  const next = steps.includes(stepIndex)
    ? steps.filter((step) => step !== stepIndex)
    : [...steps, stepIndex].sort((a, b) => a - b)
  return {
    ...state,
    projectSteps: { ...state.projectSteps, [projectSlug]: next },
  }
}

export function toggleChecklistItem(
  state: ProgressState,
  lessonSlug: string,
  itemIndex: number,
): ProgressState {
  const items = state.checklist[lessonSlug] ?? []
  const next = items.includes(itemIndex)
    ? items.filter((item) => item !== itemIndex)
    : [...items, itemIndex].sort((a, b) => a - b)
  return {
    ...state,
    checklist: { ...state.checklist, [lessonSlug]: next },
  }
}

export function toggleExerciseMastery(
  state: ProgressState,
  lessonSlug: string,
  exerciseIndex: number,
): ProgressState {
  const exercises = state.exercises?.[lessonSlug] ?? []
  const next = exercises.includes(exerciseIndex)
    ? exercises.filter((item) => item !== exerciseIndex)
    : [...exercises, exerciseIndex].sort((a, b) => a - b)
  return {
    ...state,
    exercises: { ...(state.exercises ?? {}), [lessonSlug]: next },
  }
}

export function toggleTopicAction(
  state: ProgressState,
  topicSlug: string,
  actionIndex: number,
): ProgressState {
  const items = state.topics?.[topicSlug] ?? []
  const next = items.includes(actionIndex)
    ? items.filter((item) => item !== actionIndex)
    : [...items, actionIndex].sort((a, b) => a - b)
  return {
    ...state,
    topics: { ...(state.topics ?? {}), [topicSlug]: next },
  }
}

export function completePyLab(state: ProgressState, taskId: string): ProgressState {
  const current = state.pyLabs ?? []
  if (current.includes(taskId)) return state
  return { ...state, pyLabs: [...current, taskId] }
}

export function pyLabSummary(
  state: ProgressState,
  tasks: readonly PyLabTask[],
): { completed: number; total: number; percent: number } {
  const done = new Set(state.pyLabs ?? [])
  const total = tasks.length
  const completed = tasks.filter((task) => done.has(task.id)).length
  return {
    completed,
    total,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
  }
}

export function toggleFavoriteLesson(state: ProgressState, slug: string): ProgressState {
  const favorites = state.favorites ?? []
  const exists = favorites.includes(slug)
  return {
    ...state,
    favorites: exists ? favorites.filter((item) => item !== slug) : [...favorites, slug],
  }
}

export function setLessonNote(state: ProgressState, slug: string, text: string): ProgressState {
  const notes = { ...(state.notes ?? {}) }
  const trimmed = text.trim().slice(0, NOTE_MAX_LENGTH)
  if (!trimmed) {
    delete notes[slug]
  } else {
    notes[slug] = trimmed
  }
  return { ...state, notes }
}

export function addQuizAttempt(state: ProgressState, attempt: QuizAttempt): ProgressState {
  return {
    ...state,
    quizAttempts: [...state.quizAttempts, attempt].slice(-50),
  }
}

export function recordQuizAnswer(
  state: ProgressState,
  input: { questionId: string; setId: string; correct: boolean; at?: string },
): ProgressState {
  const existing = state.quizReview[input.questionId]
  if (input.correct) {
    if (!existing) return state
    const review = { ...state.quizReview }
    delete review[input.questionId]
    return { ...state, quizReview: review }
  }
  return {
    ...state,
    quizReview: {
      ...state.quizReview,
      [input.questionId]: {
        questionId: input.questionId,
        setId: input.setId,
        wrongAt: input.at ?? new Date().toISOString(),
        attempts: (existing?.attempts ?? 0) + 1,
      },
    },
  }
}

export function resolveQuizReview(state: ProgressState, questionId: string): ProgressState {
  if (!state.quizReview[questionId]) return state
  const review = { ...state.quizReview }
  delete review[questionId]
  return { ...state, quizReview: review }
}

export function quizReviewRecords(state: ProgressState): QuizReviewRecord[] {
  return Object.values(state.quizReview).sort((left, right) =>
    right.wrongAt.localeCompare(left.wrongAt),
  )
}

export function recordActivity(
  state: ProgressState,
  input: { id: string; kind: ActivityKind; minutes: number; at?: string },
): ProgressState {
  const minutes = Math.round(input.minutes)
  if (
    !input.id ||
    !ACTIVITY_KINDS.includes(input.kind) ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    return state
  }
  const at = input.at ?? new Date().toISOString()
  const date = localDateKey(at)
  if (!date) return state
  const existing = state.activityLog ?? []
  if (existing.some((event) => event.id === input.id && localDateKey(event.at) === date)) {
    return state
  }
  return {
    ...state,
    activityLog: [
      ...existing,
      { id: input.id, kind: input.kind, minutes, at },
    ].slice(-ACTIVITY_LOG_LIMIT),
  }
}

export function setDailyGoal(state: ProgressState, minutes: number): ProgressState {
  const current = normalizeDailyGoalMinutes(state.dailyGoalMinutes)
  const next = normalizeDailyGoalMinutes(minutes, current)
  if (next === current && state.dailyGoalMinutes === next) return state
  return { ...state, dailyGoalMinutes: next }
}

const DAY_MS = 86_400_000

export interface ScheduledReview extends QuizReviewRecord {
  stage: number
  intervalDays: number
  dueAt: string
  due: boolean
  overdueDays: number
}

export function reviewIntervalDays(attempts: number): number {
  const stage = Math.min(
    Math.max(1, Number.isFinite(attempts) ? Math.floor(attempts) : 1),
    REVIEW_INTERVAL_DAYS.length,
  )
  return REVIEW_INTERVAL_DAYS[stage - 1] ?? 7
}

/** 错题按第 1 / 2 / 3 次答错分别安排 1 / 3 / 7 天后复习；答对后移出错题本。 */
export function scheduledReviews(state: ProgressState, now = new Date()): ScheduledReview[] {
  const nowMs = now.getTime()
  return Object.values(state.quizReview)
    .map((record) => {
      const stage = Math.min(
        Math.max(1, Number.isFinite(record.attempts) ? Math.floor(record.attempts) : 1),
        REVIEW_INTERVAL_DAYS.length,
      )
      const intervalDays = reviewIntervalDays(record.attempts)
      const wrongMs = Date.parse(record.wrongAt)
      const dueMs = (Number.isNaN(wrongMs) ? nowMs : wrongMs) + intervalDays * DAY_MS
      const due = dueMs <= nowMs
      return {
        ...record,
        stage,
        intervalDays,
        dueAt: new Date(dueMs).toISOString(),
        due,
        overdueDays: due ? Math.floor((nowMs - dueMs) / DAY_MS) : 0,
      }
    })
    .sort((left, right) => left.dueAt.localeCompare(right.dueAt) || left.questionId.localeCompare(right.questionId))
}

export function dueReviews(state: ProgressState, now = new Date()): ScheduledReview[] {
  return scheduledReviews(state, now).filter((item) => item.due)
}

export interface DailySummary {
  date: string
  minutes: number
  actions: number
  goalMinutes: number
  percent: number
  remainingMinutes: number
  met: boolean
}

export function dailySummary(state: ProgressState, now = new Date()): DailySummary {
  const date = localDateKey(now)
  const goalMinutes = normalizeDailyGoalMinutes(state.dailyGoalMinutes)
  const events = (state.activityLog ?? []).filter((event) => localDateKey(event.at) === date)
  const minutes = events.reduce((sum, event) => sum + event.minutes, 0)
  return {
    date,
    minutes,
    actions: events.length,
    goalMinutes,
    percent: goalMinutes === 0 ? 0 : Math.min(100, Math.round((minutes / goalMinutes) * 100)),
    remainingMinutes: Math.max(0, goalMinutes - minutes),
    met: minutes >= goalMinutes,
  }
}

export interface StreakSummary {
  current: number
  longest: number
  activeToday: boolean
}

export function streakSummary(state: ProgressState, now = new Date()): StreakSummary {
  const days = new Set(
    (state.activityLog ?? []).map((event) => localDateKey(event.at)).filter(Boolean),
  )
  const today = localDateKey(now)
  const activeToday = days.has(today)
  let current = 0
  let cursor = activeToday ? today : shiftDateKey(today, -1)
  while (days.has(cursor)) {
    current += 1
    cursor = shiftDateKey(cursor, -1)
  }
  let longest = 0
  let run = 0
  let previous = ''
  for (const day of [...days].sort()) {
    run = previous && shiftDateKey(previous, 1) === day ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = day
  }
  return { current, longest, activeToday }
}

export interface ActivityDaySummary {
  date: string
  minutes: number
  actions: number
}

export function weeklyActivity(
  state: ProgressState,
  now = new Date(),
  days = 7,
): ActivityDaySummary[] {
  const totals = new Map<string, { minutes: number; actions: number }>()
  for (const event of state.activityLog ?? []) {
    const key = localDateKey(event.at)
    if (!key) continue
    const current = totals.get(key) ?? { minutes: 0, actions: 0 }
    current.minutes += event.minutes
    current.actions += 1
    totals.set(key, current)
  }
  const today = localDateKey(now)
  const result: ActivityDaySummary[] = []
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = shiftDateKey(today, -offset)
    const total = totals.get(date)
    result.push({ date, minutes: total?.minutes ?? 0, actions: total?.actions ?? 0 })
  }
  return result
}

export function serializeProgress(state: ProgressState, at = new Date()): string {
  return JSON.stringify(
    {
      app: PROGRESS_EXPORT_APP,
      version: PROGRESS_VERSION,
      exportedAt: at.toISOString(),
      progress: state,
    },
    null,
    2,
  )
}

export function parseProgressExport(raw: string): ProgressState {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('文件不是有效的 JSON')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('进度文件格式不正确')
  }
  const record = parsed as Record<string, unknown>
  if (typeof record.app === 'string' && record.app !== PROGRESS_EXPORT_APP) {
    throw new Error('这不是 Python 学习中心导出的进度文件')
  }
  const payload = record.app === PROGRESS_EXPORT_APP ? record.progress : record
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('文件里没有可导入的进度')
  }
  if ((payload as Record<string, unknown>).version !== PROGRESS_VERSION) {
    throw new Error('进度文件版本不兼容')
  }
  return parseProgress(JSON.stringify(payload))
}

function mergeIndexMap(
  base: Record<string, number[]>,
  incoming: Record<string, number[]>,
): Record<string, number[]> {
  const merged: Record<string, number[]> = { ...base }
  for (const [key, values] of Object.entries(incoming)) {
    merged[key] = [...new Set([...(merged[key] ?? []), ...values])].sort((a, b) => a - b)
  }
  return merged
}

function mergeNotes(base: Record<string, string>, incoming: Record<string, string>): Record<string, string> {
  const merged: Record<string, string> = { ...base }
  for (const [slug, text] of Object.entries(incoming)) {
    const current = merged[slug]
    if (!current) {
      merged[slug] = text
    } else if (current.includes(text)) {
      merged[slug] = current
    } else if (text.includes(current)) {
      merged[slug] = text
    } else {
      merged[slug] = `${current}\n\n${text}`.slice(0, NOTE_MAX_LENGTH)
    }
  }
  return merged
}

function mergeQuizAttempts(base: readonly QuizAttempt[], incoming: readonly QuizAttempt[]): QuizAttempt[] {
  const seen = new Set<string>()
  return [...base, ...incoming]
    .filter((attempt) => {
      const key = `${attempt.setId}|${attempt.at}|${attempt.score}/${attempt.total}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((left, right) => left.at.localeCompare(right.at))
    .slice(-50)
}

function mergeQuizReview(
  base: Record<string, QuizReviewRecord>,
  incoming: Record<string, QuizReviewRecord>,
): Record<string, QuizReviewRecord> {
  const merged: Record<string, QuizReviewRecord> = { ...base }
  for (const [questionId, record] of Object.entries(incoming)) {
    const current = merged[questionId]
    if (!current) {
      merged[questionId] = record
      continue
    }
    const latest =
      Date.parse(record.wrongAt) >= Date.parse(current.wrongAt) ? record : current
    merged[questionId] = {
      ...latest,
      attempts: Math.max(current.attempts, record.attempts),
    }
  }
  return merged
}

function mergeActivityLog(
  base: readonly ActivityEvent[],
  incoming: readonly ActivityEvent[],
): ActivityEvent[] {
  const seen = new Set<string>()
  return [...base, ...incoming]
    .filter((event) => {
      const date = localDateKey(event.at)
      const key = `${date}|${event.id}`
      if (!date || seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((left, right) => left.at.localeCompare(right.at))
    .slice(-ACTIVITY_LOG_LIMIT)
}

/** 合并两份进度：保留两边独有的记录，冲突时取更完整或更新的版本。 */
export function mergeProgress(base: ProgressState, incoming: ProgressState): ProgressState {
  return {
    version: PROGRESS_VERSION,
    completedLessons: [...new Set([...base.completedLessons, ...incoming.completedLessons])],
    projectSteps: mergeIndexMap(base.projectSteps ?? {}, incoming.projectSteps ?? {}),
    checklist: mergeIndexMap(base.checklist ?? {}, incoming.checklist ?? {}),
    exercises: mergeIndexMap(base.exercises ?? {}, incoming.exercises ?? {}),
    topics: mergeIndexMap(base.topics ?? {}, incoming.topics ?? {}),
    pyLabs: [...new Set([...(base.pyLabs ?? []), ...(incoming.pyLabs ?? [])])],
    favorites: [...new Set([...(base.favorites ?? []), ...(incoming.favorites ?? [])])],
    notes: mergeNotes(base.notes ?? {}, incoming.notes ?? {}),
    quizAttempts: mergeQuizAttempts(base.quizAttempts ?? [], incoming.quizAttempts ?? []),
    quizReview: mergeQuizReview(base.quizReview ?? {}, incoming.quizReview ?? {}),
    activityLog: mergeActivityLog(base.activityLog ?? [], incoming.activityLog ?? []),
    dailyGoalMinutes: Math.max(
      normalizeDailyGoalMinutes(base.dailyGoalMinutes),
      normalizeDailyGoalMinutes(incoming.dailyGoalMinutes),
    ),
  }
}

export function courseProgress(completed: readonly string[], lessons: readonly Lesson[]) {
  const done = lessons.filter((lesson) => completed.includes(lesson.slug))
  const percent = lessons.length === 0 ? 0 : Math.round((done.length / lessons.length) * 100)
  return {
    completed: done.length,
    total: lessons.length,
    percent,
    minutes: done.reduce((sum, lesson) => sum + lesson.minutes, 0),
  }
}

export function moduleProgress(
  completed: readonly string[],
  lessons: readonly Lesson[],
): { completed: number; total: number; percent: number } {
  const done = lessons.filter((lesson) => completed.includes(lesson.slug)).length
  return {
    completed: done,
    total: lessons.length,
    percent: lessons.length === 0 ? 0 : Math.round((done / lessons.length) * 100),
  }
}

export function nextIncompleteLesson(
  lessons: readonly Lesson[],
  completed: readonly string[],
): Lesson | null {
  return lessons.find((lesson) => !completed.includes(lesson.slug)) ?? null
}

function countValidIndexes(indexes: readonly number[] | undefined, total: number): number {
  const valid = (indexes ?? []).filter(
    (index) => Number.isInteger(index) && index >= 0 && index < total,
  )
  return new Set(valid).size
}

function countIndexProgress(
  indexes: readonly number[] | undefined,
  total: number,
): { completed: number; total: number; percent: number } {
  const completed = countValidIndexes(indexes, total)
  return {
    completed,
    total,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
  }
}

export function projectProgress(
  state: ProgressState,
  projectSlug: string,
  totalSteps: number,
): { completed: number; total: number; percent: number } {
  return countIndexProgress(state.projectSteps[projectSlug], totalSteps)
}

export function checklistProgress(
  state: ProgressState,
  lessonSlug: string,
  totalItems: number,
): { completed: number; total: number; percent: number } {
  return countIndexProgress(state.checklist?.[lessonSlug], totalItems)
}

export function exerciseProgress(
  state: ProgressState,
  lessonSlug: string,
  totalExercises: number,
): { completed: number; total: number; percent: number } {
  return countIndexProgress(state.exercises?.[lessonSlug], totalExercises)
}

export function topicProgress(
  state: ProgressState,
  topicSlug: string,
  totalActions: number,
): { completed: number; total: number; percent: number } {
  return countIndexProgress(state.topics?.[topicSlug], totalActions)
}

export function topicsSummary(
  topics: readonly Topic[],
  completed: Record<string, number[]> | undefined,
): { completed: number; total: number; percent: number } {
  let done = 0
  let total = 0
  for (const topic of topics) {
    total += topic.checklist.length
    done += countValidIndexes(completed?.[topic.slug], topic.checklist.length)
  }
  return {
    completed: done,
    total,
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
  }
}

export function practiceProgress(
  lessons: readonly Lesson[],
  checklist: Record<string, number[]>,
  exercises: Record<string, number[]>,
): {
  checklist: { completed: number; total: number; percent: number }
  exercises: { completed: number; total: number; percent: number }
} {
  let checklistDone = 0
  let checklistTotal = 0
  let exerciseDone = 0
  let exerciseTotal = 0

  for (const lesson of lessons) {
    const checklistCount = lesson.deepDive?.checklist.length ?? 0
    const exerciseCount = 1 + (lesson.deepDive?.exercises.length ?? 0)
    checklistTotal += checklistCount
    exerciseTotal += exerciseCount
    checklistDone += countValidIndexes(checklist[lesson.slug], checklistCount)
    exerciseDone += countValidIndexes(exercises[lesson.slug], exerciseCount)
  }

  return {
    checklist: {
      completed: checklistDone,
      total: checklistTotal,
      percent: checklistTotal === 0 ? 0 : Math.round((checklistDone / checklistTotal) * 100),
    },
    exercises: {
      completed: exerciseDone,
      total: exerciseTotal,
      percent: exerciseTotal === 0 ? 0 : Math.round((exerciseDone / exerciseTotal) * 100),
    },
  }
}

export function masteryLevel(score: number): string {
  if (score >= 90) return '已掌握'
  if (score >= 70) return '熟练'
  if (score >= 40) return '巩固中'
  if (score > 0) return '起步'
  return '未开始'
}

export interface ModuleMastery {
  moduleId: string
  score: number
  level: string
  lessons: { completed: number; total: number; percent: number }
  checklist: { completed: number; total: number; percent: number }
  exercises: { completed: number; total: number; percent: number }
  labs: { completed: number; total: number; percent: number }
  quiz: { best: number; attempts: number }
}

/** 模块掌握度：课程 40% + 练习场 20% + 测验最佳 20% + 上线检查 10% + 练习自评 10%。 */
export function moduleMastery(
  state: ProgressState,
  module: CourseModule,
  tasks: readonly PyLabTask[],
): ModuleMastery {
  const lessons = moduleProgress(state.completedLessons, module.lessons)
  const practice = practiceProgress(
    module.lessons,
    state.checklist ?? {},
    state.exercises ?? {},
  )
  const moduleLessonSlugs = new Set(module.lessons.map((lesson) => lesson.slug))
  const moduleTasks = tasks.filter((task) => moduleLessonSlugs.has(task.lessonSlug))
  const passed = new Set(state.pyLabs ?? [])
  const labsCompleted = moduleTasks.filter((task) => passed.has(task.id)).length
  const labs = {
    completed: labsCompleted,
    total: moduleTasks.length,
    percent: moduleTasks.length === 0 ? 0 : Math.round((labsCompleted / moduleTasks.length) * 100),
  }
  const attempts = (state.quizAttempts ?? []).filter((attempt) => attempt.setId === module.id)
  const percentages = attempts.map((attempt) =>
    attempt.total === 0 ? 0 : Math.round((attempt.score / attempt.total) * 100),
  )
  const quiz = {
    best: percentages.length === 0 ? 0 : Math.min(100, Math.max(...percentages)),
    attempts: attempts.length,
  }
  const score = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        lessons.percent * 0.4 +
          practice.checklist.percent * 0.1 +
          practice.exercises.percent * 0.1 +
          labs.percent * 0.2 +
          quiz.best * 0.2,
      ),
    ),
  )
  return {
    moduleId: module.id,
    score,
    level: masteryLevel(score),
    lessons,
    checklist: practice.checklist,
    exercises: practice.exercises,
    labs,
    quiz,
  }
}

export function quizSummary(attempts: readonly QuizAttempt[]) {
  if (attempts.length === 0) {
    return { attempts: 0, average: 0, best: 0, lastAt: null as string | null }
  }
  const percentages = attempts.map((attempt) =>
    attempt.total === 0 ? 0 : Math.round((attempt.score / attempt.total) * 100),
  )
  return {
    attempts: attempts.length,
    average: Math.round(percentages.reduce((sum, value) => sum + value, 0) / percentages.length),
    best: Math.max(...percentages),
    lastAt: attempts[attempts.length - 1]?.at ?? null,
  }
}
