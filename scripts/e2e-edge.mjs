import { spawn } from 'node:child_process'

// 可选的本机跨浏览器验证：用系统 Microsoft Edge（Chromium）跑同一套 E2E 与无障碍审计。
const env = { ...process.env, PLAYWRIGHT_CHANNEL: 'msedge' }
delete env.PLAYWRIGHT_BROWSER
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
