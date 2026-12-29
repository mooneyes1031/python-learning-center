<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import ProgressRing from '@/components/ProgressRing.vue'
import {
  engineeringTopics,
  topicActionCount,
  topicCategories,
  topicSectionCount,
} from '@/data/topics'
import { useProgressStore } from '@/stores/progress'
import type { Topic, TopicCategory } from '@/types/content'

const progress = useProgressStore()
const activeCategory = ref<'全部' | TopicCategory>('全部')

const filters = computed(() => ['全部', ...topicCategories] as const)
const filteredTopics = computed(() =>
  activeCategory.value === '全部'
    ? engineeringTopics
    : engineeringTopics.filter((topic) => topic.category === activeCategory.value),
)
const totalMinutes = engineeringTopics.reduce((sum, topic) => sum + topic.minutes, 0)
const nextTopic = computed(
  () =>
    engineeringTopics.find(
      (topic) => progress.topicStats(topic.slug, topic.checklist.length).percent < 100,
    ) ?? engineeringTopics[0],
)

function stats(topic: Topic) {
  return progress.topicStats(topic.slug, topic.checklist.length)
}

function categoryCount(category: '全部' | TopicCategory): number {
  if (category === '全部') return engineeringTopics.length
  return engineeringTopics.filter((topic) => topic.category === category).length
}
</script>

