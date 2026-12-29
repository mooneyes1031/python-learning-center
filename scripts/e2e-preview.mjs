import { spawn } from 'node:child_process'

// 用生产构建跑同一套 E2E，验证 History 路由、打包后的 Pyodide 资源路径与 Worker 执行。
const child = spawn('npx playwright test', {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, PLAYWRIGHT_TARGET: 'preview' },
})

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal)
    return
  }
  process.exit(code ?? 1)
})
