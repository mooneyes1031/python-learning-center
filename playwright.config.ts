import { defineConfig } from '@playwright/test'

const port = 4181
const baseURL = `http://localhost:${port}`
const preview = process.env.PLAYWRIGHT_TARGET === 'preview'
const browserName = process.env.PLAYWRIGHT_BROWSER as 'chromium' | 'firefox' | 'webkit' | undefined

export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL,
    // 默认使用系统 Chrome；PLAYWRIGHT_CHANNEL=msedge/chromium 切换通道，
    // PLAYWRIGHT_BROWSER=firefox 使用 Playwright 自带的 Firefox。
    ...(browserName ? { browserName } : { channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' }),
    // Firefox 默认禁止无手势读取异步剪贴板，测试环境需要开启该测试首选项。
    ...(browserName === 'firefox'
      ? { launchOptions: { firefoxUserPrefs: { 'dom.events.testing.asyncClipboard': true } } }
      : {}),
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: preview
      ? `npm run build && npm run preview -- --port ${port} --strictPort`
      : `npm run dev -- --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI && !preview,
    timeout: preview ? 240_000 : 120_000,
  },
})
