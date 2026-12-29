<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { quizQuestions, findQuizSet } from '@/data/quizzes'
import {
  REVIEW_SESSION_LIMIT,
  buildQuizQuestions,
  buildReviewQuestions,
  isQuestionCorrect,
  quizSeed,
  scoreQuiz,
  toQuizAttempt,
  type QuizAnswers,
} from '@/lib/quiz'
import { useProgressStore } from '@/stores/progress'
import type { QuizQuestion, QuizSet } from '@/types/content'
import CodeBlock from '@/components/CodeBlock.vue'
import ProgressRing from '@/components/ProgressRing.vue'

type Stage = 'intro' | 'playing' | 'result'

const route = useRoute()
const progress = useProgressStore()
const setId = computed(() => String(route.params.setId ?? ''))
const isReview = computed(() => setId.value === 'review')
const reviewSet = computed<QuizSet>(() => ({
  id: 'review',
  title: '错题重练',
  description: '只练你答错过的题。答对后会自动从错题本移除，重练成绩不计入测验历史。',
  moduleIds: [],
  count: Math.min(progress.quizReviewCount, REVIEW_SESSION_LIMIT),
  level: '进阶',
  accent: '#956017',
}))
const set = computed(() => (isReview.value ? reviewSet.value : findQuizSet(setId.value)))

const stage = ref<Stage>('intro')
const questions = ref<QuizQuestion[]>([])
const currentIndex = ref(0)
const selected = ref<string[]>([])
const submitted = ref(false)
const answers = ref<QuizAnswers>({})
const result = ref<ReturnType<typeof scoreQuiz> | null>(null)
const recorded = ref(false)
const quizTop = ref<HTMLElement | null>(null)
const headingRef = ref<HTMLElement | null>(null)

const current = computed(() => questions.value[currentIndex.value])
const currentCorrect = computed(() =>
  current.value ? isQuestionCorrect(current.value, selected.value) : false,
)
const progressPercent = computed(() =>
  questions.value.length === 0 ? 0 : Math.round(((currentIndex.value + (submitted.value ? 1 : 0)) / questions.value.length) * 100),
)
const answerLetters = computed(() => {
  if (!current.value) return ''
  return current.value.correct
    .map((id) => {
      const index = current.value?.options.findIndex((option) => option.id === id) ?? -1
      return index >= 0 ? String.fromCharCode(65 + index) : id
    })
    .join('、')
})
const selectedLetters = computed(() => {
  if (!current.value) return ''
  return selected.value
    .map((id) => {
      const index = current.value?.options.findIndex((option) => option.id === id) ?? -1
      return index >= 0 ? String.fromCharCode(65 + index) : id
    })
    .join('、')
})
const sessionCount = computed(() => (stage.value === 'intro' ? set.value?.count ?? 0 : questions.value.length))
const reviewEmpty = computed(() => isReview.value && reviewSet.value.count === 0)

watch(
  set,
  (value) => {
    if (value) document.title = `${value.title} · Python 学习中心`
  },
  { immediate: true },
)

