<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import LearningPathExplorer from '@/components/LearningPathExplorer.vue'
import { learningPaths } from '@/data/learningPaths'
import {
  DEFAULT_LEARNING_PATH_ID,
  normalizeLearningPathId,
  readSelectedLearningPath,
  storeSelectedLearningPath,
  summarizePath,
} from '@/lib/learningPath'
import { useProgressStore } from '@/stores/progress'
import type { LearningPathId } from '@/types/content'

const route = useRoute()
const router = useRouter()
const progress = useProgressStore()

const orderedPaths = [...learningPaths].sort((left, right) => left.order - right.order)
const initialQueryPath = normalizeLearningPathId(route.query.path)
const activeId = ref<LearningPathId>(
  initialQueryPath ?? readSelectedLearningPath(orderedPaths[0]?.id ?? DEFAULT_LEARNING_PATH_ID),
)
// 带 ?path= 深链进入时，同时记住该选择，之后回到 /paths 或首页仍保持这条路线。
if (initialQueryPath) storeSelectedLearningPath(initialQueryPath)

watch(
  () => route.query.path,
  (value) => {
    const normalized = normalizeLearningPathId(value)
    if (!normalized) return
    storeSelectedLearningPath(normalized)
    if (normalized !== activeId.value) activeId.value = normalized
  },
)

const summaries = computed(
  () => new Map(orderedPaths.map((path) => [path.id, summarizePath(path, progress.state)])),
)
const activeSummary = computed(() => {
  const path = orderedPaths.find((item) => item.id === activeId.value) ?? orderedPaths[0]
  return path ? (summaries.value.get(path.id) ?? summarizePath(path, progress.state)) : null
})
const totalStages = orderedPaths.reduce((sum, path) => sum + path.stages.length, 0)
const fullPath = orderedPaths.find((path) => path.id === 'full') ?? orderedPaths[0]
const fullHours = computed(() => (fullPath ? summarizePath(fullPath, progress.state).hours : 0))

const rules = [
  {
    title: '共享一份进度',
    text: '路线不单独保存进度，而是实时读取课程完成、练习场通过、专题动作、项目步骤与测验记录。切换路线或同时推进两条路线，已完成的证据都算数。',
  },
  {
    title: '每个阶段都有产出',
    text: '阶段不是章节列表，而是“学什么 + 做出什么”。每条路线拆成 4 个阶段，分别对应各自的能力主线与综合产出，完成产出物再进入下一阶段。',
  },
  {
    title: '下一项始终明确',
    text: '每个阶段按 课程 → 练习场 → 专题 → 项目 → 测验 的顺序推荐第一项未完成内容，首页和路线页都会给出直达入口，不用自己纠结先做哪一项。',
  },
  {
    title: '只在本地记路线选择',
    text: '你选中的路线只写入当前浏览器的 localStorage，不上传服务器；进度仍通过进度页导出 JSON 备份。也可以用 /paths?path=backend 这样的链接直接分享或收藏某条路线。',
  },
]

function choosePath(id: LearningPathId) {
  activeId.value = id
}

function onSelect(id: LearningPathId) {
  activeId.value = id
  if (normalizeLearningPathId(route.query.path) === id) return
  void router.replace({ query: { ...route.query, path: id } })
}

function goalSummary(id: LearningPathId) {
  return summaries.value.get(id)
}
</script>

