<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { PyLabPack, PyLabTask } from '@/types/content'
import { allLessons, courseModules } from '@/data/courses'
import { pyLabPacks, pyLabTasks, tasksForPack } from '@/data/pyLabs'
import { useProgressStore } from '@/stores/progress'
import { formatLabValue } from '@/lib/pyLabHarness'
import { runPyLabTask, type PyLabRunResult } from '@/lib/pyRunner'
import ProgressRing from '@/components/ProgressRing.vue'

type StatusFilter = 'all' | 'todo' | 'done'

const route = useRoute()
const router = useRouter()
const progress = useProgressStore()

const lessonTitles = new Map(allLessons.map((lesson) => [lesson.slug, lesson.title]))
const packMap = new Map(pyLabPacks.map((pack) => [pack.id, pack]))
const allTasks = pyLabTasks

const statusFilter = ref<StatusFilter>('all')
const draft = ref('')
const running = ref(false)
const runResult = ref<PyLabRunResult | null>(null)
const hintOpen = ref(false)
const solutionOpen = ref(false)
const codeId = useId()
let runToken = 0

const activePackId = computed(() => {
  const value = route.query.pack
  return typeof value === 'string' && packMap.has(value) ? value : 'all'
})

const activePack = computed<PyLabPack | undefined>(() => packMap.get(activePackId.value))

const packCounts = computed(() =>
  new Map(
    pyLabPacks.map((pack) => {
      const tasks = tasksForPack(pack.id)
      const completed = tasks.filter((task) => progress.isPyLabPassed(task.id)).length
      return [pack.id, { tasks: tasks.length, completed }] as const
    }),
  ),
)

const filteredTasks = computed(() =>
  allTasks.filter((task) => {
    if (activePackId.value !== 'all' && task.packId !== activePackId.value) return false
    if (statusFilter.value === 'done') return progress.isPyLabPassed(task.id)
    if (statusFilter.value === 'todo') return !progress.isPyLabPassed(task.id)
    return true
  }),
)

const visibleGroups = computed(() =>
  pyLabPacks
    .map((pack) => ({
      pack,
      tasks: filteredTasks.value.filter((task) => task.packId === pack.id),
    }))
    .filter((group) => group.tasks.length > 0),
)

const statusCounts = computed(() => {
  const scoped = allTasks.filter(
    (task) => activePackId.value === 'all' || task.packId === activePackId.value,
  )
  return {
    all: scoped.length,
    done: scoped.filter((task) => progress.isPyLabPassed(task.id)).length,
    todo: scoped.filter((task) => !progress.isPyLabPassed(task.id)).length,
  }
})

const activeTask = computed<PyLabTask | null>(() => {
  const id = typeof route.query.task === 'string' ? route.query.task : ''
  if (id) {
    const task = allTasks.find((item) => item.id === id)
    if (task && (activePackId.value === 'all' || task.packId === activePackId.value)) return task
  }
  return filteredTasks.value[0] ?? null
})

const activeTaskId = computed(() => activeTask.value?.id ?? '')

const packTasks = computed(() =>
  activePackId.value === 'all'
    ? allTasks
    : allTasks.filter((task) => task.packId === activePackId.value),
)

const taskIndexInPack = computed(() =>
  packTasks.value.findIndex((task) => task.id === activeTaskId.value),
)

const hasPrevTask = computed(() => taskIndexInPack.value > 0)
const hasNextTask = computed(
  () => taskIndexInPack.value >= 0 && taskIndexInPack.value < packTasks.value.length - 1,
)

const lessonTitle = computed(() =>
  activeTask.value ? lessonTitles.get(activeTask.value.lessonSlug) ?? 'Python 课程' : '',
)

const passedTests = computed(
  () => runResult.value?.results.filter((result) => result.passed).length ?? 0,
)

const allPassed = computed(
  () =>
    !!runResult.value &&
    !runResult.value.compileError &&
    !runResult.value.timedOut &&
    runResult.value.results.length > 0 &&
    runResult.value.results.every((result) => result.passed),
)

