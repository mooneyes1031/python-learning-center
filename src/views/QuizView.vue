<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { quizQuestions, quizSets } from '@/data/quizzes'
import { useProgressStore } from '@/stores/progress'
import { findModule, courseModules } from '@/data/courses'
import { formatDateTime } from '@/lib/format'
import { REVIEW_SESSION_LIMIT } from '@/lib/quiz'
import type { QuizSet } from '@/types/content'

const progress = useProgressStore()
const questionCount = quizQuestions.length

function statsFor(set: QuizSet) {
  const attempts = progress.state.quizAttempts.filter((attempt) => attempt.setId === set.id)
  if (attempts.length === 0) return { attempts: 0, best: 0, lastAt: null as string | null }
  const percentages = attempts.map((attempt) =>
    attempt.total === 0 ? 0 : Math.round((attempt.score / attempt.total) * 100),
  )
  return {
    attempts: attempts.length,
    best: Math.max(...percentages),
    lastAt: attempts[attempts.length - 1]?.at ?? null,
  }
}

const recentAttempts = computed(() =>
  [...progress.state.quizAttempts]
    .reverse()
    .slice(0, 6)
    .map((attempt) => ({
      ...attempt,
      set: quizSets.find((set) => set.id === attempt.setId),
      percent: attempt.total === 0 ? 0 : Math.round((attempt.score / attempt.total) * 100),
    })),
)

const reviewItems = computed(() =>
  progress.quizReview.flatMap((record) => {
    const question = quizQuestions.find((item) => item.id === record.questionId)
    const schedule = progress.reviewSchedule.find((item) => item.questionId === record.questionId)
    return question ? [{ record, question, schedule }] : []
  }),
)
const dueReviewCount = computed(
  () => reviewItems.value.filter((item) => item.schedule?.due).length,
)

function setModules(set: QuizSet) {
  if (set.id === 'mixed') return '全模块综合'
  return set.moduleIds.map((id) => findModule(id)?.title ?? id).join(' · ')
}

function setTitle(setId: string) {
  return quizSets.find((set) => set.id === setId)?.title ?? setId
}

</script>