function start() {
  if (!set.value) return
  if (isReview.value) {
    const ids = progress.quizReview.map((record) => record.questionId)
    questions.value = buildReviewQuestions(ids, quizQuestions, quizSeed('review'))
  } else {
    questions.value = buildQuizQuestions(set.value, quizQuestions, quizSeed(set.value.id))
  }
  if (questions.value.length === 0) return
  currentIndex.value = 0
  selected.value = []
  answers.value = {}
  submitted.value = false
  result.value = null
  recorded.value = false
  stage.value = 'playing'
  void nextTick(() => quizTop.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

function selectOption(optionId: string) {
  if (!current.value || submitted.value) return
  if (current.value.type === 'single') {
    selected.value = [optionId]
  } else {
    selected.value = selected.value.includes(optionId)
      ? selected.value.filter((id) => id !== optionId)
      : [...selected.value, optionId]
  }
}

function submit() {
  if (!current.value || selected.value.length === 0 || submitted.value) return
  const correct = isQuestionCorrect(current.value, selected.value)
  const existing = progress.state.quizReview[current.value.id]
  answers.value = { ...answers.value, [current.value.id]: [...selected.value] }
  progress.recordReviewAnswer({
    questionId: current.value.id,
    setId: existing?.setId ?? (isReview.value ? 'mixed' : setId.value),
    correct,
  })
  submitted.value = true
}

function primaryAction() {
  if (!submitted.value) {
    submit()
    return
  }
  if (currentIndex.value < questions.value.length - 1) {
    currentIndex.value += 1
    const next = current.value
    selected.value = next ? [...(answers.value[next.id] ?? [])] : []
    submitted.value = next ? next.id in answers.value : false
    void nextTick(() => {
      headingRef.value?.focus()
      quizTop.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  } else {
    finish()
  }
}

function finish() {
  if (!set.value || recorded.value) return
  const nextResult = scoreQuiz(questions.value, answers.value)
  result.value = nextResult
  stage.value = 'result'
  recorded.value = true
  if (!isReview.value) progress.recordQuizAttempt(toQuizAttempt(set.value, nextResult))
  void nextTick(() => quizTop.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

function optionClass(optionId: string) {
  if (!submitted.value || !current.value) {
    return selected.value.includes(optionId) ? 'is-selected' : ''
  }
  if (current.value.correct.includes(optionId)) return 'is-correct'
  if (selected.value.includes(optionId)) return 'is-wrong'
  return 'is-muted'
}

function reviewClass(questionId: string) {
  const detail = result.value?.details.find((item) => item.questionId === questionId)
  return detail?.correct ? 'is-correct' : 'is-wrong'
}

function inReview(questionId: string) {
  return Boolean(progress.state.quizReview[questionId])
}
</script>

<template>
  <div v-if="set" ref="quizTop" class="quiz-play">
    <div class="container quiz-play__top">
      <RouterLink class="back-link" to="/quiz">← 返回测验</RouterLink>
      <span class="quiz-play__set">{{ set.title }} · {{ sessionCount }} 题</span>
    </div>

    <section v-if="stage === 'intro' && reviewEmpty" class="container quiz-intro">
      <div class="quiz-intro__main" :style="{ '--set-accent': set.accent }">
        <span class="eyebrow">CLEAR / 错题本已清空</span>
        <h1>没有待重练的错题</h1>
        <p>答错的题会自动进入错题本，答对后自动移出。现在这里没有欠账，可以回到测验中心做一组新题，或者去项目里检验这些概念。</p>
        <div class="quiz-intro__actions">
          <RouterLink class="btn btn--primary" to="/quiz">返回测验中心 <span aria-hidden="true">→</span></RouterLink>
          <RouterLink class="btn btn--outline" to="/projects">去项目实战</RouterLink>
        </div>
      </div>
      <aside class="quiz-intro__aside">
        <span class="eyebrow">WHY THIS MATTERS</span>
        <h2>错题清零，不等于全都掌握</h2>
        <p>错题本只记录你答错过的题。换一组题、换一种问法仍然可能暴露盲区，所以通过之后还要能解释“为什么其他选项不对”。</p>
        <div class="quiz-intro__quote">
          <span>“</span>
          <p>真正的掌握，是换一道题问同一个概念时，你还能答对。</p>
        </div>
      </aside>
    </section>

    <section v-else-if="stage === 'intro'" class="container quiz-intro">
      <div class="quiz-intro__main" :style="{ '--set-accent': set.accent }">
        <span class="eyebrow">{{ isReview ? 'REVIEW / 重练错题' : 'READY / 准备开始' }}</span>
        <h1>{{ set.title }}</h1>
        <p>{{ set.description }}</p>
        <div class="quiz-intro__meta">
          <div><strong>{{ set.count }}</strong><span>{{ isReview ? '本次题数' : '题目数量' }}</span></div>
          <div><strong>{{ set.level }}</strong><span>难度</span></div>
          <div>
            <strong>{{ isReview ? '答对即清除' : '80%' }}</strong>
            <span>{{ isReview ? '移除规则' : '通过标准' }}</span>
          </div>
        </div>
        <div class="quiz-intro__rules">
          <h2>开始前请确认</h2>
          <ul class="check-list check-list--dark">
            <template v-if="isReview">
              <li>按最近答错时间排序，每次最多重练 {{ REVIEW_SESSION_LIMIT }} 道。</li>
              <li>答对后自动从错题本移除，答错会继续保留并累加次数。</li>
              <li>重练成绩不计入测验历史，只用于确认是否真的掌握。</li>
            </template>
            <template v-else>
              <li>题目会从对应模块中随机抽取，每次顺序不同。</li>
              <li>提交答案后立即显示解析，提交后不能修改本题。</li>
              <li>多选题必须完全选对才计分。</li>
              <li>完成后的成绩会保存到学习进度，可以重复挑战。</li>
            </template>
          </ul>
        </div>
        <button class="btn btn--primary btn--large" type="button" @click="start">
          {{ isReview ? '开始重练' : '开始答题' }} <span aria-hidden="true">→</span>
        </button>
      </div>
      <aside class="quiz-intro__aside">
        <span class="eyebrow">WHY THIS MATTERS</span>
        <h2>{{ isReview ? '错题不是收藏，是待办' : '选项相似，才是真的考试' }}</h2>
        <p v-if="isReview">重练时题目和选项顺序都会变化，避免记住“选第三个”而不是知识点。只有答对同一道题，它才会从错题本消失。</p>
        <p v-else>“==”和“is”看起来都在比较两个东西，但前者比较值、后者比较对象身份；生成器表达式和列表推导式只差一对括号，却一个惰性求值、一个立刻建表。测验会专门检查这些容易混淆的边界。</p>
        <div class="quiz-intro__quote">
          <span>“</span>
          <p>{{ isReview ? '把错题重做对，比继续刷新的题更有价值。' : '如果你只能背出定义，却说不清什么时候不该用，那还不算会。' }}</p>
        </div>
      </aside>
    </section>

    <section v-else-if="stage === 'playing' && current" class="container quiz-stage">
      <header class="quiz-stage__head">
        <div>
          <span class="eyebrow">QUESTION {{ String(currentIndex + 1).padStart(2, '0') }} / {{ String(questions.length).padStart(2, '0') }}</span>
          <h1 class="sr-only">{{ set.title }}测验</h1>
        </div>
        <span class="quiz-stage__score">{{ current.difficulty }} · {{ current.type === 'single' ? '单选' : '多选' }}</span>
      </header>
      <div class="quiz-progress" aria-hidden="true">
        <span :style="{ width: `${progressPercent}%` }" />
      </div>

      <form class="question-card" @submit.prevent="primaryAction">
        <div class="question-card__meta">
          <span>{{ current.type === 'single' ? '选择一个正确答案' : '选择所有正确答案' }}</span>
          <span>{{ selected.length }} 项已选</span>
        </div>
        <h2 ref="headingRef" tabindex="-1">{{ current.prompt }}</h2>
        <CodeBlock v-if="current.code" :code="current.code" :lang="current.lang ?? 'python'" title="代码片段" />

        <fieldset class="quiz-options" :disabled="submitted">
          <legend class="sr-only">答案选项</legend>
          <label
            v-for="(option, index) in current.options"
            :key="option.id"
            class="quiz-option"
            :class="optionClass(option.id)"
          >
            <input
              :type="current.type === 'single' ? 'radio' : 'checkbox'"
              :name="`question-${current.id}`"
              :value="option.id"
              :checked="selected.includes(option.id)"
              @change="selectOption(option.id)"
            />
            <span class="quiz-option__letter">{{ String.fromCharCode(65 + index) }}</span>
            <span class="quiz-option__text">{{ option.text }}</span>
            <span v-if="submitted && current.correct.includes(option.id)" class="quiz-option__mark">正确</span>
            <span v-else-if="submitted && selected.includes(option.id)" class="quiz-option__mark quiz-option__mark--wrong">你的选择</span>
          </label>
        </fieldset>

        <div v-if="submitted" class="quiz-feedback" :class="currentCorrect ? 'is-correct' : 'is-wrong'" role="status">
          <strong>{{ currentCorrect ? '回答正确。' : '这次没有选对。' }}</strong>
          <p>
            正确答案是 <b>{{ answerLetters }}</b>
            <template v-if="!currentCorrect">，你选择了 {{ selectedLetters }}</template>。
          </p>
          <p>{{ current.explanation }}</p>
        </div>

        <div class="question-card__actions">
          <span v-if="!submitted && selected.length === 0" class="question-card__hint">先选择一个选项，再提交答案。</span>
          <span v-else-if="!submitted" class="question-card__hint">提交后会立即显示解析。</span>
          <span v-else class="question-card__hint">理解解析后继续下一题。</span>
          <button
            class="btn btn--primary"
            type="submit"
            :disabled="!submitted && selected.length === 0"
          >
            {{ submitted ? (currentIndex < questions.length - 1 ? '下一题' : '查看结果') : '提交答案' }}
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>

      <div class="quiz-dots" aria-hidden="true">
        <span
          v-for="(question, index) in questions"
          :key="question.id"
          :class="{
            'is-current': index === currentIndex,
            'is-done': index < currentIndex,
          }"
        />
      </div>
    </section>

    <section v-else-if="stage === 'result' && result" class="container quiz-result">
      <div class="result-card" :class="{ 'is-pass': result.passed }">
        <div class="result-card__ring">
          <ProgressRing :value="result.percent" :size="136" />
          <div>
            <strong>{{ result.percent }}%</strong>
            <span>正确率</span>
          </div>
        </div>
        <div class="result-card__copy">
          <span class="eyebrow">{{ result.passed ? 'PASSED / 通过' : 'KEEP GOING / 继续加油' }}</span>
          <h1>{{ result.passed ? '这次判断得很稳。' : '有些边界还需要再看一遍。' }}</h1>
          <p v-if="isReview">
            你答对了 {{ result.correct }} / {{ result.total }} 题。
            <template v-if="progress.quizReviewCount === 0">错题本已经清空，这些题都真正过关了。</template>
            <template v-else>还有 {{ progress.quizReviewCount }} 道留在错题本，答对后才会移除。</template>
          </p>
          <p v-else>
            你答对了 {{ result.correct }} / {{ result.total }} 题。{{ result.passed ? '成绩已经保存，可以继续挑战其他题组。' : '建议先看下面的逐题解析，再重新挑战一次。' }}
          </p>
          <div class="result-card__actions">
            <button v-if="!isReview || progress.quizReviewCount > 0" class="btn btn--primary" type="button" @click="start">
              {{ isReview ? '继续重练' : '再测一次' }} <span aria-hidden="true">↻</span>
            </button>
            <RouterLink v-if="isReview" class="btn btn--outline" to="/progress">查看错题本</RouterLink>
            <RouterLink
              v-else-if="progress.quizReviewCount > 0"
              class="btn btn--outline"
              to="/quiz/review"
            >
              重练 {{ progress.quizReviewCount }} 道错题 <span aria-hidden="true">→</span>
            </RouterLink>
            <RouterLink v-else class="btn btn--outline" to="/quiz">返回测验中心</RouterLink>
            <RouterLink class="btn btn--ghost" :to="result.passed ? '/projects' : isReview ? '/quiz' : '/learn'">
              {{ result.passed ? '去项目实战' : isReview ? '返回测验中心' : '回去复习课程' }}
            </RouterLink>
          </div>
        </div>
      </div>

      <div class="result-review">
        <div class="result-review__head">
          <div>
            <span class="eyebrow">REVIEW / 逐题回看</span>
            <h2>答案与解析</h2>
          </div>
          <span>答对 {{ result.correct }} / {{ result.total }}</span>
        </div>

        <article
          v-for="(question, index) in questions"
          :key="question.id"
          class="review-card"
          :class="reviewClass(question.id)"
        >
          <div class="review-card__head">
            <span>Q{{ String(index + 1).padStart(2, '0') }} · {{ question.difficulty }}</span>
            <strong>
              {{ reviewClass(question.id) === 'is-correct' ? '✓ 正确' : inReview(question.id) ? '× 错误 · 已加入错题本' : '× 错误' }}
            </strong>
          </div>
          <h3>{{ question.prompt }}</h3>
          <div class="review-options">
            <span
              v-for="(option, optionIndex) in question.options"
              :key="option.id"
              :class="{
                'is-correct': question.correct.includes(option.id),
                'is-selected': (answers[question.id] ?? []).includes(option.id),
              }"
            >
              <b>{{ String.fromCharCode(65 + optionIndex) }}</b>
              {{ option.text }}
              <em v-if="question.correct.includes(option.id)">正确答案</em>
              <em v-else-if="(answers[question.id] ?? []).includes(option.id)">你的选择</em>
            </span>
          </div>
          <div class="review-card__explain">
            <strong>解析</strong>
            <p>{{ question.explanation }}</p>
          </div>
        </article>
      </div>
    </section>
  </div>

  <section v-else class="section">
    <div class="container empty-state">
      <span class="empty-state__code">404 / QUIZ</span>
      <h1>没有找到这组测验</h1>
      <p>请回到测验中心，选择对应模块的题组或综合挑战。</p>
      <RouterLink class="btn btn--primary" to="/quiz">回到测验中心</RouterLink>
    </div>
  </section>
</template>