watch(
  activeTaskId,
  () => {
    runToken += 1
    running.value = false
    runResult.value = null
    hintOpen.value = false
    solutionOpen.value = false
    const task = activeTask.value
    if (!task) {
      draft.value = ''
      return
    }
    try {
      draft.value = localStorage.getItem(draftKey(task.id)) ?? task.starter
    } catch {
      draft.value = task.starter
    }
  },
  { immediate: true },
)

watch(
  [() => route.query.pack, () => route.query.task, statusFilter],
  async () => {
    const scoped = packTasks.value
    const currentId = typeof route.query.task === 'string' ? route.query.task : ''
    const visible = filteredTasks.value
    const currentInScoped = scoped.some((task) => task.id === currentId)
    if (currentInScoped) {
      if (visible.some((task) => task.id === currentId) || visible.length === 0) return
      await router.replace({ name: 'practice', query: buildQuery(visible[0].id) })
      return
    }
    const next = visible[0] ?? scoped[0]
    if (next) {
      await router.replace({ name: 'practice', query: buildQuery(next.id) })
    }
  },
)

function draftKey(taskId: string): string {
  return `python-learning-center-py-lab-draft-v1:${taskId}`
}

function buildQuery(taskId?: string, packId = activePackId.value): Record<string, string> {
  const query: Record<string, string> = {}
  if (packId !== 'all') query.pack = packId
  if (taskId) query.task = taskId
  return query
}

function saveDraft() {
  const task = activeTask.value
  if (!task) return
  try {
    const value = draft.value
    if (!value.trim() || value === task.starter) {
      localStorage.removeItem(draftKey(task.id))
    } else {
      localStorage.setItem(draftKey(task.id), value)
    }
  } catch {
    // 浏览器禁用本地存储时，草稿仍保留在当前页面会话。
  }
}

function setPack(packId: string) {
  const scoped = allTasks.filter((task) => packId === 'all' || task.packId === packId)
  const next =
    scoped.find((task) => !progress.isPyLabPassed(task.id)) ?? scoped[0] ?? allTasks[0]
  void router.replace({ name: 'practice', query: buildQuery(next.id, packId) })
}

function selectTask(taskId: string) {
  const task = allTasks.find((item) => item.id === taskId)
  if (!task) return
  void router.replace({ name: 'practice', query: buildQuery(task.id) })
}

function goRelative(offset: -1 | 1) {
  const next = packTasks.value[taskIndexInPack.value + offset]
  if (next) selectTask(next.id)
}

function showAllTasks() {
  statusFilter.value = 'all'
  setPack('all')
}

function setStatusFilter(value: StatusFilter) {
  statusFilter.value = value
}

function resetCode() {
  const task = activeTask.value
  if (!task) return
  draft.value = task.starter
  runResult.value = null
  runToken += 1
  running.value = false
  saveDraft()
}

function fillSolution() {
  const task = activeTask.value
  if (!task) return
  draft.value = task.solution
  solutionOpen.value = false
  saveDraft()
  void runTests()
}

async function runTests() {
  const task = activeTask.value
  if (!task || running.value) return
  if (!draft.value.trim()) {
    runResult.value = { compileError: '代码是空的，先写一点再运行。', results: [] }
    return
  }
  const token = ++runToken
  const code = draft.value
  running.value = true
  runResult.value = null
  try {
    const result = await runPyLabTask(task, code)
    if (token !== runToken || activeTask.value?.id !== task.id) return
    runResult.value = result
    if (
      !result.compileError &&
      !result.timedOut &&
      result.results.length > 0 &&
      result.results.every((item) => item.passed)
    ) {
      progress.markPyLabPassed(task.id)
    }
  } catch (error) {
    if (token !== runToken) return
    runResult.value = {
      compileError: error instanceof Error ? `运行失败：${error.message}` : '运行失败，请重试。',
      results: [],
    }
  } finally {
    if (token === runToken) running.value = false
  }
}

function onDraftInput(event: Event) {
  draft.value = (event.target as HTMLTextAreaElement).value
  saveDraft()
}

function onEditorKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault()
    void runTests()
  }
}

