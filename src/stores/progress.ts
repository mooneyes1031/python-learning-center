import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import type { CourseModule, Lesson, Project, QuizAttempt } from '@/types/content'
import { allLessons, courseModules, totalLessonMinutes } from '@/data/courses'
import { pyLabTasks } from '@/data/pyLabs'
import { engineeringTopics } from '@/data/topics'
import { projects } from '@/data/projects'
import { quizQuestions } from '@/data/quizzes'
import { buildLearningReport } from '@/lib/learningReport'
import {
  addQuizAttempt,
  checklistProgress,
  completeLesson,
  completePyLab,
  courseProgress,
  createEmptyProgress,
  dailySummary as buildDailySummary,
  dueReviews as buildDueReviews,
  exerciseProgress,
  mergeProgress,
  moduleMastery as computeModuleMastery,
  moduleProgress,
  nextIncompleteLesson,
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
  scheduledReviews as buildScheduledReviews,
  serializeProgress,
  setDailyGoal as applyDailyGoal,
  setLessonNote,
  streakSummary as buildStreakSummary,
  toggleChecklistItem,
  toggleExerciseMastery,
  toggleFavoriteLesson,
  toggleLesson,
  toggleProjectStep,
  toggleTopicAction,
  topicProgress,
  topicsSummary,
  weeklyActivity as buildWeeklyActivity,
  type ActivityKind,
  type ProgressState,
} from '@/lib/progress'

export const PROGRESS_STORAGE_KEY = 'python-learning-center-progress-v1'

function readInitial(): ProgressState {
  try {
    return parseProgress(localStorage.getItem(PROGRESS_STORAGE_KEY))
  } catch {
    return createEmptyProgress()
  }
}

