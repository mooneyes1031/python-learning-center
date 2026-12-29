<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { learningPaths } from '@/data/learningPaths'
import type { LearningPathId, Lesson } from '@/types/content'
import {
  isLearningPathId,
  isLessonDone,
  isModuleDone,
  isPackDone,
  isProjectDone,
  isQuizPassed,
  isTopicDone,
  moduleShortTitle,
  readSelectedLearningPath,
  storeSelectedLearningPath,
  summarizePath,
  type PathStageSummary,
} from '@/lib/learningPath'
import { useProgressStore } from '@/stores/progress'
import ProgressRing from '@/components/ProgressRing.vue'

const props = defineProps<{ path?: LearningPathId }>()
const emit = defineEmits<{ select: [id: LearningPathId] }>()

const progress = useProgressStore()
const orderedPaths = [...learningPaths].sort((left, right) => left.order - right.order)
const fallbackId = orderedPaths[0]?.id ?? 'full'
const activeId = ref<LearningPathId>(
  isLearningPathId(props.path) ? props.path : readSelectedLearningPath(fallbackId),
)

watch(
  () => props.path,
  (value) => {
    if (isLearningPathId(value) && value !== activeId.value) activeId.value = value
  },
)

watch(activeId, (id) => {
  storeSelectedLearningPath(id)
  emit('select', id)
})

const summaries = computed(
  () => new Map(orderedPaths.map((path) => [path.id, summarizePath(path, progress.state)])),
)
const activePath = computed(
  () => orderedPaths.find((path) => path.id === activeId.value) ?? orderedPaths[0],
)
const activeSummary = computed(() => {
  const path = activePath.value
  if (!path) return null
  return summaries.value.get(path.id) ?? summarizePath(path, progress.state)
})
const categoryStats = computed(() => {
  const summary = activeSummary.value
  if (!summary) return []
  return [
    { key: 'lessons', label: '课程', done: summary.lessons.done, total: summary.lessons.total },
    { key: 'labs', label: '练习场', done: summary.labs.done, total: summary.labs.total },
    { key: 'topics', label: '专题', done: summary.topics.done, total: summary.topics.total },
    { key: 'projects', label: '项目', done: summary.projects.done, total: summary.projects.total },
    { key: 'quizzes', label: '测验', done: summary.quizzes.done, total: summary.quizzes.total },
  ].filter((item) => item.total > 0)
})

function selectPath(id: LearningPathId) {
  activeId.value = id
}

function onTabKeydown(event: KeyboardEvent, index: number) {
  const count = orderedPaths.length
  let nextIndex = index
  if (event.key === 'ArrowRight') nextIndex = (index + 1) % count
  else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count
  else if (event.key === 'Home') nextIndex = 0
  else if (event.key === 'End') nextIndex = count - 1
  else return
  event.preventDefault()
  const next = orderedPaths[nextIndex]
  if (!next) return
  activeId.value = next.id
  document.getElementById(`path-tab-${next.id}`)?.focus()
}

function explicitLessons(stage: PathStageSummary): Lesson[] {
  const covered = new Set(
    stage.resources.modules.flatMap((module) => module.lessons.map((lesson) => lesson.slug)),
  )
  return stage.resources.lessons.filter((lesson) => !covered.has(lesson.slug))
}

type ChipKind = 'module' | 'lesson' | 'lab' | 'topic' | 'project' | 'quiz'
type ChipState = 'done' | 'next' | 'todo'