<template>
  <div class="topics-page">
    <section class="page-hero page-hero--topics">
      <div class="container page-hero__grid topics-hero__grid">
        <div>
          <p class="eyebrow"><span class="eyebrow__dot" /> ENGINEERING TOPICS / 工程专题</p>
          <h1>课程之外，<br /><em>把知识放进生产现场</em></h1>
          <p class="page-hero__lede">
            课程回答“这个知识点是什么”，专题回答“放进真实系统之后，怎么判断做得够不够好”。
            {{ engineeringTopics.length }} 个专题，每个都从现场问题开始，给出做法、验收标准、可勾选动作和常见误区。
          </p>
          <div class="page-hero__actions">
            <a class="btn btn--primary" href="#topic-list">
              选择专题 <span aria-hidden="true">↓</span>
            </a>
            <RouterLink v-if="nextTopic" class="btn btn--outline" :to="`/topics/${nextTopic.slug}`">
              从「{{ nextTopic.category }}」开始
            </RouterLink>
          </div>
          <p class="page-hero__meta">
            {{ engineeringTopics.length }} 个专题 · {{ topicSectionCount }} 个分节 ·
            {{ topicActionCount }} 项关键动作 · 约 {{ totalMinutes }} 分钟
          </p>
        </div>

        <aside class="topics-hero__panel" aria-labelledby="topics-progress-title">
          <div class="topics-hero__ring">
            <ProgressRing :value="progress.topics.percent" :size="108" />
            <div>
              <span class="eyebrow">TOPIC ACTIONS</span>
              <strong id="topics-progress-title">{{ progress.topics.percent }}%</strong>
              <p>{{ progress.topics.completed }} / {{ progress.topics.total }} 项已确认</p>
            </div>
          </div>
          <div class="topics-hero__next">
            <span class="eyebrow">NEXT / 下一个</span>
            <strong>{{ nextTopic?.title }}</strong>
            <p>{{ nextTopic?.subtitle }}</p>
            <RouterLink v-if="nextTopic" class="text-link" :to="`/topics/${nextTopic.slug}`">
              打开专题 →
            </RouterLink>
          </div>
          <p class="topics-hero__note">
            专题里的勾选项表示“已经在真实项目里做过并确认”，不是“读完了”。
          </p>
        </aside>
      </div>
    </section>

    <section class="section section--muted topics-method">
      <div class="container">
        <header class="section-head">
          <div>
            <p class="eyebrow">HOW TO READ / 怎么用</p>
            <h2>先看现场，再对做法</h2>
          </div>
          <p>每个专题都不是知识点罗列，而是一条从问题到验收的完整路径。最后用关键动作留下证据。</p>
        </header>
        <div class="topics-method__grid">
          <article>
            <span>01</span>
            <h3>先看现场</h3>
            <p>每个专题开头都是一个真实故障或决策场景。先判断：如果这件事发生在你的项目里，代价是什么？</p>
          </article>
          <article>
            <span>02</span>
            <h3>再对做法</h3>
            <p>分节里的“为什么”解释不做的后果，“怎么做”给出顺序，“怎么验收”让你能证明不是只读懂了。</p>
          </article>
          <article>
            <span>03</span>
            <h3>最后留证据</h3>
            <p>勾选关键动作，把它接进自己的 Python 项目、一次发布或一次演练。能在真实环境里复现，才算掌握。</p>
          </article>
        </div>
      </div>
    </section>

    <section id="topic-list" class="section section--anchor topics-index">
      <div class="container">
        <header class="section-head section-head--split">
          <div>
            <p class="eyebrow">THE LIBRARY / 专题库</p>
            <h2>{{ engineeringTopics.length }} 个方向，补齐课程盲区</h2>
          </div>
          <p>
            建议顺序：先把语言内功与并发模型补牢，再把数据一致性、Web 契约和交付实践接进现有项目。不要一次全读。
          </p>
        </header>

        <div class="topic-filter" role="group" aria-label="按类别筛选专题">
          <button
            v-for="category in filters"
            :key="category"
            type="button"
            :class="{ 'is-active': activeCategory === category }"
            :aria-pressed="activeCategory === category"
            @click="activeCategory = category"
          >
            {{ category }}
            <small>{{ categoryCount(category) }}</small>
          </button>
          <span class="topic-filter__count">显示 {{ filteredTopics.length }} 个专题</span>
        </div>

        <div class="topic-grid">
          <RouterLink
            v-for="topic in filteredTopics"
            :key="topic.slug"
            class="topic-card"
            :to="`/topics/${topic.slug}`"
          >
            <div class="topic-card__top">
              <span class="topic-card__order">{{ String(topic.order).padStart(2, '0') }}</span>
              <span class="topic-card__category">{{ topic.category }}</span>
              <span class="topic-card__level">{{ topic.level }}</span>
            </div>
            <h3>{{ topic.title }}</h3>
            <p class="topic-card__subtitle">{{ topic.subtitle }}</p>
            <p class="topic-card__summary">{{ topic.summary }}</p>
            <ul class="topic-card__outcomes">
              <li v-for="outcome in topic.outcomes.slice(0, 3)" :key="outcome">{{ outcome }}</li>
            </ul>
            <div class="topic-card__meta">
              <span>{{ topic.minutes }} 分钟</span>
              <span>{{ topic.sections.length }} 个分节</span>
              <span>{{ topic.checklist.length }} 项动作</span>
            </div>
            <div class="topic-card__progress">
              <div
                class="progress-bar"
                role="progressbar"
                :aria-valuenow="stats(topic).percent"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-label="`${topic.title}关键动作完成度`"
              >
                <i :style="{ width: `${stats(topic).percent}%` }" />
              </div>
              <small>
                {{ stats(topic).completed }} / {{ stats(topic).total }}
                {{ stats(topic).percent === 100 ? '全部确认' : '项动作已确认' }}
              </small>
            </div>
            <span class="topic-card__link">
              {{ stats(topic).completed > 0 ? '继续这个专题' : '打开专题' }}
              <span aria-hidden="true">→</span>
            </span>
          </RouterLink>
        </div>
      </div>
    </section>

    <section class="topics-final">
      <div class="container topics-final__inner">
        <div>
          <p class="eyebrow eyebrow--light">PUT IT TO WORK / 下一步</p>
          <h2>选一个专题，<br />在真实项目里留下证据。</h2>
          <p>
            读完就忘是正常的。挑一个和你当前项目最相关的专题，按“现场 → 做法 → 验收”做一遍，
            再把关键动作接进发布清单或事故复盘。
          </p>
        </div>
        <div class="topics-final__actions">
          <RouterLink class="btn btn--light" to="/projects">挑一个项目实战 <span aria-hidden="true">→</span></RouterLink>
          <RouterLink class="btn btn--ghost" to="/practice">打开 Python 练习场</RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>
