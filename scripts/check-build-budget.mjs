import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

// 生产构建体积预算：只统计 gzip 后的 JS/CSS，Pyodide（约 14 MB）按需加载，不计入首屏。
const DIST = 'dist'
const budgets = {
  initialJsGzip: 560 * 1024,
  initialCssGzip: 40 * 1024,
  largestChunkGzip: 200 * 1024,
  totalAppGzip: 680 * 1024,
  htmlBytes: 5 * 1024,
}

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('找不到 dist/index.html，请先运行 npm run build 再执行 npm run test:budget。')
  process.exit(1)
}

const gzipSize = (file) => gzipSync(readFileSync(file), { level: 9 }).length
const formatKb = (bytes) => `${(bytes / 1024).toFixed(1)} kB`

const html = readFileSync(join(DIST, 'index.html'), 'utf8')
const htmlBytes = Buffer.byteLength(html, 'utf8')
const assetRefs = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1])

let initialJsGzip = 0
let initialCssGzip = 0
for (const ref of assetRefs) {
  const file = join(DIST, ref)
  if (!existsSync(file)) throw new Error(`index.html 引用了不存在的资源：${ref}`)
  if (ref.endsWith('.js')) initialJsGzip += gzipSize(file)
  if (ref.endsWith('.css')) initialCssGzip += gzipSize(file)
}

let largestChunkGzip = 0
let largestChunk = ''
let totalAppGzip = 0
for (const name of readdirSync(join(DIST, 'assets'))) {
  if (!/\.(js|css)$/.test(name)) continue
  const size = gzipSize(join(DIST, 'assets', name))
  totalAppGzip += size
  if (name.endsWith('.js') && size > largestChunkGzip) {
    largestChunkGzip = size
    largestChunk = name
  }
}

const checks = [
  {
    label: '首屏 JS（index.html 直接加载与 modulepreload）',
    actual: initialJsGzip,
    budget: budgets.initialJsGzip,
  },
  { label: '首屏 CSS', actual: initialCssGzip, budget: budgets.initialCssGzip },
  {
    label: `最大单个 JS 分块（${largestChunk || '无'}）`,
    actual: largestChunkGzip,
    budget: budgets.largestChunkGzip,
  },
  { label: '全部 JS/CSS 分块合计', actual: totalAppGzip, budget: budgets.totalAppGzip },
  { label: 'index.html', actual: htmlBytes, budget: budgets.htmlBytes },
]

let failed = false
for (const check of checks) {
  const ok = check.actual <= check.budget
  if (!ok) failed = true
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${check.label}：${formatKb(check.actual)} / 预算 ${formatKb(check.budget)}`,
  )
}

// 首屏不得提前下载本地 Pyodide 运行时（约 14 MB），必须等用户真正运行练习时再加载。
const preloadsPyodide = /pyodide/i.test(html)
if (preloadsPyodide) {
  failed = true
  console.log('FAIL index.html 不应预加载或引用 Pyodide 运行时')
} else {
  console.log('PASS Pyodide 运行时未被首屏预加载，按需懒加载')
}

const pyodideDir = join(DIST, 'pyodide')
if (!existsSync(join(pyodideDir, 'pyodide.asm.wasm'))) {
  failed = true
  console.log('FAIL dist/pyodide 缺少本地 Pyodide 运行时文件')
} else {
  const pyodideBytes = readdirSync(pyodideDir).reduce(
    (sum, name) => sum + statSync(join(pyodideDir, name)).size,
    0,
  )
  console.log(`INFO 本地 Pyodide 运行时 ${(pyodideBytes / 1024 / 1024).toFixed(1)} MB（按需加载）`)
}

if (failed) {
  console.error('构建体积超出预算，请检查是否新增了未拆分的依赖或首屏预加载了重资源。')
  process.exit(1)
}
console.log('构建体积预算检查通过。')
