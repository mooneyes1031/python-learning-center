import type {
  CourseModule,
  Lesson,
  Project,
  PyLabTask,
  QuizQuestion,
  Topic,
} from '@/types/content'
import {
  courseProgress,
  dailySummary,
  DEFAULT_DAILY_GOAL_MINUTES,
  localDateKey,
  moduleMastery,
  nextIncompleteLesson,
  practiceProgress,
  projectProgress,
  pyLabSummary,
  quizSummary,
  scheduledReviews,
  streakSummary,
  topicsSummary,
  weeklyActivity,
  type ProgressState,
} from './progress'

export interface LearningReportInput {
  state: ProgressState
  now?: Date
  modules: readonly CourseModule[]
  lessons: readonly Lesson[]
  projects: readonly Project[]
  topics: readonly Topic[]
  pyLabTasks: readonly PyLabTask[]
  quizQuestions: readonly QuizQuestion[]
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function formatLocalDate(date: Date): string {
  return localDateKey(date)
}

function formatLocalDateTime(date: Date): string {
  return `${formatLocalDate(date)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim()
}

/** 生成可保存、可分享的 Markdown 学习周报（最近 7 天 + 当前累计）。 */
export function buildLearningReport(input: LearningReportInput): string {
  const { state, modules, lessons, projects, topics, pyLabTasks, quizQuestions } = input
  const now = input.now ?? new Date()
  const activityLog = state.activityLog ?? []
  const goalMinutes = state.dailyGoalMinutes ?? DEFAULT_DAILY_GOAL_MINUTES
  const normalizedState = { ...state, activityLog, dailyGoalMinutes: goalMinutes }

  const course = courseProgress(state.completedLessons, lessons)
  const totalMinutes = lessons.reduce((sum, lesson) => sum + lesson.minutes, 0)
  const practice = practiceProgress(lessons, state.checklist ?? {}, state.exercises ?? {})
  const topicsProgress = topicsSummary(topics, state.topics ?? {})
  const labs = pyLabSummary(normalizedState, pyLabTasks)
  const quiz = quizSummary(state.quizAttempts ?? [])
  const daily = dailySummary(normalizedState, now)
  const streak = streakSummary(normalizedState, now)
  const week = weeklyActivity(normalizedState, now, 7)
  const weekMinutes = week.reduce((sum, day) => sum + day.minutes, 0)
  const weekActions = week.reduce((sum, day) => sum + day.actions, 0)
  const activeDays = week.filter((day) => day.actions > 0).length
  const masteryRows = modules.map((module) => ({
    module,
    mastery: moduleMastery(normalizedState, module, pyLabTasks),
  }))
  const reviews = scheduledReviews(normalizedState, now)
  const due = reviews.filter((item) => item.due)
  const upcoming = reviews.filter((item) => !item.due).slice(0, 5)
  const nextLesson = nextIncompleteLesson(lessons, state.completedLessons)
  const completedSet = new Set(state.completedLessons)
  const completedLessons = lessons.filter((lesson) => completedSet.has(lesson.slug))

  let projectStepsDone = 0
  let projectStepsTotal = 0
  const projectLines: string[] = []
  for (const project of projects) {
    const stats = projectProgress(state, project.slug, project.steps.length)
    projectStepsDone += stats.completed
    projectStepsTotal += stats.total
    projectLines.push(`| ${escapeCell(project.title)} | ${stats.completed} / ${stats.total} | ${stats.percent}% |`)
  }
  const nextProject =
    projects.find((project) => projectProgress(state, project.slug, project.steps.length).percent < 100) ??
    projects[0]

  const lines: string[] = [
    '# Python 学习中心 · 学习报告',
    '',
    `- 生成时间：${formatLocalDateTime(now)}（本地时间）`,
    `- 最近 7 天：${week[0]?.date ?? daily.date} 至 ${week.at(-1)?.date ?? daily.date}`,
    '',
    '## 本周概览',
    `- 学习投入：${weekMinutes} 分钟，完成 ${weekActions} 个学习动作，活跃 ${activeDays} / 7 天`,
    `- 每日目标：今日已完成 ${daily.minutes} / ${daily.goalMinutes} 分钟（${daily.percent}%）${
      daily.met ? '，目标已达成' : `，还差 ${daily.remainingMinutes} 分钟`
    }`,
    `- 连续学习：当前 ${streak.current} 天，最长 ${streak.longest} 天${
      streak.activeToday ? '，今天已留下学习记录' : '，今天还没有学习记录'
    }`,
    '',
    '## 课程进度',
    `- 已完成：${course.completed} / ${course.total} 节（${course.percent}%），累计阅读 ${course.minutes} / ${totalMinutes} 分钟`,
  ]

  if (nextLesson) {
    lines.push(`- 下一节：${nextLesson.title}（/learn/${nextLesson.slug}）`)
  } else {
    lines.push('- 下一节：全部课程已读完，可以用综合测验和项目做验收。')
  }
  if (completedLessons.length > 0) {
    lines.push('', '已完成课程：')
    for (const lesson of completedLessons) {
      lines.push(`- ${lesson.title}（${lesson.minutes} 分钟）`)
    }
  } else {
    lines.push('- 已完成课程：暂无')
  }

  lines.push(
    '',
    '## 模块掌握度',
    '| 模块 | 掌握度 | 等级 | 课程 | 练习场 | 测验最佳 |',
    '| --- | --- | --- | --- | --- | --- |',
  )
  for (const { module, mastery } of masteryRows) {
    lines.push(
      `| ${escapeCell(module.label)} · ${escapeCell(module.title)} | ${mastery.score}% | ${mastery.level} | ${mastery.lessons.completed}/${mastery.lessons.total} | ${mastery.labs.completed}/${mastery.labs.total} | ${mastery.quiz.best}% |`,
    )
  }

  lines.push(
    '',
    '## 测验与错题复习',
    `- 历史测验：${quiz.attempts} 次，平均 ${quiz.average}%，最佳 ${quiz.best}%`,
    `- 错题本：${reviews.length} 道；今日待复习：${due.length} 道`,
  )
  if (due.length > 0) {
    lines.push('', '今日待复习：')
    for (const item of due) {
      const question = quizQuestions.find((entry) => entry.id === item.questionId)
      const late = item.overdueDays > 0 ? `已逾期 ${item.overdueDays} 天` : '今日到期'
      lines.push(`- [${item.setId}] ${question?.prompt ?? item.questionId}（到期日 ${localDateKey(item.dueAt)}，${late}）`)
    }
  } else {
    lines.push('- 今日没有到期错题。')
  }
  if (upcoming.length > 0) {
    lines.push('', '接下来到期：')
    for (const item of upcoming) {
      const question = quizQuestions.find((entry) => entry.id === item.questionId)
      lines.push(
        `- [${item.setId}] ${question?.prompt ?? item.questionId}（${localDateKey(item.dueAt)}，间隔 ${item.intervalDays} 天）`,
      )
    }
  }

  lines.push(
    '',
    '## 练习与项目',
    `- Python 练习场：${labs.completed} / ${labs.total} 道（${labs.percent}%）`,
    `- 上线检查：${practice.checklist.completed} / ${practice.checklist.total} 项；练习自评：${practice.exercises.completed} / ${practice.exercises.total} 道`,
    `- 工程专题动作：${topicsProgress.completed} / ${topicsProgress.total} 项（${topicsProgress.percent}%）`,
    `- 项目步骤：${projectStepsDone} / ${projectStepsTotal} 步`,
    '',
    '| 项目 | 已完成步骤 | 进度 |',
    '| --- | --- | --- |',
    ...projectLines,
  )

  lines.push(
    '',
    '## 最近 7 天学习记录',
    '| 日期 | 学习分钟 | 学习动作 |',
    '| --- | --- | --- |',
  )
  for (const day of week) {
    lines.push(`| ${day.date} | ${day.minutes} | ${day.actions} |`)
  }

  lines.push('', '## 下一步建议')
  if (due.length > 0) {
    lines.push(
      `- 先清零 ${due.length} 道今日待复习错题：打开 /quiz/review，答对后会自动移出错题本。`,
    )
  } else if (reviews.length > 0) {
    lines.push('- 今天没有到期错题，可以按计划先做下一节课程，到期后再回来看错题。')
  } else {
    lines.push('- 错题本已清空，做一组新的测验可以提前发现还没稳固的概念。')
  }
  if (nextLesson) {
    lines.push(`- 继续下一节课程《${nextLesson.title}》，预计 ${nextLesson.minutes} 分钟。`)
  }
  if (nextProject) {
    const stats = projectProgress(state, nextProject.slug, nextProject.steps.length)
    lines.push(`- 推进项目《${nextProject.title}》：当前 ${stats.completed} / ${stats.total} 步。`)
  }

  return `${lines.join('\n')}\n`
}