<template>
  <div class="quiz-page">
    <section class="page-hero page-hero--quiz">
      <div class="container page-hero__grid">
        <div>
          <p class="eyebrow">SELF ASSESSMENT / 测验</p>
          <h1>把“看懂了”<br /><em>变成“选得对”</em></h1>
          <p class="page-hero__lede">
            {{ questionCount }} 道题覆盖 Python 基础（对象模型、字符串、容器与推导式）、函数与迭代器、类与协议、异常与数据持久化、并发与 asyncio、pytest 与测试策略、类型注解和 FastAPI 请求生命周期、数据分析（缺失值与 dtype、merge 校验、时区与期间对比、A/B 实验统计）、SQL 建模与迁移，以及 CLI / Git / 依赖锁定与 CI 工程协作。提交后立即看到答案与解析，每个选项为什么错也要能说清。
          </p>
          <div class="page-hero__actions">
            <RouterLink class="btn btn--primary" to="/quiz/mixed">挑战综合测验 <span aria-hidden="true">→</span></RouterLink>
            <span class="page-hero__meta">80% 及格 · 每题解析 · 可重复作答</span>
          </div>
        </div>
        <div class="quiz-hero-stats">
          <div><strong>{{ questionCount }}</strong><span>题库题目</span></div>
          <div><strong>{{ progress.quiz.attempts }}</strong><span>已完成次数</span></div>
          <div><strong>{{ progress.quiz.best }}%</strong><span>历史最佳</span></div>
        </div>
      </div>
    </section>

    <section class="section section--mistakes">
      <div class="container review-notebook">
        <div class="review-notebook__intro">
          <span class="eyebrow">MISTAKE LOG / 错题本</span>
          <h2>{{ reviewItems.length ? `${reviewItems.length} 道题还没真正弄懂` : '答错的题，会留在这里' }}</h2>
          <p>
            每次提交答案都会自动记录：答错就收入错题本，之后在任意测验里答对同一道题会自动移除。错题按 1 / 3 / 7 天间隔到期提醒复习，重练每次最多取最近 {{ REVIEW_SESSION_LIMIT }} 道，成绩不计入测验历史。
            <template v-if="dueReviewCount > 0"> 目前有 {{ dueReviewCount }} 道已到期。</template>
          </p>
          <div class="review-notebook__actions">
            <RouterLink v-if="reviewItems.length" class="btn btn--primary btn--small" to="/quiz/review">
              重练错题 <span aria-hidden="true">→</span>
            </RouterLink>
            <RouterLink v-else class="btn btn--outline btn--small" to="/quiz/basics">先做 Python 基础测验</RouterLink>
            <RouterLink v-if="reviewItems.length" class="text-link" to="/progress">在学习进度里查看全部 →</RouterLink>
          </div>
        </div>
        <div class="review-notebook__list">
          <ul v-if="reviewItems.length">
            <li v-for="item in reviewItems.slice(0, 4)" :key="item.record.questionId">
              <div>
                <strong>{{ item.question.prompt }}</strong>
                <span>
                  {{ setTitle(item.record.setId) }} · 答错 {{ item.record.attempts }} 次 · {{ formatDateTime(item.record.wrongAt) }}<template
                    v-if="item.schedule"
                  > · {{ item.schedule.due ? '今日待复习' : `${formatDateTime(item.schedule.dueAt)} 到期` }}</template>
                </span>
              </div>
              <b>{{ findModule(item.question.moduleId)?.label ?? item.question.moduleId }}</b>
            </li>
          </ul>
          <div v-else class="review-notebook__empty">
            <span class="empty-state__code">NO MISTAKES YET</span>
            <p>做完一组测验后，答错的题会带着解析自动收进来。这里不是惩罚，是下一次复习的入口。</p>
          </div>
          <p v-if="reviewItems.length > 4" class="review-notebook__more">
            还有 {{ reviewItems.length - 4 }} 道错题，可以在重练或学习进度里处理。
          </p>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <header class="section-head section-head--split">
          <div>
            <p class="eyebrow">CHOOSE A SET / 选择题组</p>
            <h2>{{ quizSets.length }} 组测验，覆盖 {{ courseModules.length }} 个模块</h2>
          </div>
          <p>每个模块一组题确认概念和边界；综合挑战再从全部模块均衡抽题，要求你把知识组合成方案。</p>
        </header>

        <div class="quiz-set-grid">
          <RouterLink
            v-for="(set, index) in quizSets"
            :key="set.id"
            class="quiz-set-card"
            :to="`/quiz/${set.id}`"
            :style="{ '--set-accent': set.accent }"
          >
            <div class="quiz-set-card__top">
              <span>SET {{ String(index + 1).padStart(2, '0') }}</span>
              <span>{{ set.count }} 题 · {{ set.level }}</span>
            </div>
            <h2>{{ set.title }}</h2>
            <p>{{ set.description }}</p>
            <div class="quiz-set-card__modules">{{ setModules(set) }}</div>
            <div class="quiz-set-card__foot">
              <span v-if="statsFor(set).attempts">最好 {{ statsFor(set).best }}% · {{ statsFor(set).attempts }} 次</span>
              <span v-else>尚未作答</span>
              <span>开始 <span aria-hidden="true">→</span></span>
            </div>
          </RouterLink>
        </div>
      </div>
    </section>

    <section class="section section--muted">
      <div class="container quiz-info-grid">
        <div>
          <p class="eyebrow">HOW SCORING WORKS / 计分方式</p>
          <h2>答案不是终点，解析才是</h2>
          <p>
            每次测验从对应模块中抽题，提交后立即显示正确选项与解释。多选题只有完全选对才计分，避免“蒙对一个也算对”。
          </p>
          <ul class="check-list check-list--dark">
            <li>单选题只有一个正确选项</li>
            <li>多选题必须选中全部正确项，且不能多选</li>
            <li>80% 及以上为通过，成绩保存在当前浏览器</li>
            <li>可以重复作答，历史记录保留最近 50 次</li>
          </ul>
        </div>

        <div class="attempt-panel">
          <div class="attempt-panel__head">
            <span class="eyebrow">RECENT ATTEMPTS / 最近记录</span>
            <RouterLink v-if="recentAttempts.length" to="/progress" class="text-link">全部进度 →</RouterLink>
          </div>
          <ul v-if="recentAttempts.length" class="attempt-list">
            <li v-for="attempt in recentAttempts" :key="`${attempt.at}-${attempt.setId}`">
              <div>
                <strong>{{ attempt.set?.title ?? attempt.setId }}</strong>
                <span>{{ formatDateTime(attempt.at) }}</span>
              </div>
              <div class="attempt-list__score">
                <span>{{ attempt.score }} / {{ attempt.total }}</span>
                <strong :class="{ 'is-pass': attempt.percent >= 80 }">{{ attempt.percent }}%</strong>
              </div>
            </li>
          </ul>
          <div v-else class="attempt-panel__empty">
            <span class="empty-state__code">NO ATTEMPTS YET</span>
            <p>完成第一组测验后，这里会显示成绩和最近作答时间。</p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
