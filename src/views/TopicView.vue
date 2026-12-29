<script setup lang="ts">
import { computed, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import CodeBlock from '@/components/CodeBlock.vue'
import ProgressRing from '@/components/ProgressRing.vue'
import { findTopic, topicNeighbors } from '@/data/topics'
import { findLesson } from '@/data/courses'
import { inlineMarkdown } from '@/lib/markdown'
import { useProgressStore } from '@/stores/progress'
import type { TopicSection } from '@/types/content'

const route = useRoute()
const progress = useProgressStore()

const slug = computed(() => String(route.params.slug ?? ''))
const topic = computed(() => findTopic(slug.value))
const neighbors = computed(() => topicNeighbors(slug.value))
const stats = computed(() =>
  topic.value
    ? progress.topicStats(topic.value.slug, topic.value.checklist.length)
    : { completed: 0, total: 0, percent: 0 },
)
const doneSet = computed(() => new Set(progress.state.topics?.[slug.value] ?? []))
const related = computed(() =>
  (topic.value?.relatedLessons ?? [])
    .map((lessonSlug) => findLesson(lessonSlug))
    .filter((lesson): lesson is NonNullable<typeof lesson> => Boolean(lesson)),
)

watch(
  topic,
  (value) => {
    if (value) document.title = `${value.title} · Python 学习中心`
  },
  { immediate: true },
)

function sectionNumber(index: number): string {
  return String(index + 1).padStart(2, '0')
}

function isDone(index: number): boolean {
  return doneSet.value.has(index)
}

function clearTopic() {
  if (topic.value) progress.clearTopic(topic.value.slug)
}

function sectionCode(section: TopicSection) {
  return section.code
}
</script>

<template>
  <div v-if="topic" class="topic-page">
    <div class="container topic-breadcrumb">
      <RouterLink to="/topics">工程专题</RouterLink>
      <span aria-hidden="true">/</span>
      <span>{{ topic.category }}</span>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{{ topic.title }}</span>
    </div>

    <div class="container topic-layout">
      <article class="topic-article">
        <header class="topic-hero">
          <div class="topic-hero__meta">
            <span class="eyebrow">TOPIC {{ String(topic.order).padStart(2, '0') }} / {{ topic.category }}</span>
            <span class="level-chip" :class="`level-chip--${topic.level}`">{{ topic.level }}</span>
            <span>{{ topic.minutes }} 分钟</span>
            <span>{{ topic.sections.length }} 个分节</span>
            <span>{{ topic.checklist.length }} 项动作</span>
          </div>
          <h1>{{ topic.title }}</h1>
          <p class="topic-hero__subtitle">{{ topic.subtitle }}</p>
          <p class="topic-hero__summary">{{ topic.summary }}</p>

          <section class="topic-scenario" aria-labelledby="topic-scenario-title">
            <span id="topic-scenario-title" class="eyebrow">SCENE / 先看现场</span>
            <p v-html="inlineMarkdown(topic.scenario)" />
          </section>

          <section class="topic-outcomes" aria-labelledby="topic-outcomes-title">
            <span id="topic-outcomes-title" class="eyebrow">OUTCOMES / 读完你能</span>
            <ul>
              <li v-for="outcome in topic.outcomes" :key="outcome">{{ outcome }}</li>
            </ul>
          </section>
        </header>

        <div class="topic-body">
          <section
            v-for="(section, index) in topic.sections"
            :id="section.id"
            :key="section.id"
            class="topic-section"
          >
            <header class="topic-section__head">
              <span class="topic-section__number">{{ sectionNumber(index) }}</span>
              <h2>{{ section.title }}</h2>
            </header>

            <div class="topic-section__why">
              <span>为什么</span>
              <p v-html="inlineMarkdown(section.why)" />
            </div>

            <div class="topic-section__how">
              <span class="eyebrow">HOW / 怎么做</span>
              <ol>
                <li v-for="(step, stepIndex) in section.how" :key="stepIndex">
                  <span class="topic-section__step">{{ String(stepIndex + 1).padStart(2, '0') }}</span>
                  <p v-html="inlineMarkdown(step)" />
                </li>
              </ol>
            </div>

            <div class="topic-accept">
              <span>怎么验收</span>
              <p v-html="inlineMarkdown(section.accept)" />
            </div>

            <CodeBlock
              v-if="sectionCode(section)"
              :code="sectionCode(section)!.code"
              :lang="sectionCode(section)!.lang"
              :title="sectionCode(section)!.title"
            />
          </section>

          <section id="actions" class="topic-actions">
            <header class="topic-actions__head">
              <div>
                <span class="eyebrow">ACTION LIST / 关键动作</span>
                <h2>把“读过”变成“做过”</h2>
                <p>勾选表示已经在真实项目或环境里确认。进度只保存在当前浏览器。</p>
              </div>
              <div class="topic-actions__meter">
                <strong>{{ stats.completed }} / {{ stats.total }}</strong>
                <span>{{ stats.percent === 100 ? '全部确认' : `${stats.percent}%` }}</span>
                <div
                  class="progress-bar"
                  role="progressbar"
                  :aria-valuenow="stats.percent"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  :aria-label="`${topic.title}关键动作完成度`"
                >
                  <i :style="{ width: `${stats.percent}%` }" />
                </div>
              </div>
            </header>

            <ul class="topic-action-list">
              <li
                v-for="(action, index) in topic.checklist"
                :key="action.title"
                :class="{ 'is-done': isDone(index) }"
              >
                <input
                  :id="`topic-${topic.slug}-${index}`"
                  type="checkbox"
                  :checked="isDone(index)"
                  @change="progress.toggleTopic(topic.slug, index)"
                />
                <label :for="`topic-${topic.slug}-${index}`">
                  <strong>{{ action.title }}</strong>
                  <span>{{ action.detail }}</span>
                </label>
              </li>
            </ul>

            <button v-if="stats.completed > 0" class="btn btn--ghost btn--small" type="button" @click="clearTopic">
              清空本专题勾选
            </button>
          </section>

          <section class="topic-pitfalls">
            <span class="eyebrow">PITFALLS / 常见误区</span>
            <h2>最容易做错的几件事</h2>
            <ul>
              <li v-for="pitfall in topic.pitfalls" :key="pitfall">{{ pitfall }}</li>
            </ul>
          </section>

          <section class="topic-related">
            <div>
              <span class="eyebrow">KEEP LEARNING / 相关课程</span>
              <h2>先把这些基础补齐</h2>
            </div>
            <div class="topic-related__links">
              <RouterLink
                v-for="lesson in related"
                :key="lesson.slug"
                class="topic-related__link"
                :to="`/learn/${lesson.slug}`"
              >
                <span>{{ lesson.moduleId }}</span>
                <strong>{{ lesson.title }}</strong>
                <small>{{ lesson.minutes }} 分钟</small>
              </RouterLink>
            </div>
          </section>

          <section class="topic-references">
            <span class="eyebrow">REFERENCES / 延伸阅读</span>
            <h2>继续往下看</h2>
            <ul>
              <li v-for="reference in topic.references" :key="reference.url">
                <a :href="reference.url" target="_blank" rel="noreferrer noopener">
                  {{ reference.label }}
                  <span aria-hidden="true">↗</span>
                </a>
              </li>
            </ul>
          </section>
        </div>

        <nav class="topic-pager" aria-label="专题翻页">
          <RouterLink
            v-if="neighbors.previous"
            class="topic-pager__link topic-pager__link--prev"
            :to="`/topics/${neighbors.previous.slug}`"
          >
            <span>← 上一个专题</span>
            <strong>{{ neighbors.previous.title }}</strong>
          </RouterLink>
          <RouterLink
            v-if="neighbors.next"
            class="topic-pager__link topic-pager__link--next"
            :to="`/topics/${neighbors.next.slug}`"
          >
            <span>下一个专题 →</span>
            <strong>{{ neighbors.next.title }}</strong>
          </RouterLink>
        </nav>
      </article>

      <aside class="topic-aside">
        <div class="topic-aside__progress">
          <ProgressRing :value="stats.percent" :size="64" />
          <div>
            <span class="eyebrow">ACTIONS</span>
            <strong>{{ stats.completed }} / {{ stats.total }}</strong>
            <p>项关键动作已确认</p>
          </div>
        </div>

        <nav class="topic-toc" aria-label="本专题目录">
          <span class="eyebrow">ON THIS PAGE / 本页目录</span>
          <a
            v-for="(section, index) in topic.sections"
            :key="section.id"
            :href="`#${section.id}`"
          >
            <span>{{ sectionNumber(index) }}</span>
            {{ section.title }}
          </a>
          <a href="#actions">
            <span>+</span>
            关键动作
          </a>
        </nav>

        <div class="topic-aside__note">
          <span class="eyebrow">NOTE</span>
          <p>
            专题不是课程替代。遇到不熟的概念，先回到相关课程，再回来完成这里的验收。
          </p>
          <RouterLink class="text-link" to="/learn">回到全部课程 →</RouterLink>
        </div>
      </aside>
    </div>
  </div>

  <div v-else class="container topic-missing">
    <span class="eyebrow">404 / TOPIC</span>
    <h1>没有找到这个专题</h1>
    <p>它可能已经改名，或者链接写错了。回到专题库重新选择。</p>
    <RouterLink class="btn btn--primary" to="/topics">打开工程专题 <span aria-hidden="true">→</span></RouterLink>
  </div>
</template>
