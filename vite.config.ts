import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: '/',
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5180,
  },
  preview: {
    port: 4180,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) return 'vendor'
          if (id.includes('/src/data/quizzes')) return 'content-quiz'
          if (id.includes('/src/data/topics') || id.includes('/src/data/projects')) return 'content-topics'
          if (id.includes('/src/data/cheatsheet')) return 'content-cheatsheet'
          if (id.includes('/src/data/pyLabs')) return 'content-labs'
          if (id.includes('/src/data/') || id.includes('/src/lib/searchIndex')) return 'content'
          return undefined
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts'],
  },
})
