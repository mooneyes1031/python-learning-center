<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { allLessons, courseModules, totalLessonMinutes } from '@/data/courses'
import { pyLabTasks } from '@/data/pyLabs'
import { useProgressStore } from '@/stores/progress'
import { lessonBodyText } from '@/lib/lessonText'
import ProgressRing from '@/components/ProgressRing.vue'
import type { Lesson } from '@/types/content'

const route = useRoute()
const router = useRouter()
const progress = useProgressStore()
const query = ref(typeof route.query.q === 'string' ? route.query.q : '')

function lessonHaystack(lesson: Lesson): string {
  const { context, plain, deepDive } = lesson
  return [
    lesson.title,
    lesson.summary,
    lesson.tags.join(' '),
    lesson.objectives.join(' '),
    lessonBodyText(lesson),
    context.scene,
    context.why,
    context.where,
    context.role,
    plain.oneLiner,
    plain.analogy,
    plain.misconception,
    deepDive.scenario,
    ...deepDive.troubleshooting.flatMap((row) => [
      row.symptom,
      row.likelyCause,
      row.action,
      row.plain ?? '',
    ]),
    ...deepDive.checklist.flatMap((item) => [item.text, item.note ?? '']),
    ...deepDive.exercises.flatMap((item) => [item.question, item.hint, item.answer]),
  ]
    .join(' ')
    .toLowerCase()
}

const lessonHaystacks = new Map(allLessons.map((lesson) => [lesson.slug, lessonHaystack(lesson)]))

watch(
  () => route.query.q,
  (value) => {
    query.value = typeof value === 'string' ? value : ''
  },
)

const activeModule = computed(() => {
  const value = route.query.module
  return typeof value === 'string' && courseModules.some((module) => module.id === value)
    ? value
    : 'all'
})

const groups = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  return courseModules
    .filter((module) => activeModule.value === 'all' || module.id === activeModule.value)
    .map((module) => ({
      module,
      lessons: module.lessons.filter(
        (lesson) => !keyword || (lessonHaystacks.get(lesson.slug) ?? '').includes(keyword),
      ),
    }))
    .filter((group) => group.lessons.length > 0)
})

const resultCount = computed(() => groups.value.reduce((sum, group) => sum + group.lessons.length, 0))

const labPassed = computed(() => pyLabTasks.filter((task) => progress.isPyLabPassed(task.id)).length)
const firstLabTask = computed(
  () => pyLabTasks.find((task) => !progress.isPyLabPassed(task.id)) ?? pyLabTasks[0],
)
const moduleLabs = computed(() => {
  const result: Record<string, { passed: number; total: number }> = {}
  for (const module of courseModules) {
    const slugs = new Set(module.lessons.map((lesson) => lesson.slug))
    const tasks = pyLabTasks.filter((task) => slugs.has(task.lessonSlug))
    result[module.id] = {
      passed: tasks.filter((task) => progress.isPyLabPassed(task.id)).length,
      total: tasks.length,
    }
  }
  return result
})

function setModule(id: string) {
  const nextQuery: Record<string, string> = {}
  if (id !== 'all') nextQuery.module = id
  const keyword = query.value.trim()
  if (keyword) nextQuery.q = keyword
  void router.replace({
    name: 'learn',
    query: nextQuery,
  })
}

function clearFilters() {
  query.value = ''
  void router.replace({ name: 'learn' })
}
</script>