function chipState(kind: ChipKind, id: string, stage: PathStageSummary): ChipState {
  const state = progress.state
  if (kind === 'module') {
    const module = stage.resources.modules.find((item) => item.id === id)
    if (module && isModuleDone(state, module)) return 'done'
  } else if (kind === 'lesson') {
    if (isLessonDone(state, id)) return 'done'
  } else if (kind === 'lab') {
    const pack = stage.resources.packs.find((item) => item.id === id)
    if (pack && isPackDone(state, pack, stage.resources.tasks)) return 'done'
  } else if (kind === 'topic') {
    const topic = stage.resources.topics.find((item) => item.slug === id)
    if (topic && isTopicDone(state, topic)) return 'done'
  } else if (kind === 'project') {
    const project = stage.resources.projects.find((item) => item.slug === id)
    if (project && isProjectDone(state, project)) return 'done'
  } else if (isQuizPassed(state, id)) {
    return 'done'
  }

  const next = stage.nextStep
  if (!next) return 'todo'
  if (kind === 'module') {
    const module = stage.resources.modules.find((item) => item.id === id)
    const isNext = Boolean(
      module &&
        next.kind === 'lesson' &&
        module.lessons.some((lesson) => `/learn/${lesson.slug}` === next.href),
    )
    return isNext ? 'next' : 'todo'
  }
  if (kind === 'lesson') return next.kind === 'lesson' && next.href === `/learn/${id}` ? 'next' : 'todo'
  if (kind === 'lab') {
    const isNext =
      next.kind === 'lab' &&
      stage.resources.tasks.some(
        (task) => task.packId === id && `/practice?task=${task.id}` === next.href,
      )
    return isNext ? 'next' : 'todo'
  }
  if (kind === 'topic') return next.kind === 'topic' && next.href === `/topics/${id}` ? 'next' : 'todo'
  if (kind === 'project') {
    return next.kind === 'project' && next.href === `/projects/${id}` ? 'next' : 'todo'
  }
  return next.kind === 'quiz' && next.href === `/quiz/${id}` ? 'next' : 'todo'
}

function chipClass(kind: ChipKind, id: string, stage: PathStageSummary) {
  const state = chipState(kind, id, stage)
  return { 'is-done': state === 'done', 'is-next': state === 'next' }
}

function chipStateLabel(kind: ChipKind, id: string, stage: PathStageSummary) {
  const state = chipState(kind, id, stage)
  if (state === 'done') return '（已完成）'
  if (state === 'next') return '（下一项）'
  return ''
}

function stageState(stage: PathStageSummary, currentStageId: string | undefined): string {
  if (stage.complete) return '已完成'
  if (stage.stage.id === currentStageId) return '当前阶段'
  if (stage.started) return '进行中'
  return '待开始'
}

function stageMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} 分钟`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours} 小时` : `${hours} 小时 ${rest} 分钟`
}

function tabSummary(pathId: LearningPathId) {
  return summaries.value.get(pathId)
}
</script>

