<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { allCheatEntries, cheatCategories, cheatEntryCount } from '@/data/cheatsheet'
import CheatCard from '@/components/CheatCard.vue'
import type { CheatEntry } from '@/types/content'

const route = useRoute()
const router = useRouter()
const query = ref(typeof route.query.q === 'string' ? route.query.q : '')
const activeCategory = ref('all')

function matches(entry: CheatEntry, terms: readonly string[]): boolean {
  if (terms.length === 0) return true
  const haystack = [entry.title, entry.syntax, entry.description, entry.example, entry.output]
    .join(' ')
    .toLowerCase()
  return terms.every((term) => haystack.includes(term))
}

const groups = computed(() => {
  const terms = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return cheatCategories
    .filter((category) => activeCategory.value === 'all' || category.id === activeCategory.value)
    .map((category) => ({
      category,
      entries: category.entries.filter((entry) => matches(entry, terms)),
    }))
    .filter((group) => group.entries.length > 0)
})

const resultCount = computed(() => groups.value.reduce((sum, group) => sum + group.entries.length, 0))

watch(
  () => route.query.q,
  (value) => {
    if (typeof value === 'string') query.value = value
  },
)

function setCategory(id: string) {
  activeCategory.value = id
}

function clearSearch() {
  query.value = ''
  activeCategory.value = 'all'
  void router.replace({ name: 'cheatsheet' })
}

onMounted(async () => {
  if (route.hash) {
    await nextTick()
    document.querySelector(route.hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
})
</script>

<template>
  <div class="cheatsheet-page">
    <section class="page-hero page-hero--commands">
      <div class="container page-hero__grid">
        <div>
          <p class="eyebrow">CHEAT SHEET / 语法速查</p>
          <h1>忘了写法，<br /><em>三十秒查回来</em></h1>
          <p class="page-hero__lede">
            {{ cheatEntryCount }} 条 Python 高频写法速查：从解包、推导式、dataclass、生成器，到 Decimal、sqlite3
            事务、pytest 与 FastAPI 契约，再到 pandas 清洗聚合、时间序列与 DuckDB 复算。每条给出语法、示例、输出和一句使用提醒，示例可以直接复制到练习场或本机 Python 验证。
          </p>
          <div class="page-hero__actions">
            <a class="btn btn--primary" href="#manual">浏览速查条目 <span aria-hidden="true">↓</span></a>
            <RouterLink class="btn btn--outline" to="/practice">去练习场验证</RouterLink>
          </div>
        </div>
        <div class="command-hero-note">
          <span class="eyebrow">HOW TO USE</span>
          <div class="command-hero-note__row"><span>分类</span><strong>{{ cheatCategories.length }} 类 · {{ cheatEntryCount }} 条写法</strong></div>
          <div class="command-hero-note__row"><span>每条包含</span><strong>语法 · 说明 · 可复制示例 · 预期输出</strong></div>
          <div class="command-hero-note__row"><span>怎么验证</span><strong>粘贴到练习场或本机 Python REPL 跑一遍</strong></div>
          <p>
            纯 Python 条目的输出是标准库行为的示例值；带 uv、ruff、mypy、pytest、Pydantic 或 FastAPI
            的条目用于演示命令与契约写法，实际结果取决于你的环境与依赖版本；pandas、matplotlib 与 DuckDB
            示例可在本机 Python 虚拟环境中运行验证。
          </p>
        </div>
      </div>
    </section>

    <section id="manual" class="section section--anchor">
      <div class="container">
        <header class="section-head section-head--split">
          <div>
            <p class="eyebrow">INDEX / 速查索引</p>
            <h2>{{ cheatEntryCount }} 条 Python 高频写法</h2>
          </div>
          <p>
            按基础语法、容器与迭代、函数与面向对象、数据与持久化、异步与测试、Web 与工具链、数据分析分组。搜索会同时匹配标题、语法、说明、示例与输出。
          </p>
        </header>

        <p class="command-note">
          速查只帮你回忆起写法，真正记住靠用出来。先复制示例，再到练习场或项目里跑一遍、改一处、看一次输出。
        </p>

        <div class="command-toolbar">
          <label class="search-field">
            <span class="sr-only">搜索速查条目</span>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="8.5" cy="8.5" r="5.2" fill="none" stroke="currentColor" stroke-width="1.6" />
              <path d="m12.4 12.4 4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
            <input v-model="query" type="search" placeholder="搜索解包、dataclass、生成器、Decimal、Depends…" autocomplete="off" />
          </label>
          <div class="command-toolbar__count">{{ resultCount }} 条结果</div>
          <button v-if="query || activeCategory !== 'all'" class="command-toolbar__clear" type="button" @click="clearSearch">
            清除搜索
          </button>
        </div>

        <div class="category-tabs" role="group" aria-label="按速查分类筛选">
          <button
            type="button"
            :class="{ 'is-active': activeCategory === 'all' }"
            :aria-pressed="activeCategory === 'all'"
            @click="setCategory('all')"
          >
            全部 <span>{{ allCheatEntries.length }}</span>
          </button>
          <button
            v-for="category in cheatCategories"
            :key="category.id"
            type="button"
            :class="{ 'is-active': activeCategory === category.id }"
            :aria-pressed="activeCategory === category.id"
            @click="setCategory(category.id)"
          >
            {{ category.name }} <span>{{ category.entries.length }}</span>
          </button>
        </div>

        <div v-if="groups.length === 0" class="empty-state">
          <span class="empty-state__code">0 CHEATS</span>
          <h2>没有匹配的速查条目</h2>
          <p>试试「解包」「dataclass」「生成器」「Decimal」「Depends」这样的关键词，或者切换分类。</p>
          <button class="btn btn--outline" type="button" @click="clearSearch">清除筛选</button>
        </div>

        <section v-for="group in groups" :key="group.category.id" class="command-group">
          <header class="command-group__head">
            <div>
              <span class="eyebrow">{{ group.category.label }}</span>
              <h2>{{ group.category.name }}</h2>
              <p>{{ group.category.description }}</p>
            </div>
            <span>{{ group.entries.length }} 条</span>
          </header>
          <div class="command-grid">
            <CheatCard
              v-for="entry in group.entries"
              :key="entry.id"
              :entry="entry"
              :category-name="group.category.name"
            />
          </div>
        </section>
      </div>
    </section>
  </div>
</template>
