<script setup lang="ts">
withDefaults(
  defineProps<{
    value: number
    size?: number
    label?: string
  }>(),
  { size: 44, label: '' },
)

const radius = 18
const circumference = 2 * Math.PI * radius
</script>

<template>
  <svg
    class="progress-ring"
    :width="size"
    :height="size"
    viewBox="0 0 44 44"
    :role="label ? 'img' : undefined"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : 'true'"
  >
    <circle class="progress-ring__track" cx="22" cy="22" :r="radius" />
    <circle
      class="progress-ring__value"
      cx="22"
      cy="22"
      :r="radius"
      :stroke-dasharray="circumference"
      :stroke-dashoffset="circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference"
    />
  </svg>
</template>
