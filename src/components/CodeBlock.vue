<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { highlightCode } from '@/lib/highlight'

const props = withDefaults(
  defineProps<{
    code: string
    lang?: string
    title?: string
  }>(),
  { lang: 'bash', title: '' },
)

const highlighted = computed(() => highlightCode(props.code, props.lang))
const copied = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

async function copy() {
  try {
    await navigator.clipboard.writeText(props.code)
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
  <figure class="code-block">
    <figcaption class="code-block__bar">
      <span class="code-block__title">{{ title || lang }}</span>
      <span class="code-block__lang">{{ lang }}</span>
      <button class="code-block__copy" type="button" @click="copy">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <rect x="5" y="5" width="8" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3" />
          <path d="M10.5 5V3.8A1.3 1.3 0 0 0 9.2 2.5H3.8A1.3 1.3 0 0 0 2.5 3.8v6.4a1.3 1.3 0 0 0 1.3 1.3H5" fill="none" stroke="currentColor" stroke-width="1.3" />
        </svg>
        {{ copied ? '已复制' : '复制' }}
      </button>
    </figcaption>
    <pre tabindex="0"><code :class="`language-${lang}`" v-html="highlighted" /></pre>
    <span class="sr-only" aria-live="polite">{{ copied ? '代码已复制到剪贴板' : '' }}</span>
  </figure>
</template>
