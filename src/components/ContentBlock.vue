<script setup lang="ts">
import type { Block } from '@/types/content'
import { inlineMarkdown } from '@/lib/markdown'
import CodeBlock from './CodeBlock.vue'

defineProps<{ block: Block }>()

const toneLabel = {
  tip: '提示',
  warn: '注意',
  info: '补充',
} as const
</script>

<template>
  <p v-if="block.type === 'p'" class="prose-p" v-html="inlineMarkdown(block.text)" />
  <h2 v-else-if="block.type === 'h2'" class="prose-h2">{{ block.text }}</h2>
  <h3 v-else-if="block.type === 'h3'" class="prose-h3">{{ block.text }}</h3>
  <ol v-else-if="block.type === 'list' && block.ordered" class="prose-list prose-list--ordered">
    <li v-for="(item, index) in block.items" :key="index" v-html="inlineMarkdown(item)" />
  </ol>
  <ul v-else-if="block.type === 'list'" class="prose-list">
    <li v-for="(item, index) in block.items" :key="index" v-html="inlineMarkdown(item)" />
  </ul>
  <CodeBlock
    v-else-if="block.type === 'code'"
    :code="block.snippet.code"
    :lang="block.snippet.lang"
    :title="block.snippet.title"
  />
  <div
    v-else-if="block.type === 'table'"
    class="prose-table-wrap"
    role="region"
    tabindex="0"
    :aria-label="`数据表：${block.head.join('、')}`"
  >
    <table class="prose-table">
      <thead>
        <tr>
          <th v-for="heading in block.head" :key="heading" scope="col">{{ heading }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, rowIndex) in block.rows" :key="rowIndex">
          <td v-for="(cell, cellIndex) in row" :key="cellIndex" v-html="inlineMarkdown(cell)" />
        </tr>
      </tbody>
    </table>
  </div>
  <aside v-else-if="block.type === 'plain'" class="plain-block" :aria-label="`说人话：${block.focus}`">
    <div class="plain-block__head">
      <span class="plain-block__step">01 / 先说人话</span>
      <strong class="plain-block__focus">{{ block.focus }}</strong>
    </div>
    <p class="plain-block__text" v-html="inlineMarkdown(block.text)" />
    <span class="plain-block__step plain-block__step--section">02 / 术语翻译</span>
    <dl class="plain-block__terms">
      <div v-for="item in block.terms" :key="item.term" class="plain-block__term">
        <dt>{{ item.term }}</dt>
        <dd>{{ item.meaning }}</dd>
      </div>
    </dl>
    <p class="plain-block__example">
      <span>03 / 放到例子里</span>{{ block.example }}
    </p>
    <p class="plain-block__foot">带着这三步，再去读下面这段原文。</p>
  </aside>
  <aside v-else-if="block.type === 'callout'" class="callout" :class="`callout--${block.tone}`">
    <span class="callout__label">{{ toneLabel[block.tone] }}</span>
    <div>
      <strong class="callout__title">{{ block.title }}</strong>
      <p v-html="inlineMarkdown(block.text)" />
    </div>
  </aside>
  <ol v-else-if="block.type === 'steps'" class="prose-steps">
    <li v-for="(item, index) in block.items" :key="item.title">
      <span class="prose-steps__index">{{ String(index + 1).padStart(2, '0') }}</span>
      <div>
        <strong>{{ item.title }}</strong>
        <p v-html="inlineMarkdown(item.text)" />
      </div>
    </li>
  </ol>
  <blockquote v-else-if="block.type === 'quote'" class="prose-quote">
    <p>{{ block.text }}</p>
    <cite v-if="block.by">{{ block.by }}</cite>
  </blockquote>
</template>
