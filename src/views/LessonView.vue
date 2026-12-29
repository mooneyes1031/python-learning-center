<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { Block } from '@/types/content'
import { findLesson, findModule, lessonNeighbors } from '@/data/courses'
import { topicsForLesson } from '@/data/topics'
import { tasksForLesson } from '@/data/pyLabs'
import { useProgressStore } from '@/stores/progress'
import { NOTE_MAX_LENGTH } from '@/lib/progress'
import ContentBlock from '@/components/ContentBlock.vue'
import ExerciseCard from '@/components/ExerciseCard.vue'
import LessonDeepDive from '@/components/LessonDeepDive.vue'
import ProgressRing from '@/components/ProgressRing.vue'

const route = useRoute()
const router = useRouter()
const progress = useProgressStore()

const slug = computed(() => String(route.params.slug ?? ''))
const lesson = computed(() => findLesson(slug.value))
const lessonContext = computed(() => lesson.value?.context)
const lessonPlain = computed(() => lesson.value?.plain)
const lessonBlocks = computed<Block[]>(() => lesson.value?.blocks ?? [])
const module = computed(() => (lesson.value ? findModule(lesson.value.moduleId) : undefined))
const neighbors = computed(() => lessonNeighbors(slug.value))
const moduleStats = computed(() => (module.value ? progress.moduleStats(module.value) : null))
const isDone = computed(() => (lesson.value ? progress.isLessonDone(lesson.value.slug) : false))
const exerciseTotal = computed(() =>
  lesson.value ? 1 + (lesson.value.deepDive?.exercises.length ?? 0) : 0,
)
const exerciseStats = computed(() =>
  progress.exerciseStats(slug.value, exerciseTotal.value),
)
const relatedTopics = computed(() =>
  lesson.value ? topicsForLesson(lesson.value.slug) : [],
)
const labTasks = computed(() => (lesson.value ? tasksForLesson(lesson.value.slug) : []))
const labPassedCount = computed(
  () => labTasks.value.filter((task) => progress.isPyLabPassed(task.id)).length,
)
const noteDraft = ref('')
const noteFeedback = ref('')
const noteLimit = NOTE_MAX_LENGTH
const isFavorite = computed(() => (lesson.value ? progress.isFavorite(lesson.value.slug) : false))
const noteDirty = computed(() =>
  lesson.value ? noteDraft.value.trim() !== progress.noteFor(lesson.value.slug) : false,
)

watch(
  lesson,
  (value) => {
    if (value) {
      document.title = `${value.title} · Python 学习中心`
      noteDraft.value = progress.noteFor(value.slug)
    }
    noteFeedback.value = ''
  },
  { immediate: true },
)

function toggleFavorite() {
  if (!lesson.value) return
  progress.toggleFavorite(lesson.value.slug)
}

function saveNote() {
  if (!lesson.value) return
  progress.saveNote(lesson.value.slug, noteDraft.value)
  noteDraft.value = progress.noteFor(lesson.value.slug)
  noteFeedback.value = '笔记已保存在当前浏览器。'
}

function clearNote() {
  if (!lesson.value) return
  progress.saveNote(lesson.value.slug, '')
  noteDraft.value = ''
  noteFeedback.value = '笔记已删除。'
}

function toggleDone() {
  if (!lesson.value) return
  progress.toggleLessonDone(lesson.value.slug)
}

function completeAndContinue() {
  if (!lesson.value) return
  progress.markLessonDone(lesson.value.slug)
  if (neighbors.value.next) {
    void router.push(`/learn/${neighbors.value.next.slug}`)
  } else {
    void router.push('/quiz')
  }
}
</script>

