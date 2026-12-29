<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import type { CheatEntry } from '@/types/content'

const props = defineProps<{
  entry: CheatEntry
  categoryName: string
}>()

const copied = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

async function copy() {
  try {
    await navigator.clipboard.writeText(props.entry.example)
    copied.value = true
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      copied.value = false
    }, 1600)
  } catch {
    copied.value = false
  }
}

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})
</script>

<template>
  <article :id="`cheat-${entry.id}`" class="command-card cheat-card">
    <div class="command-card__head">
      <div>
        <span class="command-card__category">{{ categoryName }}</span>
        <h3>{{ entry.title }}</h3>
      </div>
      <button
        class="command-card__copy"
        type="button"
        :aria-label="`${copied ? '已复制' : '复制示例'}：${entry.title}`"
        @click="copy"
      >
        {{ copied ? '已复制' : '复制示例' }}
      </button>
    </div>
    <code class="command-card__syntax">{{ entry.syntax }}</code>
    <p>{{ entry.description }}</p>
    <div class="command-card__example">
      <span>示例</span>
      <pre><code>{{ entry.example }}</code></pre>
    </div>
    <div class="command-card__output">
      <span>输出</span>
      <pre>{{ entry.output }}</pre>
    </div>
  </article>
</template>
