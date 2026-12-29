<script setup lang="ts">
import { computed } from 'vue'
import type { LessonDeepDive } from '@/types/content'
import { inlineMarkdown } from '@/lib/markdown'
import { useProgressStore } from '@/stores/progress'
import ExerciseCard from './ExerciseCard.vue'

const props = defineProps<{
  deepDive: LessonDeepDive
  lessonSlug: string
}>()

const progress = useProgressStore()
const checklistStats = computed(() =>
  progress.checklistStats(props.lessonSlug, props.deepDive.checklist.length),
)
const checkedItems = computed(
  () => new Set(progress.state.checklist?.[props.lessonSlug] ?? []),
)
</script>

<template>
  <section class="deep-dive" aria-labelledby="deep-dive-title">
    <header class="deep-dive__head">
      <div>
        <p class="eyebrow">FIELD NOTES / 生产现场</p>
        <h2 id="deep-dive-title">把这一节放进真实系统里</h2>
        <p class="deep-dive__meta">
          追加 {{ deepDive.extraMinutes }} 分钟 · {{ deepDive.troubleshooting.length }} 个故障模式 ·
          {{ deepDive.checklist.length }} 项上线检查
        </p>
      </div>
      <span class="deep-dive__stamp" aria-hidden="true">OPS<br />READY</span>
    </header>

    <div class="deep-dive__scenario">
      <span class="eyebrow">SCENARIO</span>
      <p v-html="inlineMarkdown(deepDive.scenario)" />
    </div>

    <div class="deep-dive__section">
      <h3>故障模式与处置</h3>
      <p class="deep-dive__lede">
        每张卡片先给一句人话，再列可能原因和处置动作。顺序不要跳：先确认现象，再验证原因，最后做可回滚的动作。
      </p>
      <ol class="trouble-list" role="list">
        <li v-for="(row, index) in deepDive.troubleshooting" :key="row.symptom" class="trouble-card">
          <div class="trouble-card__head">
            <span class="trouble-card__index" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
            <h4 class="trouble-card__symptom">
              <span>你可能会看到</span>
              <span v-html="inlineMarkdown(row.symptom)" />
            </h4>
          </div>
          <p v-if="row.plain" class="trouble-card__plain">
            <span>先说人话</span>
            {{ row.plain }}
          </p>
          <dl class="trouble-card__detail">
            <div>
              <dt>更可能的原因</dt>
              <dd v-html="inlineMarkdown(row.likelyCause)" />
            </div>
            <div>
              <dt>怎么查、怎么处置</dt>
              <dd v-html="inlineMarkdown(row.action)" />
            </div>
          </dl>
        </li>
      </ol>
    </div>

    <div class="deep-dive__section">
      <div class="lesson-checklist__head">
        <div>
          <h3>上线前检查清单</h3>
          <p class="deep-dive__lede">
            勾选表示“这项已经确认”。每项下面都写清它在防什么，状态只保存在本机。
          </p>
        </div>
        <div
          class="lesson-checklist__meter"
          :class="{ 'is-complete': checklistStats.percent === 100 }"
        >
          <strong>{{ checklistStats.completed }} / {{ checklistStats.total }}</strong>
          <span>
            {{ checklistStats.percent === 100 ? '全部确认' : `还差 ${checklistStats.total - checklistStats.completed} 项` }}
          </span>
          <button
            v-if="checklistStats.completed > 0"
            type="button"
            class="lesson-checklist__reset"
            @click="progress.clearChecklist(lessonSlug)"
          >
            重置本课
          </button>
        </div>
      </div>
      <div
        class="lesson-checklist__bar"
        role="progressbar"
        :aria-valuenow="checklistStats.percent"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="`上线检查完成度 ${checklistStats.percent}%`"
      >
        <span :style="{ width: `${checklistStats.percent}%` }" />
      </div>
      <ul class="lesson-checklist" role="list">
        <li
          v-for="(item, index) in deepDive.checklist"
          :key="index"
          class="check-item"
          :class="{ 'is-done': checkedItems.has(index) }"
        >
          <label class="check-item__label">
            <input
              :id="`check-${lessonSlug}-${index}`"
              type="checkbox"
              :checked="checkedItems.has(index)"
              :aria-describedby="item.note ? `check-note-${lessonSlug}-${index}` : undefined"
              @change="progress.toggleChecklist(lessonSlug, index)"
            />
            <span class="check-item__text" v-html="inlineMarkdown(item.text)" />
          </label>
          <p
            v-if="item.note"
            :id="`check-note-${lessonSlug}-${index}`"
            class="check-item__note"
          >
            {{ item.note }}
          </p>
        </li>
      </ul>
    </div>

    <div class="deep-dive__section">
      <h3>再加两道题</h3>
      <div class="deep-dive__exercises">
        <ExerciseCard
          v-for="(exercise, index) in deepDive.exercises"
          :key="`${lessonSlug}-${index}`"
          :lesson-slug="lessonSlug"
          :index="index + 1"
          :question="exercise.question"
          :hint="exercise.hint"
          :answer="exercise.answer"
        />
      </div>
    </div>

    <footer class="deep-dive__refs">
      <span class="eyebrow">GO DEEPER / 继续阅读</span>
      <ul>
        <li v-for="reference in deepDive.references" :key="reference.url">
          <a :href="reference.url" target="_blank" rel="noreferrer noopener">{{ reference.label }}</a>
        </li>
      </ul>
    </footer>
  </section>
</template>