export const useProgressStore = defineStore('progress', () => {
  const state = ref<ProgressState>(readInitial())

  const completedSet = computed(() => new Set(state.value.completedLessons))
  const favoriteLessons = computed(() =>
    allLessons.filter((lesson) => (state.value.favorites ?? []).includes(lesson.slug)),
  )
  const course = computed(() => courseProgress(state.value.completedLessons, allLessons))
  const nextLesson = computed(() => nextIncompleteLesson(allLessons, state.value.completedLessons))
  const quiz = computed(() => quizSummary(state.value.quizAttempts))
  const quizReview = computed(() => quizReviewRecords(state.value))
  const quizReviewCount = computed(() => quizReview.value.length)
  const practice = computed(() =>
    practiceProgress(allLessons, state.value.checklist ?? {}, state.value.exercises ?? {}),
  )
  const topics = computed(() => topicsSummary(engineeringTopics, state.value.topics ?? {}))
  const pyLabs = computed(() => pyLabSummary(state.value, pyLabTasks))
  const daily = computed(() => buildDailySummary(state.value))
  const streak = computed(() => buildStreakSummary(state.value))
  const reviewSchedule = computed(() => buildScheduledReviews(state.value))
  const dueReviews = computed(() => buildDueReviews(state.value))
  const activityWeek = computed(() => buildWeeklyActivity(state.value, new Date(), 7))
  const remainingMinutes = computed(() =>
    Math.max(
      0,
      totalLessonMinutes -
        state.value.completedLessons.reduce((sum, slug) => {
          const lesson = allLessons.find((item) => item.slug === slug)
          return sum + (lesson?.minutes ?? 0)
        }, 0),
    ),
  )

  function track(
    next: ProgressState,
    event: { id: string; kind: ActivityKind; minutes: number; at?: string },
  ): ProgressState {
    return recordActivity(next, event)
  }

  function moduleStats(module: CourseModule) {
    return moduleProgress(state.value.completedLessons, module.lessons)
  }

  function moduleMastery(module: CourseModule) {
    return computeModuleMastery(state.value, module, pyLabTasks)
  }

  function isLessonDone(slug: string): boolean {
    return completedSet.value.has(slug)
  }

  function toggleLessonDone(slug: string) {
    const wasDone = state.value.completedLessons.includes(slug)
    let next = toggleLesson(state.value, slug)
    if (!wasDone) {
      const lesson = allLessons.find((item) => item.slug === slug)
      next = track(next, {
        id: `lesson:${slug}`,
        kind: 'lesson',
        minutes: lesson?.minutes ?? 10,
      })
    }
    state.value = next
  }

  function markLessonDone(slug: string) {
    const wasDone = state.value.completedLessons.includes(slug)
    const next = completeLesson(state.value, slug)
    if (wasDone || next === state.value) return
    const lesson = allLessons.find((item) => item.slug === slug)
    state.value = track(next, {
      id: `lesson:${slug}`,
      kind: 'lesson',
      minutes: lesson?.minutes ?? 10,
    })
  }

  function isFavorite(slug: string): boolean {
    return (state.value.favorites ?? []).includes(slug)
  }

  function toggleFavorite(slug: string) {
    state.value = toggleFavoriteLesson(state.value, slug)
  }

  function noteFor(slug: string): string {
    return state.value.notes?.[slug] ?? ''
  }

  function saveNote(slug: string, text: string) {
    state.value = setLessonNote(state.value, slug, text)
  }

  function projectStats(project: Project) {
    return projectProgress(state.value, project.slug, project.steps.length)
  }

  function toggleStep(projectSlug: string, stepIndex: number) {
    const wasDone = (state.value.projectSteps?.[projectSlug] ?? []).includes(stepIndex)
    let next = toggleProjectStep(state.value, projectSlug, stepIndex)
    if (!wasDone) {
      next = track(next, {
        id: `project:${projectSlug}:${stepIndex}`,
        kind: 'project',
        minutes: 8,
      })
    }
    state.value = next
  }

  function checklistStats(lessonSlug: string, totalItems: number) {
    return checklistProgress(state.value, lessonSlug, totalItems)
  }

  function toggleChecklist(lessonSlug: string, itemIndex: number) {
    const wasDone = (state.value.checklist?.[lessonSlug] ?? []).includes(itemIndex)
    let next = toggleChecklistItem(state.value, lessonSlug, itemIndex)
    if (!wasDone) {
      next = track(next, {
        id: `checklist:${lessonSlug}:${itemIndex}`,
        kind: 'checklist',
        minutes: 2,
      })
    }
    state.value = next
  }

  function clearChecklist(lessonSlug: string) {
    const next = { ...(state.value.checklist ?? {}) }
    delete next[lessonSlug]
    state.value = { ...state.value, checklist: next }
  }

  function exerciseStats(lessonSlug: string, totalExercises: number) {
    return exerciseProgress(state.value, lessonSlug, totalExercises)
  }

  function toggleExercise(lessonSlug: string, exerciseIndex: number) {
    const wasDone = (state.value.exercises?.[lessonSlug] ?? []).includes(exerciseIndex)
    let next = toggleExerciseMastery(state.value, lessonSlug, exerciseIndex)
    if (!wasDone) {
      next = track(next, {
        id: `exercise:${lessonSlug}:${exerciseIndex}`,
        kind: 'exercise',
        minutes: 5,
      })
    }
    state.value = next
  }

  function isPyLabPassed(taskId: string): boolean {
    return (state.value.pyLabs ?? []).includes(taskId)
  }

  function markPyLabPassed(taskId: string) {
    if (isPyLabPassed(taskId)) return
    const task = pyLabTasks.find((item) => item.id === taskId)
    const next = completePyLab(state.value, taskId)
    state.value = track(next, {
      id: `lab:${taskId}`,
      kind: 'pyLab',
      minutes: Math.max(3, Math.min(20, task?.minutes ?? 8)),
    })
  }

  function topicStats(topicSlug: string, totalActions: number) {
    return topicProgress(state.value, topicSlug, totalActions)
  }

  function toggleTopic(topicSlug: string, actionIndex: number) {
    const wasDone = (state.value.topics?.[topicSlug] ?? []).includes(actionIndex)
    let next = toggleTopicAction(state.value, topicSlug, actionIndex)
    if (!wasDone) {
      next = track(next, {
        id: `topic:${topicSlug}:${actionIndex}`,
        kind: 'topic',
        minutes: 5,
      })
    }
    state.value = next
  }

  function clearTopic(topicSlug: string) {
    const next = { ...(state.value.topics ?? {}) }
    delete next[topicSlug]
    state.value = { ...state.value, topics: next }
  }

  function recordQuizAttempt(attempt: QuizAttempt) {
    let next = addQuizAttempt(state.value, attempt)
    next = track(next, {
      id: `quiz:${attempt.setId}:${attempt.at}`,
      kind: 'quiz',
      minutes: Math.max(5, Math.min(20, attempt.total)),
    })
    state.value = next
  }

  function recordReviewAnswer(input: { questionId: string; setId: string; correct: boolean }) {
    state.value = recordQuizAnswer(state.value, input)
  }

  function resolveReview(questionId: string) {
    if (!state.value.quizReview[questionId]) return
    let next = resolveQuizReview(state.value, questionId)
    next = track(next, {
      id: `review-resolved:${questionId}`,
      kind: 'quiz',
      minutes: 3,
    })
    state.value = next
  }

  function clearReview() {
    state.value = { ...state.value, quizReview: {} }
  }

  function updateDailyGoal(minutes: number) {
    state.value = applyDailyGoal(state.value, minutes)
  }

  function exportLearningReport(now = new Date()): string {
    return buildLearningReport({
      state: state.value,
      now,
      modules: courseModules,
      lessons: allLessons,
      projects,
      topics: engineeringTopics,
      pyLabTasks,
      quizQuestions,
    })
  }

  function exportProgress(): string {
    return serializeProgress(state.value)
  }

  function importProgress(raw: string, mode: 'replace' | 'merge' = 'replace'): ProgressState {
    const next = parseProgressExport(raw)
    state.value = mode === 'merge' ? mergeProgress(state.value, next) : next
    return state.value
  }

  function reset() {
    state.value = createEmptyProgress()
  }

  function lastLessons(limit = 4): Lesson[] {
    const completed = new Set(state.value.completedLessons)
    return allLessons
      .filter((lesson) => completed.has(lesson.slug))
      .slice(-limit)
      .reverse()
  }

  watch(
    state,
    (value) => {
      try {
        localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(value))
      } catch {
        // 存储不可用时仍保留当前会话内的进度。
      }
    },
    { deep: true },
  )

  return {
    state,
    completedSet,
    favoriteLessons,
    course,
    nextLesson,
    quiz,
    practice,
    topics,
    pyLabs,
    quizReview,
    quizReviewCount,
    daily,
    streak,
    reviewSchedule,
    dueReviews,
    activityWeek,
    remainingMinutes,
    moduleStats,
    moduleMastery,
    isLessonDone,
    toggleLessonDone,
    markLessonDone,
    isFavorite,
    toggleFavorite,
    noteFor,
    saveNote,
    projectStats,
    toggleStep,
    checklistStats,
    toggleChecklist,
    clearChecklist,
    exerciseStats,
    toggleExercise,
    isPyLabPassed,
    markPyLabPassed,
    topicStats,
    toggleTopic,
    clearTopic,
    recordQuizAttempt,
    recordReviewAnswer,
    resolveReview,
    clearReview,
    updateDailyGoal,
    exportLearningReport,
    exportProgress,
    importProgress,
    reset,
    lastLessons,
    modules: courseModules,
  }
})
