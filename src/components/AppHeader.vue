<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import BrandMark from './BrandMark.vue'
import ProgressRing from './ProgressRing.vue'
import { useProgressStore } from '@/stores/progress'

const emit = defineEmits<{ search: [] }>()
const route = useRoute()
const progress = useProgressStore()
const menuOpen = ref(false)

const navItems = [
  { label: '首页', to: '/', match: (path: string) => path === '/' },
  { label: '路线', to: '/paths', match: (path: string) => path.startsWith('/paths') },
  { label: '课程', to: '/learn', match: (path: string) => path.startsWith('/learn') },
  { label: '练习场', to: '/practice', match: (path: string) => path.startsWith('/practice') },
  { label: '测验', to: '/quiz', match: (path: string) => path.startsWith('/quiz') },
  { label: '项目实战', to: '/projects', match: (path: string) => path.startsWith('/projects') },
  { label: '工程专题', to: '/topics', match: (path: string) => path.startsWith('/topics') },
  { label: '速查', to: '/cheatsheet', match: (path: string) => path.startsWith('/cheatsheet') },
]

const progressLabel = computed(() => `学习进度 ${progress.course.percent}%`)

function isActive(item: (typeof navItems)[number]): boolean {
  return item.match(route.path)
}

function openSearch() {
  menuOpen.value = false
  emit('search')
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') menuOpen.value = false
}

watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false
  },
)

watch(menuOpen, (open) => {
  document.documentElement.classList.toggle('menu-open', open)
})

onMounted(() => {
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onDocumentKeydown)
  document.documentElement.classList.remove('menu-open')
})
</script>

<template>
  <header class="site-header">
    <div class="site-header__inner">
      <RouterLink class="brand" to="/">
        <BrandMark />
        <span class="brand__text">
          <span class="brand__name">Python 学习中心</span>
          <span class="brand__sub">从语言内功到生产服务</span>
        </span>
        <span class="brand__tag">非官方</span>
      </RouterLink>

      <nav class="desktop-nav" aria-label="主导航">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="desktop-nav__link"
          :class="{ 'is-active': isActive(item) }"
          :aria-current="isActive(item) ? 'page' : undefined"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="header-actions">
        <button
          class="icon-button search-trigger"
          type="button"
          aria-label="搜索 ⌘K"
          title="搜索课程、练习、专题和项目"
          @click="openSearch"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="8.5" cy="8.5" r="5.2" fill="none" stroke="currentColor" stroke-width="1.6" />
            <path d="m12.4 12.4 4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          </svg>
          <span class="search-trigger__text">搜索</span>
          <kbd aria-hidden="true">⌘K</kbd>
        </button>

        <RouterLink class="header-progress" to="/progress" :aria-label="progressLabel">
          <ProgressRing :value="progress.course.percent" :size="34" />
          <span class="header-progress__copy">
            <span>学习进度</span>
            <strong>{{ progress.course.percent }}%</strong>
          </span>
        </RouterLink>

        <button
          class="icon-button menu-toggle"
          type="button"
          :aria-expanded="menuOpen"
          aria-controls="mobile-menu"
          :aria-label="menuOpen ? '关闭导航菜单' : '打开导航菜单'"
          @click="menuOpen = !menuOpen"
        >
          <svg v-if="!menuOpen" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </button>
      </div>
    </div>

    <Teleport to="body">
      <Transition name="menu">
        <div v-if="menuOpen" id="mobile-menu" class="mobile-menu">
          <button class="mobile-menu__backdrop" type="button" aria-label="关闭导航菜单" @click="menuOpen = false" />
          <nav class="mobile-menu__panel" aria-label="移动端主导航">
            <span class="eyebrow">NAVIGATION</span>
            <RouterLink
              v-for="(item, index) in navItems"
              :key="item.to"
              :to="item.to"
              class="mobile-menu__link"
              :class="{ 'is-active': isActive(item) }"
              :aria-current="isActive(item) ? 'page' : undefined"
            >
              <span>{{ String(index + 1).padStart(2, '0') }}</span>
              {{ item.label }}
            </RouterLink>
            <div class="mobile-menu__foot">
              <button class="btn btn--dark btn--block" type="button" @click="openSearch">搜索全部内容</button>
              <RouterLink class="mobile-menu__progress" to="/progress" @click="menuOpen = false">
                <span>学习进度 {{ progress.course.percent }}%</span>
                <ProgressRing :value="progress.course.percent" :size="30" />
              </RouterLink>
            </div>
          </nav>
        </div>
      </Transition>
    </Teleport>
  </header>
</template>
