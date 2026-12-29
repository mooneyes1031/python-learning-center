<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { CourseModule } from '@/types/content'

const props = defineProps<{
  module: CourseModule
  stats: { completed: number; total: number; percent: number }
}>()

const minutes = computed(() => props.module.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0))
</script>

<template>
  <RouterLink
    class="module-card"
    :to="{ path: '/learn', query: { module: module.id } }"
    :style="{ '--module-accent': module.accent }"
  >
    <div class="module-card__top">
      <span class="module-card__label">{{ module.label }}</span>
      <span class="module-card__count">{{ stats.completed }} / {{ stats.total }}</span>
    </div>
    <h3>{{ module.title }}</h3>
    <p>{{ module.description }}</p>
    <div class="module-card__bar" aria-hidden="true">
      <i :style="{ width: `${stats.percent}%` }" />
    </div>
    <div class="module-card__foot">
      <span>{{ module.lessons.length }} 节 · 约 {{ minutes }} 分钟</span>
      <span class="module-card__go">进入模块 <span aria-hidden="true">↗</span></span>
    </div>
  </RouterLink>
</template>