<template>
  <div class="paths-page">
    <section class="page-hero page-hero--paths">
      <div class="container page-hero__grid">
        <div>
          <p class="eyebrow"><span class="eyebrow__dot" /> LEARNING PATHS / 学习路线</p>
          <h1>先选一条路线，<br /><em>再按阶段交付成果</em></h1>
          <p class="page-hero__lede">
            同样是从零学 Python，有人要补语言内功，有人要尽快交付 API，有人想用 pandas 得出结论，也有人要把测试和质量门禁补齐。这里把全站内容重新编排成
            {{ orderedPaths.length }} 条目标明确的路线，每条拆成阶段，写清产出物、验收方式和下一项该做什么。
          </p>
          <div class="page-hero__actions">
            <a class="btn btn--primary" href="#path-explorer">
              查看路线详情 <span aria-hidden="true">↓</span>
            </a>
            <RouterLink v-if="activeSummary?.nextStep" class="btn btn--outline" :to="activeSummary.nextStep.href">
              继续「{{ activeSummary.path.shortTitle }}」下一项
            </RouterLink>
            <RouterLink v-else-if="activeSummary" class="btn btn--outline" to="/progress">
              查看「{{ activeSummary.path.shortTitle }}」学习报告
            </RouterLink>
            <RouterLink class="btn btn--ghost" to="/progress">学习进度与报告</RouterLink>
          </div>
          <p class="page-hero__meta">
            {{ orderedPaths.length }} 条路线 · {{ totalStages }} 个阶段 · 完整进阶约 {{ fullHours }} 小时 · 全部路线共享同一份学习进度
          </p>
        </div>

        <aside class="paths-diagnostic" aria-labelledby="paths-diagnostic-title">
          <div class="paths-diagnostic__head">
            <span class="eyebrow">START HERE / 起点诊断</span>
            <h2 id="paths-diagnostic-title">你现在最想解决哪类问题？</h2>
            <p>选一个最接近的目标，下方路线详情会立即切换；之后随时可以换路线，已有进度不会丢失。</p>
          </div>
          <div class="paths-goals" role="group" aria-label="按目标选择学习路线">
            <button
              v-for="(item, index) in orderedPaths"
              :key="item.id"
              type="button"
              class="paths-goal"
              :class="{ 'is-active': activeId === item.id }"
              :style="{ '--path-accent': item.accent }"
              :aria-pressed="activeId === item.id"
              @click="choosePath(item.id)"
            >
              <span class="paths-goal__index">{{ String(index + 1).padStart(2, '0') }}</span>
              <span class="paths-goal__copy">
                <strong>{{ item.goal }}</strong>
                <small>
                  {{ item.shortTitle }} · {{ goalSummary(item.id)?.percent ?? 0 }}% 已完成 · 约
                  {{ goalSummary(item.id)?.hours ?? 0 }} 小时
                </small>
              </span>
              <span class="paths-goal__arrow" aria-hidden="true">→</span>
            </button>
          </div>
        </aside>
      </div>
    </section>

    <section id="path-explorer" class="paths-explorer section--anchor">
      <div class="container">
        <header class="paths-explorer__intro">
          <div>
            <p class="eyebrow">ROUTE DETAILS / 路线详情</p>
            <h2>每个阶段，都有明确的产出物</h2>
          </div>
          <p>
            当前选择：{{ activeSummary?.path.label }}。完成度由真实学习状态计算：课程按已学完节数，练习场按通过任务数，专题按有效勾选动作，项目按有效步骤，测验需任意一次达到
            80% 及格线。
          </p>
        </header>
        <LearningPathExplorer :path="activeId" @select="onSelect" />
      </div>
    </section>

    <section class="section section--muted">
      <div class="container">
        <header class="section-head section-head--split">
          <div>
            <p class="eyebrow">HOW PATHS WORK / 路线规则</p>
            <h2>路线是导航，<br /><em>不是另一份进度</em></h2>
          </div>
          <p>所有路线都指向站内真实内容，不复制课程也不另建一套打卡系统。你只需要决定目标，剩下的由进度计算和下一步推荐接管。</p>
        </header>
        <div class="paths-rules__grid">
          <article v-for="(rule, index) in rules" :key="rule.title" class="paths-rule">
            <span class="paths-rule__index">{{ String(index + 1).padStart(2, '0') }}</span>
            <h3>{{ rule.title }}</h3>
            <p>{{ rule.text }}</p>
          </article>
        </div>
        <p class="paths-rules__note">
          口径说明：测验题组以任意一次作答得分率 ≥ 80% 视为通过，错题重练不计入测验记录；项目步骤按每步约 20 分钟、测验题组按每组约 6
          分钟估算，其余课程、练习场任务与专题沿用各自标注的预计时长。切换路线只改变当前选中的路线 id，不会修改或清空任何学习进度。
        </p>
      </div>
    </section>
  </div>
</template>
