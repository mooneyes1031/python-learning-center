<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import { inlineMarkdown } from '@/lib/markdown'
import { useProgressStore } from '@/stores/progress'

const props = defineProps<{
  lessonSlug: string
  index: number
  question: string
  hint: string
  answer: string
}>()

const progress = useProgressStore()
const hintOpen = ref(false)
const answerOpen = ref(false)
const gateOpen = ref(false)
const draft = ref(readDraft())
const draftEl = ref<HTMLTextAreaElement | null>(null)
const gateEl = ref<HTMLElement | null>(null)
const hintId = useId()
const answerId = useId()
const titleId = useId()
const draftId = useId()

const number = computed(() => String(props.index + 1).padStart(2, '0'))
const mastered = computed(() =>
  (progress.state.exercises?.[props.lessonSlug] ?? []).includes(props.index),
)
const hasDraft = computed(() => draft.value.trim().length > 0)

function storageKey(): string {
  return `python-learning-center-exercise-draft-v1:${props.lessonSlug}:${props.index}`
}

function readDraft(): string {
  try {
    return sessionStorage.getItem(storageKey()) ?? ''
  } catch {
    return ''
  }
}

watch(draft, (value) => {
  try {
    if (value.trim()) sessionStorage.setItem(storageKey(), value)
    else sessionStorage.removeItem(storageKey())
  } catch {
    // 隐私模式禁用存储时，草稿仍保留在当前组件内存里。
  }
})

async function requestAnswer() {
  if (answerOpen.value) {
    answerOpen.value = false
    return
  }
  if (mastered.value || hasDraft.value || hintOpen.value) {
    answerOpen.value = true
    return
  }
  gateOpen.value = true
  await nextTick()
  gateEl.value?.focus()
}

function revealAnswer() {
  gateOpen.value = false
  answerOpen.value = true
}

async function focusDraft() {
  gateOpen.value = false
  await nextTick()
  draftEl.value?.focus()
}

function toggleHint() {
  hintOpen.value = !hintOpen.value
  if (hintOpen.value) gateOpen.value = false
}

function toggleMastered() {
  progress.toggleExercise(props.lessonSlug, props.index)
}
</script>

<template>
  <section class="exercise" :class="{ 'is-mastered': mastered }" :aria-labelledby="titleId">
    <div class="exercise__head">
      <div>
        <span class="eyebrow">EXERCISE {{ number }} / 动手题</span>
        <h2 :id="titleId">先自己想，再对答案</h2>
      </div>
      <span class="exercise__status" :class="{ 'is-mastered': mastered }" role="status">
        <span aria-hidden="true">{{ mastered ? '✓' : '○' }}</span>
        {{ mastered ? '已掌握' : '待自评' }}
      </span>
    </div>

    <p class="exercise__question">{{ question }}</p>

    <div class="exercise__draft">
      <label :for="draftId">
        先写下你的思路
        <span>可选，只保存在当前标签页</span>
      </label>
      <textarea
        :id="draftId"
        ref="draftEl"
        v-model="draft"
        rows="2"
        placeholder="用一两句话写下你打算怎么答，再去看提示或答案。"
      />
    </div>

    <div class="exercise__actions">
      <button
        class="btn btn--ghost btn--small"
        type="button"
        :aria-expanded="hintOpen"
        :aria-controls="hintId"
        @click="toggleHint"
      >
        {{ hintOpen ? '收起提示' : '给我一点提示' }}
      </button>
      <button
        class="btn btn--dark btn--small"
        type="button"
        :aria-expanded="answerOpen"
        :aria-controls="answerId"
        @click="requestAnswer"
      >
        {{ answerOpen ? '收起参考答案' : '我写好了，对答案' }}
      </button>
    </div>

    <div v-if="gateOpen" ref="gateEl" class="exercise__gate" tabindex="-1">
      <strong>等一下，先别直接看答案</strong>
      <p>直接看答案很容易产生“我已经会了”的错觉。先写一句思路，或者先看提示，再对答案会记得更牢。</p>
      <div class="exercise__gate-actions">
        <button class="btn btn--ghost btn--small" type="button" @click="focusDraft">
          我先写两句
        </button>
        <button class="btn btn--dark btn--small" type="button" @click="revealAnswer">
          还是直接看答案
        </button>
      </div>
    </div>

    <div v-show="hintOpen" :id="hintId" class="exercise__panel exercise__panel--hint">
      <strong>提示</strong>
      <p>{{ hint }}</p>
    </div>

    <div v-show="answerOpen" :id="answerId" class="exercise__panel exercise__panel--answer">
      <strong>参考答案</strong>
      <p v-html="inlineMarkdown(answer)" />
      <small>这只是一种合理方案。能解释取舍、覆盖边界，比背答案更重要。</small>
    </div>

    <div v-if="answerOpen" class="exercise__check">
      <div>
        <strong>{{ mastered ? '这题已经标记为掌握' : '对完答案，给自己一个判断' }}</strong>
        <p>
          {{
            mastered
              ? '如果发现还有漏洞，可以取消标记，之后再回来看。'
              : '能不看答案讲清思路，再点“这题我会了”；只能看懂但讲不出来，就先不点。'
          }}
        </p>
      </div>
      <button
        class="btn btn--small"
        :class="mastered ? 'btn--ghost' : 'btn--primary'"
        type="button"
        :aria-pressed="mastered"
        @click="toggleMastered"
      >
        {{ mastered ? '取消掌握' : '这题我会了' }}
      </button>
    </div>
  </section>
</template>