<template>
  <div v-if="lesson && module" class="lesson-page">
    <div class="container lesson-breadcrumb">
      <RouterLink to="/learn">课程</RouterLink>
      <span aria-hidden="true">/</span>
      <span>{{ module.title }}</span>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{{ lesson.title }}</span>
    </div>

    <div class="container lesson-layout">
      <article class="lesson-article">
        <header class="lesson-hero">
          <div class="lesson-hero__meta">
            <span class="eyebrow">{{ module.label }} · LESSON {{ String(lesson.order).padStart(2, '0') }}</span>
            <span class="level-chip" :class="`level-chip--${lesson.level}`">{{ lesson.level }}</span>
            <span>{{ lesson.minutes }} 分钟</span>
            <span v-if="lesson.deepDive">+{{ lesson.deepDive.extraMinutes }} 分钟深度</span>
            <span v-if="isDone" class="done-chip">已学完</span>
            <button
              type="button"
              class="lesson-favorite"
              :class="{ 'is-active': isFavorite }"
              :aria-pressed="isFavorite"
              @click="toggleFavorite"
            >
              <span aria-hidden="true">{{ isFavorite ? '★' : '☆' }}</span>
              {{ isFavorite ? '已收藏' : '收藏本节' }}
            </button>
          </div>
          <h1>{{ lesson.title }}</h1>
          <p class="lesson-hero__summary">{{ lesson.summary }}</p>

          <section v-if="lessonPlain" class="lesson-plain" aria-labelledby="lesson-plain-title">
            <span id="lesson-plain-title" class="eyebrow">PLAIN ENGLISH / 先用人话讲</span>
            <p class="lesson-plain__one-liner">{{ lessonPlain.oneLiner }}</p>
            <div class="lesson-plain__grid">
              <div>
                <span>打个比方</span>
                <p>{{ lessonPlain.analogy }}</p>
              </div>
              <div>
                <span>初学者常误会</span>
                <p>{{ lessonPlain.misconception }}</p>
              </div>
            </div>
          </section>

          <section v-if="lessonContext" class="lesson-context" aria-labelledby="lesson-context-title">
            <span id="lesson-context-title" class="eyebrow">WHY THIS MATTERS / 先看它解决什么问题</span>
            <p class="lesson-context__scene">{{ lessonContext.scene }}</p>
            <div class="lesson-context__grid">
              <div class="lesson-context__item">
                <span>为什么学</span>
                <p>{{ lessonContext.why }}</p>
              </div>
              <div class="lesson-context__item">
                <span>一般用在哪</span>
                <p>{{ lessonContext.where }}</p>
              </div>
              <div class="lesson-context__item">
                <span>在系统里起什么作用</span>
                <p>{{ lessonContext.role }}</p>
              </div>
            </div>
            <p class="lesson-context__foot">读完这一节，回到这里，试着不看原文回答这三个问题。</p>
          </section>

          <div class="objectives">
            <span class="eyebrow">OBJECTIVES / 本节目标</span>
            <ul>
              <li v-for="objective in lesson.objectives" :key="objective">{{ objective }}</li>
            </ul>
          </div>
        </header>

        <div class="lesson-body">
          <ContentBlock v-for="(block, index) in lessonBlocks" :key="index" :block="block" />
          <ExerciseCard
            :key="lesson.slug"
            :lesson-slug="lesson.slug"
            :index="0"
            :question="lesson.exercise.question"
            :hint="lesson.exercise.hint"
            :answer="lesson.exercise.answer"
          />
          <LessonDeepDive
            v-if="lesson.deepDive"
            :deep-dive="lesson.deepDive"
            :lesson-slug="lesson.slug"
          />
        </div>

        <section class="lesson-notes" aria-labelledby="lesson-notes-title">
          <div class="lesson-notes__head">
            <div>
              <span class="eyebrow">NOTES / 我的笔记</span>
              <h2 id="lesson-notes-title">留下你的理解，而不是只划线</h2>
              <p>笔记只保存在当前浏览器；导出学习进度时会一起备份。</p>
            </div>
            <span class="lesson-notes__count">{{ noteDraft.length }} / {{ noteLimit }}</span>
          </div>
          <label class="sr-only" :for="`lesson-note-${lesson.slug}`">本节笔记</label>
          <textarea
            :id="`lesson-note-${lesson.slug}`"
            v-model="noteDraft"
            class="lesson-notes__input"
            rows="5"
            :maxlength="noteLimit"
            placeholder="例如：这里的关键区别是……；我还想验证……"
            @input="noteFeedback = ''"
          />
          <div class="lesson-notes__actions">
            <p role="status" aria-live="polite">{{ noteFeedback }}</p>
            <div class="lesson-notes__buttons">
              <button
                v-if="progress.noteFor(lesson.slug)"
                class="btn btn--ghost btn--small"
                type="button"
                @click="clearNote"
              >
                删除笔记
              </button>
              <button
                class="btn btn--primary btn--small"
                type="button"
                :disabled="!noteDirty"
                @click="saveNote"
              >
                保存笔记
              </button>
            </div>
          </div>
        </section>

        <section class="lesson-finish">
          <div>
            <span class="eyebrow">CHECKPOINT</span>
            <h2>{{ isDone ? '这一节已经完成' : '读完了，标记一下进度' }}</h2>
            <p>标记完成后，学习进度会保存在当前浏览器。你随时可以取消。</p>
            <p v-if="lesson" class="lesson-finish__exercise-stats">
              练习自评
              <strong>{{ exerciseStats.completed }} / {{ exerciseStats.total }}</strong>
              <span>{{ exerciseStats.percent === 100 ? '全部掌握' : '没把握的可以回看上面题目' }}</span>
            </p>
          </div>
          <div class="lesson-finish__actions">
            <button class="btn btn--ghost" type="button" @click="toggleDone">
              {{ isDone ? '取消完成标记' : '标记为已学完' }}
            </button>
            <button class="btn btn--primary" type="button" @click="completeAndContinue">
              {{ neighbors.next ? '完成并继续下一节' : '完成并去做测验' }}
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </section>

        <nav class="lesson-pager" aria-label="课程翻页">
          <RouterLink v-if="neighbors.previous" class="lesson-pager__link" :to="`/learn/${neighbors.previous.slug}`">
            <span>← 上一节</span>
            <strong>{{ neighbors.previous.title }}</strong>
          </RouterLink>
          <span v-else />
          <RouterLink v-if="neighbors.next" class="lesson-pager__link lesson-pager__link--next" :to="`/learn/${neighbors.next.slug}`">
            <span>下一节 →</span>
            <strong>{{ neighbors.next.title }}</strong>
          </RouterLink>
          <RouterLink v-else class="lesson-pager__link lesson-pager__link--next" to="/quiz">
            <span>课程结束 →</span>
            <strong>去测验检查理解</strong>
          </RouterLink>
        </nav>
      </article>

      <aside class="lesson-aside">
        <div class="lesson-aside__progress">
          <ProgressRing :value="moduleStats?.percent ?? 0" :size="58" />
          <div>
            <span class="eyebrow">MODULE PROGRESS</span>
            <strong>{{ moduleStats?.completed }} / {{ moduleStats?.total }} 节</strong>
            <p>{{ module.title }}</p>
          </div>
        </div>

        <nav class="lesson-nav" aria-label="本模块课程">
          <span class="eyebrow">IN THIS MODULE</span>
          <RouterLink
            v-for="item in module.lessons"
            :key="item.slug"
            :to="`/learn/${item.slug}`"
            class="lesson-nav__link"
            :class="{ 'is-active': item.slug === lesson.slug, 'is-done': progress.isLessonDone(item.slug) }"
            :aria-current="item.slug === lesson.slug ? 'page' : undefined"
          >
            <span class="lesson-nav__mark">{{ progress.isLessonDone(item.slug) ? '✓' : String(item.order).padStart(2, '0') }}</span>
            <span>{{ item.title }}</span>
          </RouterLink>
        </nav>

        <div v-if="labTasks.length" class="lesson-aside__labs">
          <span class="eyebrow">PY LAB / 对应练习 {{ labPassedCount }}/{{ labTasks.length }}</span>
          <RouterLink v-for="task in labTasks" :key="task.id" :to="`/practice?task=${task.id}`">
            <strong>{{ task.title }}</strong>
            <span>{{ task.level }} · {{ task.minutes }} 分钟</span>
            <span :class="{ 'is-passed': progress.isPyLabPassed(task.id) }">
              {{ progress.isPyLabPassed(task.id) ? '已通过 ✓' : '去运行测试 →' }}
            </span>
          </RouterLink>
        </div>

        <div v-if="relatedTopics.length" class="lesson-aside__topics">
          <span class="eyebrow">GO DEEPER / 相关专题</span>
          <RouterLink v-for="topic in relatedTopics" :key="topic.slug" :to="`/topics/${topic.slug}`">
            <span>{{ topic.category }} · {{ topic.minutes }} 分钟</span>
            <strong>{{ topic.title }}</strong>
            <span aria-hidden="true">→</span>
          </RouterLink>
        </div>

        <RouterLink class="lesson-aside__quiz" to="/quiz">
          <span class="eyebrow">QUICK CHECK</span>
          <strong>去测验检查理解</strong>
          <span aria-hidden="true">↗</span>
        </RouterLink>
      </aside>
    </div>
  </div>

  <section v-else class="section">
    <div class="container empty-state">
      <span class="empty-state__code">404 / LESSON</span>
      <h1>没有找到这节课</h1>
      <p>链接可能已经变化，或者课程 slug 不正确。</p>
      <RouterLink class="btn btn--primary" to="/learn">回到全部课程</RouterLink>
    </div>
  </section>
</template>