<template>
  <div
    v-if="activePath && activeSummary"
    class="path-explorer"
    :style="{ '--path-accent': activePath.accent }"
  >
    <div class="path-tabs" role="tablist" aria-label="选择学习路线">
      <button
        v-for="(item, index) in orderedPaths"
        :id="`path-tab-${item.id}`"
        :key="item.id"
        type="button"
        role="tab"
        class="path-tab"
        :class="{ 'is-active': activeId === item.id }"
        :style="{ '--path-accent': item.accent }"
        :aria-selected="activeId === item.id"
        :aria-controls="activeId === item.id ? 'path-panel' : undefined"
        :tabindex="activeId === item.id ? 0 : -1"
        @click="selectPath(item.id)"
        @keydown="onTabKeydown($event, index)"
      >
        <span class="path-tab__index">{{ String(index + 1).padStart(2, '0') }}</span>
        <span class="path-tab__copy">
          <strong>{{ item.shortTitle }}</strong>
          <small>{{ item.stages.length }} 阶段 · 约 {{ tabSummary(item.id)?.hours ?? 0 }} 小时</small>
        </span>
        <span class="path-tab__meter">{{ tabSummary(item.id)?.percent ?? 0 }}%</span>
      </button>
    </div>

    <div
      id="path-panel"
      class="path-panel"
      role="tabpanel"
      :aria-labelledby="`path-tab-${activePath.id}`"
    >
      <div class="path-overview">
        <div class="path-overview__copy">
          <p class="eyebrow">{{ activePath.label }}</p>
          <h3>{{ activePath.title }}</h3>
          <p class="path-overview__desc">{{ activePath.description }}</p>
          <div class="path-skills" aria-label="核心能力">
            <span>核心能力</span>
            <b v-for="skill in activePath.skills" :key="skill">{{ skill }}</b>
          </div>
          <dl class="path-overview__facts">
            <div>
              <dt>适合</dt>
              <dd>{{ activePath.audience }}</dd>
            </div>
            <div>
              <dt>产出</dt>
              <dd>{{ activePath.outcome }}</dd>
            </div>
          </dl>
          <div class="path-overview__actions">
            <RouterLink
              v-if="activeSummary.nextStep"
              class="btn btn--primary btn--small"
              :to="activeSummary.nextStep.href"
            >
              {{ activeSummary.done === 0 ? '从这里开始' : '继续这条路线' }}
              <span aria-hidden="true">→</span>
            </RouterLink>
            <RouterLink v-else class="btn btn--primary btn--small" to="/progress">
              查看学习报告 <span aria-hidden="true">→</span>
            </RouterLink>
            <div v-if="activeSummary.nextStep" class="path-overview__next">
              <span>下一项 · {{ activeSummary.nextStep.kindLabel }}</span>
              <strong>{{ activeSummary.nextStep.title }}</strong>
              <small>
                阶段 {{ activeSummary.nextStep.stageIndex + 1 }} · {{ activeSummary.nextStep.stageTitle }} · 约
                {{ activeSummary.nextStep.minutes }} 分钟
              </small>
            </div>
            <div v-else class="path-overview__next">
              <span>路线已完成</span>
              <strong>这条路线上的课程、练习、专题、项目与测验都已完成。</strong>
              <small>可以切换其他路线查漏补缺，或到学习进度导出报告。</small>
            </div>
          </div>
        </div>

        <div class="path-overview__progress">
          <div class="path-overview__progress-head">
            <div class="path-overview__ring">
              <ProgressRing
                :value="activeSummary.percent"
                :size="92"
                :label="`${activePath.shortTitle}完成度 ${activeSummary.percent}%`"
              />
              <strong>{{ activeSummary.percent }}%</strong>
            </div>
            <div class="path-overview__meter">
              <span>路线完成度</span>
              <b>{{ activeSummary.done }} / {{ activeSummary.total }} 项</b>
              <small>预计约 {{ activeSummary.hours }} 小时 · 切换路线不会清空已有进度</small>
            </div>
          </div>
          <div class="path-overview__stats" aria-label="分类完成情况">
            <div v-for="item in categoryStats" :key="item.key">
              <span>{{ item.label }}</span>
              <b>{{ item.done }} / {{ item.total }}</b>
            </div>
          </div>
        </div>
      </div>

      <ol class="path-stages">
        <li
          v-for="stage in activeSummary.stages"
          :key="stage.stage.id"
          class="path-stage"
          :class="{
            'is-current': activeSummary.nextStep?.stageId === stage.stage.id,
            'is-complete': stage.complete,
            'is-started': stage.started,
          }"
        >
          <div class="path-stage__rail" aria-hidden="true">
            <span>{{ stage.complete ? '✓' : stage.stageIndex + 1 }}</span>
          </div>
          <div class="path-stage__body">
            <header class="path-stage__head">
              <div>
                <span class="path-stage__eyebrow">
                  STAGE 0{{ stage.stageIndex + 1 }} · {{ stage.percent }}%
                </span>
                <h4>{{ stage.stage.title }}</h4>
              </div>
              <span class="path-stage__state">
                {{ stageState(stage, activeSummary.nextStep?.stageId) }}
              </span>
            </header>
            <p class="path-stage__summary">{{ stage.stage.summary }}</p>
            <p class="path-stage__deliverable">{{ stage.stage.deliverable }}</p>
            <div class="path-stage__progress">
              <div
                class="progress-bar"
                role="progressbar"
                :aria-valuenow="stage.percent"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-label="`${stage.stage.title}完成度 ${stage.percent}%`"
              >
                <i :style="{ width: `${stage.percent}%` }" />
              </div>
              <small>{{ stage.done }} / {{ stage.total }} 项 · 约 {{ stageMinutes(stage.minutes) }}</small>
            </div>
            <p v-if="stage.nextStep" class="path-stage__next">
              <span>本阶段下一步 · {{ stage.nextStep.kindLabel }}</span>
              <RouterLink :to="stage.nextStep.href">
                {{ stage.nextStep.title }} <span aria-hidden="true">→</span>
              </RouterLink>
              <small>约 {{ stage.nextStep.minutes }} 分钟</small>
            </p>
            <div class="path-stage__links">
              <RouterLink
                v-for="module in stage.resources.modules"
                :key="`module-${module.id}`"
                class="path-chip path-chip--module"
                :class="chipClass('module', module.id, stage)"
                :to="{ path: '/learn', query: { module: module.id } }"
                :title="module.title"
              >
                <span>课程</span>{{ moduleShortTitle(module) }} · {{ module.lessons.length }} 节<span class="sr-only">{{
                  chipStateLabel('module', module.id, stage)
                }}</span>
              </RouterLink>
              <RouterLink
                v-for="lesson in explicitLessons(stage)"
                :key="`lesson-${lesson.slug}`"
                class="path-chip path-chip--lesson"
                :class="chipClass('lesson', lesson.slug, stage)"
                :to="`/learn/${lesson.slug}`"
              >
                <span>课程</span>{{ lesson.title }}<span class="sr-only">{{
                  chipStateLabel('lesson', lesson.slug, stage)
                }}</span>
              </RouterLink>
              <RouterLink
                v-for="pack in stage.resources.packs"
                :key="`pack-${pack.id}`"
                class="path-chip path-chip--lab"
                :class="chipClass('lab', pack.id, stage)"
                :to="`/practice?pack=${pack.id}`"
              >
                <span>练习场</span>{{ pack.label }} {{ pack.title }}<span class="sr-only">{{
                  chipStateLabel('lab', pack.id, stage)
                }}</span>
              </RouterLink>
              <RouterLink
                v-for="topic in stage.resources.topics"
                :key="`topic-${topic.slug}`"
                class="path-chip path-chip--topic"
                :class="chipClass('topic', topic.slug, stage)"
                :to="`/topics/${topic.slug}`"
              >
                <span>专题</span>{{ topic.title }}<span class="sr-only">{{
                  chipStateLabel('topic', topic.slug, stage)
                }}</span>
              </RouterLink>
              <RouterLink
                v-for="project in stage.resources.projects"
                :key="`project-${project.slug}`"
                class="path-chip path-chip--project"
                :class="chipClass('project', project.slug, stage)"
                :to="`/projects/${project.slug}`"
              >
                <span>项目</span>{{ project.title }}<span class="sr-only">{{
                  chipStateLabel('project', project.slug, stage)
                }}</span>
              </RouterLink>
              <RouterLink
                v-for="set in stage.resources.quizSets"
                :key="`quiz-${set.id}`"
                class="path-chip path-chip--quiz"
                :class="chipClass('quiz', set.id, stage)"
                :to="`/quiz/${set.id}`"
              >
                <span>测验</span>{{ set.title }}<span class="sr-only">{{
                  chipStateLabel('quiz', set.id, stage)
                }}</span>
              </RouterLink>
            </div>
          </div>
        </li>
      </ol>

      <div class="path-explorer__foot">
        <span>完成度按课程、练习、专题动作、项目步骤与测验通过情况实时计算，路线选择只保存在当前浏览器。</span>
        <div class="path-explorer__foot-links">
          <RouterLink class="text-link" to="/learn">全部课程 →</RouterLink>
          <RouterLink class="text-link" to="/progress">学习进度与报告 →</RouterLink>
        </div>
      </div>
    </div>
  </div>
</template>