async function scrollToWorkspace() {
  await nextTick()
  document.getElementById('practice-workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <div class="practice-page">
    <section class="page-hero page-hero--practice">
      <div class="container page-hero__grid">
        <div>
          <p class="eyebrow"><span class="eyebrow__dot" /> PY LAB / Python 综合练习场</p>
          <h1>看懂不算会，<br /><em>让测试跑绿</em></h1>
          <p class="page-hero__lede">
            {{ allTasks.length }} 道可运行任务分成 {{ pyLabPacks.length }} 个题包，覆盖 {{ courseModules.length }} 个 Python 模块的 {{ allLessons.length }} 节课：从类型判断、字符串清洗、分页与字典合并，到闭包、生成器、类与协议、sqlite3 事务、并发退避、pytest 替身、FastAPI 边界校验，再到数据清洗、整数分 KPI、自然周滚动与质量门禁。在浏览器里直接写 Python 函数，测试逐条给出期望与实际，全部通过后自动记入学习进度；pandas 与 DuckDB 的真实分析项目可在本机 Python 运行。
          </p>
          <div class="page-hero__actions">
            <a class="btn btn--primary" href="#practice-workspace" @click="scrollToWorkspace">
              直接开始练习 <span aria-hidden="true">↓</span>
            </a>
            <RouterLink class="btn btn--outline" to="/learn">回看 Python 课程</RouterLink>
          </div>
          <p class="page-hero__meta">
            代码在浏览器 Web Worker 内由 Pyodide 执行 · 不访问网络 · 通过记录可随进度 JSON 导出
          </p>
        </div>
        <div class="page-hero__panel">
          <ProgressRing :value="progress.pyLabs.percent" :size="88" />
          <div>
            <span class="eyebrow">PY LAB PROGRESS</span>
            <strong>{{ progress.pyLabs.percent }}%</strong>
            <p>{{ progress.pyLabs.completed }} / {{ progress.pyLabs.total }} 道任务已通过</p>
          </div>
        </div>
      </div>
    </section>

    <section id="practice-workspace" class="section practice-section">
      <div class="container">
        <div class="practice-packs" role="group" aria-label="按题包筛选">
          <button
            class="practice-pack"
            :class="{ 'is-active': activePackId === 'all' }"
            type="button"
            :aria-pressed="activePackId === 'all'"
            @click="setPack('all')"
          >
            <span class="practice-pack__label">ALL PACKS</span>
            <strong>全部任务</strong>
            <small>{{ progress.pyLabs.completed }} / {{ progress.pyLabs.total }} 已通过</small>
          </button>
          <button
            v-for="pack in pyLabPacks"
            :key="pack.id"
            class="practice-pack"
            :class="{ 'is-active': activePackId === pack.id }"
            :style="{ '--pack-accent': pack.accent }"
            type="button"
            :aria-pressed="activePackId === pack.id"
            @click="setPack(pack.id)"
          >
            <span class="practice-pack__label">{{ pack.label }}</span>
            <strong>{{ pack.title }}</strong>
            <small>
              {{ packCounts.get(pack.id)?.completed ?? 0 }} / {{ packCounts.get(pack.id)?.tasks ?? 0 }} 已通过
            </small>
          </button>
        </div>

        <p v-if="activePack" class="practice-pack-note">
          <strong>{{ activePack.label }} · {{ activePack.title }}</strong>
          {{ activePack.description }}
        </p>

        <div class="practice-layout">
          <aside class="practice-sidebar" aria-label="练习题目列表">
            <div class="practice-sidebar__head">
              <div>
                <span class="eyebrow">TASKS / 题目列表</span>
                <h2>{{ activePack ? activePack.title : '全部题包' }}</h2>
              </div>
              <span class="practice-count">{{ filteredTasks.length }} / {{ statusCounts.all }} 题</span>
            </div>

            <div class="practice-status-filter" role="group" aria-label="按完成状态筛选">
              <button
                type="button"
                :class="{ 'is-active': statusFilter === 'all' }"
                :aria-pressed="statusFilter === 'all'"
                @click="setStatusFilter('all')"
              >
                全部
              </button>
              <button
                type="button"
                :class="{ 'is-active': statusFilter === 'todo' }"
                :aria-pressed="statusFilter === 'todo'"
                @click="setStatusFilter('todo')"
              >
                待完成 {{ statusCounts.todo }}
              </button>
              <button
                type="button"
                :class="{ 'is-active': statusFilter === 'done' }"
                :aria-pressed="statusFilter === 'done'"
                @click="setStatusFilter('done')"
              >
                已通过 {{ statusCounts.done }}
              </button>
            </div>

            <div v-if="visibleGroups.length" class="practice-task-list">
              <div v-for="group in visibleGroups" :key="group.pack.id" class="practice-group">
                <div class="practice-group__head">
                  <span>{{ group.pack.label }}</span>
                  <strong>{{ group.pack.title }}</strong>
                </div>
                <button
                  v-for="task in group.tasks"
                  :key="task.id"
                  class="practice-task"
                  :class="{
                    'is-active': activeTask?.id === task.id,
                    'is-passed': progress.isPyLabPassed(task.id),
                  }"
                  type="button"
                  :aria-current="activeTask?.id === task.id ? 'true' : undefined"
                  @click="selectTask(task.id)"
                >
                  <span class="practice-task__status" aria-hidden="true">
                    {{ progress.isPyLabPassed(task.id) ? '✓' : '○' }}
                  </span>
                  <span class="practice-task__copy">
                    <strong>{{ task.title }}</strong>
                    <small>{{ task.level }} · {{ task.minutes }} 分钟</small>
                    <span class="sr-only">{{
                      progress.isPyLabPassed(task.id) ? '，已通过' : '，待完成'
                    }}</span>
                  </span>
                </button>
              </div>
            </div>
            <p v-else class="practice-sidebar__empty">
              {{ statusFilter === 'done' ? '这个题包还没有已通过的任务，先挑一题跑通测试。' : '这个题包下的任务已经全部通过，可以切回“全部”重跑复习。' }}
            </p>
          </aside>

          <article v-if="activeTask" class="practice-workspace">
            <header class="practice-workspace__head">
              <div class="practice-workspace__meta">
                <span class="eyebrow">
                  {{ packMap.get(activeTask.packId)?.label }} · {{ activeTask.level }} · {{ activeTask.minutes }} 分钟
                </span>
                <span v-if="progress.isPyLabPassed(activeTask.id)" class="done-chip">已通过</span>
              </div>
              <h2>{{ activeTask.title }}</h2>
              <div class="practice-workspace__links">
                <RouterLink class="text-link" :to="`/learn/${activeTask.lessonSlug}`">
                  对应课程：{{ lessonTitle }} →
                </RouterLink>
                <span class="practice-workspace__nav">
                  <button type="button" :disabled="!hasPrevTask" @click="goRelative(-1)">← 上一题</button>
                  <button type="button" :disabled="!hasNextTask" @click="goRelative(1)">下一题 →</button>
                </span>
              </div>
            </header>

            <p class="practice-prompt">{{ activeTask.prompt }}</p>

            <section class="practice-requirements" aria-label="题目要求">
              <span class="eyebrow">REQUIREMENTS / 验收要求</span>
              <ul>
                <li v-for="requirement in activeTask.requirements" :key="requirement">
                  {{ requirement }}
                </li>
              </ul>
            </section>

            <div class="practice-editor">
              <div class="practice-editor__bar">
                <label :for="codeId">实现入口 <code>{{ activeTask.entry }}</code></label>
                <span>{{ draft.split('\n').length }} 行 · Ctrl / ⌘ + Enter 运行</span>
              </div>
              <textarea
                :id="codeId"
                :value="draft"
                class="practice-editor__input"
                rows="14"
                spellcheck="false"
                autocomplete="off"
                autocapitalize="off"
                wrap="off"
                aria-label="练习代码编辑器"
                @input="onDraftInput"
                @keydown="onEditorKeydown"
              />
            </div>

            <div class="practice-actions">
              <button class="btn btn--primary" type="button" :disabled="running" @click="runTests">
                {{ running ? '正在运行测试…' : '运行测试' }}
              </button>
              <button
                class="btn btn--ghost btn--small"
                type="button"
                :aria-expanded="hintOpen"
                @click="hintOpen = !hintOpen"
              >
                {{ hintOpen ? '收起提示' : '看提示' }}
              </button>
              <button
                class="btn btn--outline btn--small"
                type="button"
                :aria-expanded="solutionOpen"
                @click="solutionOpen = !solutionOpen"
              >
                {{ solutionOpen ? '收起参考答案' : '查看参考答案' }}
              </button>
              <button class="btn btn--ghost btn--small" type="button" @click="resetCode">
                重置为初始代码
              </button>
            </div>

            <div v-if="hintOpen" class="practice-note practice-note--hint">
              <strong>提示</strong>
              <p>{{ activeTask.hint }}</p>
            </div>

            <div v-if="solutionOpen" class="practice-note practice-note--solution">
              <strong>参考答案（{{ activeTask.entry }}）</strong>
              <pre><code>{{ activeTask.solution }}</code></pre>
              <p>{{ activeTask.explanation }}</p>
              <button class="btn btn--dark btn--small" type="button" @click="fillSolution">
                填入参考代码并运行
              </button>
            </div>

            <div class="practice-results" aria-live="polite">
              <p v-if="running" class="practice-results__running">
                Web Worker 正在用 Pyodide 执行 Python 并逐项断言，首次运行需要加载运行时，请稍候…
              </p>
              <template v-else-if="runResult">
                <div v-if="runResult.compileError" class="practice-banner practice-banner--error" role="alert">
                  <strong>代码没有通过编译或找不到入口</strong>
                  <p>{{ runResult.compileError }}</p>
                </div>
                <div v-else-if="runResult.timedOut" class="practice-banner practice-banner--error" role="alert">
                  <strong>运行超时</strong>
                  <p>可能是死循环、无限递归或阻塞操作。检查 while / for 的退出条件和递归终止条件后再试一次；超时后运行时已自动重建。</p>
                </div>
                <template v-else>
                  <div
                    v-if="allPassed"
                    class="practice-banner practice-banner--ok"
                    role="status"
                  >
                    <strong>全部 {{ runResult.results.length }} 项测试通过，已记录到学习进度。</strong>
                    <p>{{ activeTask.explanation }}</p>
                  </div>
                  <div v-else class="practice-banner practice-banner--warn" role="status">
                    <strong>
                      {{ passedTests }} / {{ runResult.results.length }} 项通过，还差
                      {{ runResult.results.length - passedTests }} 项。
                    </strong>
                    <p>按下面的失败信息逐条修正，再运行一次。不要只看期望值，先想清楚边界情况。</p>
                  </div>

                  <ol class="practice-test-list">
                    <li
                      v-for="(result, index) in runResult.results"
                      :key="`${activeTask.id}-${index}`"
                      :class="result.passed ? 'is-passed' : 'is-failed'"
                    >
                      <span class="practice-test__mark" aria-hidden="true">
                        {{ result.passed ? '✓' : '✕' }}
                      </span>
                      <div class="practice-test__body">
                        <div class="practice-test__head">
                          <strong>{{ result.name }}</strong>
                          <span>{{ result.passed ? '通过' : '未通过' }}</span>
                        </div>
                        <template v-if="!result.passed">
                          <p v-if="result.error" class="practice-test__error">
                            运行出错：{{ result.error }}
                          </p>
                          <dl v-else class="practice-test__compare">
                            <div>
                              <dt>期望</dt>
                              <dd><code>{{ formatLabValue(result.expected) }}</code></dd>
                            </div>
                            <div>
                              <dt>实际</dt>
                              <dd><code>{{ formatLabValue(result.actual) }}</code></dd>
                            </div>
                          </dl>
                        </template>
                      </div>
                    </li>
                  </ol>
                </template>
              </template>
              <p v-else class="practice-results__idle">
                还没有运行测试。写好函数后点「运行测试」，这里会逐条显示通过或失败原因；
                卡住时可以先看提示，再对照参考答案检查自己的思路。
              </p>
            </div>
          </article>

          <div v-else class="empty-state practice-empty">
            <span class="empty-state__code">0 TASKS</span>
            <h2>这个筛选下没有任务</h2>
            <p>换一个题包，或者把完成状态切回“全部”。</p>
            <button class="btn btn--primary" type="button" @click="showAllTasks">查看全部任务</button>
          </div>
        </div>

        <p class="practice-footnote">
          通过的题目会记入当前浏览器的学习进度，可在
          <RouterLink to="/progress">学习进度</RouterLink>
          页查看完成度、导出备份，或在另一台设备合并导入。
        </p>
      </div>
    </section>
  </div>
</template>
