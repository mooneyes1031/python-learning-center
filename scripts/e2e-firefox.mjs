import { spawn } from 'node:child_process'

// 跨引擎验证：用 Playwright 自带的 Firefox 跑同一套 E2E 与无障碍审计。
// 首次使用前需要执行 `npx playwright install firefox`。
const env = { ...process.env, PLAYWRIGHT_BROWSER: 'firefox' }
delete env.PLAYWRIGHT_CHANNEL
const child = spawn('npx playwright test', {
  stdio: 'inherit',
  shell: true,
  env,
})

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal)
    return
  }
  process.exit(code ?? 1)
})