<template>
  <div class="learn-page">
    <section class="page-hero page-hero--learn">
      <div class="container page-hero__grid">
        <div>
          <p class="eyebrow">COURSE LIBRARY / 课程</p>
          <h1>把 Python 拆成<br /><em>可检查的知识点</em></h1>
          <p class="page-hero__lede">
            从对象绑定与可变性开始，走完函数与迭代器、类与协议、异常与数据持久化、并发与 asyncio、pytest 与替身，最后进入类型边界和 FastAPI 请求生命周期。每节课先用人话和日常类比讲清它解决什么问题，再进入代码、故障模式和上线检查清单。
          </p>
          <div class="page-hero__actions">
            <RouterLink class="btn btn--primary" :to="progress.nextLesson ? `/learn/${progress.nextLesson.slug}` : '/quiz'">
              {{ progress.nextLesson ? '继续下一节' : '课程已全部完成' }}
              <span aria-hidden="true">→</span>
            </RouterLink>
            <span class="page-hero__meta">{{ totalLessonMinutes }} 分钟 · {{ courseModules.length }} 个模块 · {{ allLessons.length }} 节</span>
          </div>
        </div>
        <div class="page-hero__panel">
          <ProgressRing :value="progress.course.percent" :size="88" />
          <div>
            <span class="eyebrow">YOUR PROGRESS</span>
            <strong>{{ progress.course.percent }}%</strong>
            <p>{{ progress.course.completed }} / {{ progress.course.total }} 节已完成</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container learn-layout">
        <aside class="learn-aside" aria-label="课程筛选与进度">
          <div class="learn-aside__card">
            <span class="eyebrow">MODULES</span>
            <button
              class="module-filter"
              :class="{ 'is-active': activeModule === 'all' }"
              type="button"
              :aria-pressed="activeModule === 'all'"
              @click="setModule('all')"
            >
              <span>全部课程</span><b>{{ allLessons.length }}</b>
            </button>
            <button
              v-for="module in courseModules"
              :key="module.id"
              class="module-filter"
              :class="{ 'is-active': activeModule === module.id }"
              type="button"
              :aria-pressed="activeModule === module.id"
              @click="setModule(module.id)"
            >
              <span>{{ module.title }}</span><b>{{ module.lessons.length }}</b>
            </button>
          </div>

          <div class="learn-aside__note">
            <span class="eyebrow">NEXT STEP</span>
            <strong>{{ progress.nextLesson?.title ?? '全部完成' }}</strong>
            <p v-if="progress.nextLesson">{{ progress.nextLesson.summary }}</p>
            <p v-else>可以去做综合测验，或者从五个项目里挑一个完整实现；LedgerFlow 与零售分析项目都可以直接在本机 Python 环境运行。</p>
            <RouterLink v-if="progress.nextLesson" class="text-link" :to="`/learn/${progress.nextLesson.slug}`">
              继续阅读 →
            </RouterLink>
            <RouterLink v-else class="text-link" to="/projects">去项目实战 →</RouterLink>
          </div>

          <div class="learn-aside__note learn-aside__lab">
            <span class="eyebrow">PY LAB / 练习场</span>
            <strong>把每节课写成能跑通测试的函数</strong>
            <p>
              {{ pyLabTasks.length }} 道浏览器内任务，覆盖 {{ courseModules.length }} 个模块的关键知识点。已通过
              {{ labPassed }} / {{ pyLabTasks.length }} 道，测试全绿才会记入进度。
            </p>
            <RouterLink
              class="text-link"
              :to="firstLabTask ? `/practice?task=${firstLabTask.id}` : '/practice'"
            >
              {{ labPassed === 0 ? '去写第一道题' : '继续未通过的题' }} →
            </RouterLink>
          </div>
        </aside>

        <div class="learn-main">
          <div class="learn-toolbar">
            <label class="search-field">
              <span class="sr-only">在课程中搜索</span>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <circle cx="8.5" cy="8.5" r="5.2" fill="none" stroke="currentColor" stroke-width="1.6" />
                <path d="m12.4 12.4 4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
              </svg>
              <input v-model="query" type="search" placeholder="搜索标题、标签或知识点…" autocomplete="off" />
            </label>
            <span class="learn-toolbar__count">{{ resultCount }} 节</span>
          </div>

          <div v-if="groups.length === 0" class="empty-state">
            <span class="empty-state__code">0 RESULTS</span>
            <h2>没有匹配的课程</h2>
            <p>试试「闭包」「生成器」「事务」「幂等」这样的关键词，或者清除模块筛选。</p>
            <button class="btn btn--outline" type="button" @click="clearFilters">清除筛选</button>
          </div>

          <section v-for="group in groups" :key="group.module.id" class="lesson-group">
            <header class="lesson-group__head">
              <div>
                <span class="eyebrow">{{ group.module.label }}</span>
                <h2>{{ group.module.title }}</h2>
                <p>{{ group.module.description }}</p>
              </div>
              <div class="lesson-group__progress">
                <span>{{ progress.moduleStats(group.module).completed }} / {{ group.module.lessons.length }}</span>
                <div aria-hidden="true"><i :style="{ width: `${progress.moduleStats(group.module).percent}%` }" /></div>
                <RouterLink
                  v-if="moduleLabs[group.module.id]?.total"
                  class="text-link"
                  to="/practice"
                >
                  练习场 {{ moduleLabs[group.module.id].passed }}/{{ moduleLabs[group.module.id].total }} →
                </RouterLink>
              </div>
            </header>

            <div class="lesson-list">
              <RouterLink
                v-for="lesson in group.lessons"
                :key="lesson.slug"
                class="lesson-row"
                :class="{ 'is-done': progress.isLessonDone(lesson.slug) }"
                :to="`/learn/${lesson.slug}`"
              >
                <span class="lesson-row__num">{{ String(lesson.order).padStart(2, '0') }}</span>
                <div class="lesson-row__copy">
                  <div class="lesson-row__title">
                    <h3>{{ lesson.title }}</h3>
                    <span v-if="progress.isLessonDone(lesson.slug)" class="done-chip">已学完</span>
                  </div>
                  <p>{{ lesson.plain.oneLiner }}</p>
                  <div class="tag-row">
                    <span v-for="tag in lesson.tags" :key="tag">{{ tag }}</span>
                  </div>
                </div>
                <div class="lesson-row__meta">
                  <span>{{ lesson.minutes }} 分钟</span>
                  <span class="level-chip" :class="`level-chip--${lesson.level}`">{{ lesson.level }}</span>
                  <span class="lesson-row__arrow" aria-hidden="true">→</span>
                </div>
              </RouterLink>
            </div>
          </section>
        </div>
      </div>
    </section>
  </div>
</template>
