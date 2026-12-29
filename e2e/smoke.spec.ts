import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { quizQuestions } from '../src/data/quizzes'

const STORAGE_KEY = 'python-learning-center-progress-v1'
const PATH_STORAGE_KEY = 'python-learning-center-learning-path-v1'

const sampleProgress = {
  version: 1,
  completedLessons: ['python-values-types', 'python-strings-formatting'],
  projectSteps: {},
  checklist: {},
  exercises: {},
  topics: { 'python-object-model': [0, 1] },
  pyLabs: [],
  favorites: [],
  notes: {},
  quizAttempts: [{ setId: 'basics', score: 7, total: 8, at: '2026-12-01T00:00:00.000Z' }],
  quizReview: {
    'py-basics-01': {
      questionId: 'py-basics-01',
      setId: 'basics',
      wrongAt: '2026-12-01T00:00:00.000Z',
      attempts: 2,
    },
    'py-basics-02': {
      questionId: 'py-basics-02',
      setId: 'basics',
      wrongAt: '2026-12-02T00:00:00.000Z',
      attempts: 1,
    },
  },
}

const primaryRoutes = [
  '/',
  '/paths',
  '/paths?path=analytics',
  '/paths?path=career',
  '/learn',
  '/learn/python-values-types',
  '/learn/python-sql-sqlite',
  '/learn/python-sql-window-cte',
  '/learn/python-sql-modeling-indexes',
  '/learn/python-sqlalchemy-orm',
  '/learn/python-postgres-alembic',
  '/learn/python-cli-env',
  '/learn/python-git-workflow',
  '/learn/python-venv-deps',
  '/learn/python-ci-collab',
  '/learn/python-fastapi-contracts',
  '/learn/python-data-cleaning',
  '/learn/python-analytics-delivery',
  '/learn/python-missing-values-dtypes',
  '/learn/python-merge-validation',
  '/learn/python-experiments-stats',
  '/practice',
  '/practice?task=inspect-value',
  '/practice?task=clean-order-row',
  '/practice?task=latest-entry-per-account',
  '/quiz',
  '/quiz/basics',
  '/quiz/analytics',
  '/quiz/sql',
  '/quiz/workflow',
  '/quiz/mixed',
  '/quiz/review',
  '/projects',
  '/projects/ledger-api',
  '/projects/pulseboard',
  '/projects/retail-analytics',
  '/topics',
  '/topics/python-object-model',
  '/topics/python-concurrency-model',
  '/topics/python-pandas-performance',
  '/topics/python-analytics-reproducibility',
  '/topics/python-pandas-data-quality',
  '/topics/python-experiment-time-stats',
  '/topics/python-docker-deployment',
  '/topics/python-job-search',
  '/cheatsheet',
  '/progress',
]

function trackPageErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  return errors
}

// 以 window.innerWidth 作为视口宽度：WebKit 在 Windows 上会为纵向滚动条预留
// 10px 的 clientWidth 差，直接用 scrollWidth - clientWidth 会把滚动条误判成横向溢出。
async function horizontalOverflow(page: Page) {
  return page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
}

function findQuestion(prompt: string, optionTexts: string[]) {
  const expected = [...optionTexts].sort()
  const question = quizQuestions.find((item) => {
    if (item.prompt !== prompt || item.options.length !== expected.length) return false
    const actual = item.options.map((option) => option.text).sort()
    return actual.every((text, index) => text === expected[index])
  })
  if (!question) {
    throw new Error(`Unknown quiz question: ${prompt.slice(0, 60)} / ${optionTexts.join(' | ').slice(0, 80)}`)
  }
  return question
}

async function answerCurrentQuestion(page: Page, mode: 'correct' | 'wrong') {
  const prompt = (await page.locator('.question-card h2').innerText()).trim()
  const labels = page.locator('.quiz-option')
  const count = await labels.count()
  const optionTexts: string[] = []
  for (let index = 0; index < count; index += 1) {
    optionTexts.push((await labels.nth(index).locator('.quiz-option__text').innerText()).trim())
  }
  const question = findQuestion(prompt, optionTexts)
  const correctTexts = question.correct.map(
    (id) => question.options.find((option) => option.id === id)?.text ?? '',
  )
  let clicked = 0

  for (let index = 0; index < count; index += 1) {
    const label = labels.nth(index)
    const text = (await label.locator('.quiz-option__text').innerText()).trim()
    const isCorrect = correctTexts.includes(text)
    if (mode === 'correct' && isCorrect) {
      await label.click()
      clicked += 1
    }
    if (mode === 'wrong' && !isCorrect) {
      await label.click()
      clicked += 1
      break
    }
  }

  expect(clicked, `answered ${mode} for ${question.id}`).toBeGreaterThan(0)
  await page.getByRole('button', { name: '提交答案' }).click()
  const feedback = page.locator('.quiz-feedback')
  await expect(feedback).toBeVisible()
  await expect(feedback).toHaveClass(mode === 'correct' ? /is-correct/ : /is-wrong/)

  const action = page.locator('.question-card button[type="submit"]')
  const label = (await action.innerText()).trim()
  await action.click()
  if (label.includes('查看结果')) {
    await expect(page.locator('.result-card')).toBeVisible()
    return true
  }
  await expect(page.locator('.quiz-feedback')).toHaveCount(0)
  return false
}

async function completeQuiz(page: Page, mode: 'correct' | 'wrong') {
  await page.getByRole('button', { name: mode === 'correct' ? '开始重练' : '开始答题' }).click()
  await expect(page.locator('.question-card')).toBeVisible()
  for (let index = 0; index < 40; index += 1) {
    const finished = await answerCurrentQuestion(page, mode)
    if (finished) return
  }
  throw new Error('Quiz did not reach the result screen')
}

async function readStoredProgress(page: Page) {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null
  }, STORAGE_KEY)
}

test('primary routes render without console or runtime errors', async ({ page }) => {
  const errors = trackPageErrors(page)

  for (const route of primaryRoutes) {
    await page.goto(route)
    await expect(page.locator('h1').first(), `${route} should render a heading`).toBeVisible()
    await expect(page.locator('body')).not.toContainText('404 / NOT FOUND')
    await expect(page).toHaveTitle(/Python 学习中心/)
  }

  await page.goto('/')
  await expect(page).toHaveTitle('从语言内功到生产服务 · Python 学习中心')
  await page.goto('/paths')
  await expect(page).toHaveTitle('学习路线 · Python 学习中心')
  await page.goto('/learn')
  await expect(page).toHaveTitle('全部课程 · Python 学习中心')
  await page.goto('/learn/python-values-types')
  await expect(page).toHaveTitle('变量、对象与类型：一切皆对象 · Python 学习中心')
  await page.goto('/learn/python-sql-sqlite')
  await expect(page).toHaveTitle('SQL、sqlite3 与事务：让数据在并发下正确 · Python 学习中心')
  await page.goto('/learn/python-data-cleaning')
  await expect(page).toHaveTitle('读取与清洗：dtype、缺失值与拒绝明细 · Python 学习中心')
  await page.goto('/learn/python-analytics-delivery')
  await expect(page).toHaveTitle('可复现交付：matplotlib、Parquet 与 DuckDB 复算 · Python 学习中心')
  await page.goto('/practice')
  await expect(page).toHaveTitle('Python 练习场 · Python 学习中心')
  await page.goto('/quiz')
  await expect(page).toHaveTitle('测验中心 · Python 学习中心')
  await page.goto('/quiz/basics')
  await expect(page).toHaveTitle('Python 基础 · Python 学习中心')
  await page.goto('/quiz/analytics')
  await expect(page).toHaveTitle('数据分析与可复现交付 · Python 学习中心')
  await page.goto('/quiz/mixed')
  await expect(page).toHaveTitle('综合挑战 · Python 学习中心')
  await page.goto('/projects')
  await expect(page).toHaveTitle('项目实战 · Python 学习中心')
  await page.goto('/projects/ledger-api')
  await expect(page).toHaveTitle('LedgerFlow：复式记账与对账 API · 项目实战 · Python 学习中心')
  await page.goto('/projects/retail-analytics')
  await expect(page).toHaveTitle('RetailPulse：零售经营分析与 DuckDB 复算 · 项目实战 · Python 学习中心')
  await page.goto('/topics')
  await expect(page).toHaveTitle('工程专题 · Python 学习中心')
  await page.goto('/topics/python-object-model')
  await expect(page).toHaveTitle('Python 对象模型：可变性、身份与协议 · Python 学习中心')
  await page.goto('/topics/python-pandas-performance')
  await expect(page).toHaveTitle('pandas 性能与内存：dtype、向量化、分块与引擎选型 · Python 学习中心')
  await page.goto('/topics/python-analytics-reproducibility')
  await expect(page).toHaveTitle('数据分析可复现交付：口径契约、质量门禁与独立复算 · Python 学习中心')
  await page.goto('/cheatsheet')
  await expect(page).toHaveTitle('语法速查表 · Python 学习中心')
  await page.goto('/progress')
  await expect(page).toHaveTitle('学习进度 · Python 学习中心')

  await page.goto('/not-a-real-page')
  await expect(page.locator('.empty-state__code')).toHaveText('404 / NOT FOUND')
  await expect(page.locator('h1').first()).toBeVisible()
  await expect(page).toHaveTitle('页面不存在 · Python 学习中心')
  expect(errors).toEqual([])
})

test('Python foundation module closes the loop from lessons to checklist, notes, search and quiz', async ({
  page,
}) => {
  const errors = trackPageErrors(page)

  await page.goto('/learn?module=basics')
  const basicsFilter = page.locator('.module-filter').nth(1)
  await expect(basicsFilter).toContainText('Python 基础')
  await expect(basicsFilter).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.lesson-group')).toHaveCount(1)
  await expect(page.locator('.lesson-group h2')).toHaveText('Python 基础：对象、文本与容器')
  await expect(page.locator('.lesson-row')).toHaveCount(4)
  await expect(page.locator('.lesson-row').first()).toContainText('变量、对象与类型')

  await page.goto('/learn/python-values-types')
  await expect(page).toHaveTitle('变量、对象与类型：一切皆对象 · Python 学习中心')
  await expect(page.locator('h1').first()).toContainText('变量、对象与类型')
  await expect(page.locator('.lesson-plain__one-liner')).toContainText('变量不是装数据的盒子')
  await expect(page.locator('.lesson-context__scene')).toContainText('apply_discount(order, 0.8)')
  await expect(page.locator('.plain-block').first()).toContainText('为什么改了 b，a 也变了？')
  await expect(page.locator('.plain-block').first()).toContainText('当两个名字指向同一个可变对象时')
  await expect(page.locator('.trouble-card__plain').first()).toContainText(
    '函数里没打招呼就改了别人递进来的数据',
  )
  await expect(page.locator('.check-item__note').first()).toContainText('update_、mutate_')
  await expect(page.locator('.exercise')).toHaveCount(3)

  await page.getByRole('button', { name: '收藏本节' }).click()
  await expect(page.getByRole('button', { name: /已收藏/ })).toHaveAttribute('aria-pressed', 'true')
  await page
    .getByLabel('本节笔记')
    .fill('变量是贴在对象上的名字标签，不是装数据的盒子。')
  await page.getByRole('button', { name: '保存笔记' }).click()
  await expect(page.locator('.lesson-notes').getByRole('status')).toContainText('笔记已保存')

  const firstCheck = page.locator('.check-item').first()
  await firstCheck.locator('label').click()
  await expect(firstCheck.locator('input[type="checkbox"]')).toBeChecked()
  await expect(page.locator('.lesson-checklist__meter strong')).toHaveText('1 / 4')

  const firstExercise = page.locator('.exercise').first()
  await firstExercise.getByRole('button', { name: '给我一点提示' }).click()
  await expect(firstExercise.locator('.exercise__panel--hint')).toBeVisible()
  await firstExercise.getByRole('button', { name: '我写好了，对答案' }).click()
  await expect(firstExercise.locator('.exercise__panel--answer')).toBeVisible()
  await firstExercise.getByRole('button', { name: '这题我会了' }).click()
  await expect(firstExercise.locator('.exercise__status')).toContainText('已掌握')

  const secondExercise = page.locator('.exercise').nth(1)
  await secondExercise.getByRole('button', { name: '我写好了，对答案' }).click()
  await expect(secondExercise.locator('.exercise__gate')).toBeVisible()
  await secondExercise.getByRole('button', { name: '还是直接看答案' }).click()
  await expect(secondExercise.locator('.exercise__panel--answer')).toBeVisible()

  const thirdExercise = page.locator('.exercise').nth(2)
  const thirdDraft = '用 Decimal 从字符串构造金额，避免二进制浮点误差。'
  await thirdExercise.locator('textarea').fill(thirdDraft)

  await page.reload()
  await expect(page.getByRole('button', { name: /已收藏/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('本节笔记')).toHaveValue(
    '变量是贴在对象上的名字标签，不是装数据的盒子。',
  )
  await expect(page.locator('.check-item').first().locator('input[type="checkbox"]')).toBeChecked()
  await expect(page.locator('.lesson-checklist__meter strong')).toHaveText('1 / 4')
  await expect(page.locator('.exercise').first().locator('.exercise__status')).toContainText('已掌握')

  const thirdAfterReload = page.locator('.exercise').nth(2)
  await expect(thirdAfterReload.locator('textarea')).toHaveValue(thirdDraft)
  await thirdAfterReload.getByRole('button', { name: '我写好了，对答案' }).click()
  await expect(thirdAfterReload.locator('.exercise__panel--answer')).toBeVisible()
  await expect(thirdAfterReload.locator('.exercise__gate')).toHaveCount(0)

  await page.goto('/progress')
  await expect(page.locator('.saved-lessons li')).toContainText('变量、对象与类型')
  await expect(page.locator('.saved-lessons li')).toContainText('变量是贴在对象上的名字标签')
  await expect(page.locator('.practice-meter--exercise')).toContainText('1 / 120')

  await page.goto('/paths?path=analytics')
  await expect(page.locator('.path-tab[aria-selected="true"]')).toContainText('数据分析')
  await expect(page.locator('.path-overview__progress')).toContainText('0 / 77 项')
  await expect(page.locator('.path-overview__next')).toContainText('下一项 · 课程')
  await expect(page.locator('.path-overview__next')).toContainText('变量、对象与类型：一切皆对象')
  await expect(page.locator('.path-chip.is-done')).toHaveCount(0)
  await page.goto('/progress')
  const progressPath = page.locator('.progress-path')
  await expect(progressPath).toBeVisible()
  await expect(progressPath).toContainText('数据分析')
  await expect(progressPath).toContainText('0 / 77 项')
  await expect(progressPath).toContainText('0%')
  await expect(progressPath).toContainText('下一项 · 课程 · 阶段 1')
  await expect(progressPath).toContainText('变量、对象与类型：一切皆对象')
  await expect(progressPath.getByRole('link', { name: /继续这条路线/ })).toHaveAttribute(
    'href',
    '/learn/python-values-types',
  )
  await expect(progressPath.getByRole('link', { name: /切换或查看全部路线/ })).toHaveAttribute(
    'href',
    '/paths',
  )

  await page.goto('/')
  await page.keyboard.press('Control+K')
  const search = page.getByRole('searchbox', { name: '搜索全部内容' })
  await search.fill('储物柜')
  const firstResult = page.locator('.search-result').first()
  await expect(firstResult).toContainText('课程')
  await expect(firstResult).toContainText('变量、对象与类型')
  await expect(firstResult.locator('mark').first()).toHaveText('储物柜')
  await firstResult.click()
  await expect(page).toHaveURL(/\/learn\/python-values-types$/)

  await page.goto('/quiz/basics')
  await completeQuiz(page, 'wrong')
  const stateAfterWrong = await readStoredProgress(page)
  const reviewAfterWrong = (stateAfterWrong?.quizReview ?? {}) as Record<string, unknown>
  const wrongCount = Object.keys(reviewAfterWrong).length
  expect(wrongCount).toBeGreaterThan(0)
  const attempts = (stateAfterWrong?.quizAttempts ?? []) as Array<{ setId: string; total: number }>
  expect(attempts.at(-1)?.setId).toBe('basics')
  expect(attempts.at(-1)?.total).toBe(8)

  await page.goto('/quiz/review')
  await completeQuiz(page, 'correct')
  await expect(page.locator('.result-card__copy')).toContainText('错题本已经清空')
  const stateAfterReview = await readStoredProgress(page)
  expect(Object.keys((stateAfterReview?.quizReview ?? {}) as Record<string, unknown>)).toHaveLength(0)

  expect(errors).toEqual([])
})

test('Python practice lab runs tests in Pyodide, records passed tasks and links across the site', async ({
  page,
}) => {
  const errors = trackPageErrors(page)
  const pyodideRequests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/pyodide/')) {
      pyodideRequests.push(request.url())
    }
  })

  await page.goto('/practice?task=inspect-value')
  await expect(page.locator('h1').first()).toContainText('看懂不算会')
  await expect(page.locator('.practice-workspace h2')).toHaveText('先判断类型与可变性')
  await expect(page.locator('.practice-pack')).toHaveCount(10)
  await expect(page.locator('.practice-task')).toHaveCount(48)
  // 运行时近 14 MB，只应在用户真正点击运行后从本地 /pyodide/ 懒加载。
  expect(pyodideRequests).toEqual([])

  await page.getByRole('button', { name: '运行测试' }).click()
  await expect
    .poll(() => pyodideRequests.length, { timeout: 60_000 })
    .toBeGreaterThan(0)
  const pageOrigin = new URL(page.url()).origin
  expect(pyodideRequests.every((url) => new URL(url).origin === pageOrigin)).toBe(true)
  await expect(page.locator('.practice-banner--warn')).toContainText('0 / 5 项通过', {
    timeout: 90_000,
  })
  await expect(page.locator('.practice-test-list li.is-failed')).toHaveCount(5)
  await expect(page.locator('.practice-workspace .done-chip')).toHaveCount(0)
  const beforePass = await readStoredProgress(page)
  expect((beforePass?.pyLabs as string[] | undefined) ?? []).toEqual([])

  await page.getByRole('button', { name: '看提示' }).click()
  await expect(page.locator('.practice-note--hint')).toContainText('bytearray')
  await page.getByRole('button', { name: '收起提示' }).click()
  await page.getByRole('button', { name: '查看参考答案' }).click()
  await expect(page.locator('.practice-note--solution')).toContainText('frozenset')
  await page.getByRole('button', { name: '填入参考代码并运行' }).click()

  await expect(page.locator('.practice-banner--ok')).toContainText('全部 5 项测试通过', {
    timeout: 60_000,
  })
  await expect(page.locator('.practice-test-list li.is-passed')).toHaveCount(5)
  await expect(page.locator('.practice-workspace .done-chip')).toHaveText('已通过')
  await expect
    .poll(async () => {
      const state = await readStoredProgress(page)
      return (state?.pyLabs as string[] | undefined) ?? []
    })
    .toContain('inspect-value')

  await page.reload()
  await expect(page.locator('.practice-workspace .done-chip')).toHaveText('已通过')
  await expect(page.getByLabel('练习代码编辑器')).toHaveValue(/bytearray/)

  await page.locator('.practice-pack').filter({ hasText: '文件、事务与数据管道' }).click()
  await expect(page).toHaveURL(/pack=data-persistence/)
  await expect(page).toHaveURL(/task=safe-join/)
  await expect(page.locator('.practice-sidebar .practice-task')).toHaveCount(3)
  await expect(page.locator('.practice-workspace h2')).toHaveText('阻止路径穿越的安全拼接')

  await page.locator('.practice-pack').filter({ hasText: 'Web 校验、幂等与分页' }).click()
  await expect(page).toHaveURL(/pack=web-service/)
  await expect(page).toHaveURL(/task=validate-signup/)
  await expect(page.locator('.practice-sidebar .practice-task')).toHaveCount(3)
  await expect(page.locator('.practice-workspace h2')).toHaveText('在边界做运行时注册校验')
  await page.getByRole('button', { name: '运行测试' }).click()
  await expect(page.locator('.practice-banner--warn')).toContainText('0 / 5 项通过', {
    timeout: 60_000,
  })

  await page.locator('.practice-pack').filter({ hasText: '数据分析：清洗、指标与复算' }).click()
  await expect(page).toHaveURL(/pack=data-analytics/)
  await expect(page).toHaveURL(/task=select-paid-rows/)
  await expect(page.locator('.practice-sidebar .practice-task')).toHaveCount(11)
  await expect(page.locator('.practice-workspace h2')).toHaveText('像 DataFrame 一样筛选并派生列')

  await page.goto('/progress')
  await expect(page.locator('.practice-meter--labs')).toContainText('1 / 48')

  await page.goto('/learn?module=analytics')
  await expect(page.locator('.learn-aside__lab')).toContainText('已通过 1 / 48 道')
  await expect(page.locator('.lesson-row')).toHaveCount(9)

  await page.goto('/learn?module=basics')
  await expect(page.locator('.learn-aside__lab')).toContainText('已通过 1 / 48 道')
  await expect(page.locator('.lesson-group__progress .text-link')).toContainText('练习场 1/4')

  await page.goto('/learn/python-values-types')
  await expect(page.locator('.lesson-aside__labs')).toContainText('已通过 ✓')
  await expect(page.locator('.lesson-aside__labs a').first()).toHaveAttribute(
    'href',
    '/practice?task=inspect-value',
  )

  await page.goto('/')
  await expect(page.locator('.home-practice__meter')).toContainText('1 / 48')
  expect(errors).toEqual([])
})

test('Pyodide runtime reports timeouts and recovers with a fresh worker', async ({ page }) => {
  const errors = trackPageErrors(page)

  await page.goto('/practice?task=normalize-tags')
  await expect(page.locator('.practice-workspace h2')).toHaveText('清洗混杂的标签文本')
  const editor = page.getByLabel('练习代码编辑器')
  await editor.fill('def normalize_tags(raw):\n    while True:\n        pass')
  await page.getByRole('button', { name: '运行测试' }).click()
  await expect(page.locator('.practice-banner--error')).toContainText('运行超时', {
    timeout: 90_000,
  })
  await expect(page.locator('.practice-test-list')).toHaveCount(0)
  const afterTimeout = await readStoredProgress(page)
  expect((afterTimeout?.pyLabs as string[] | undefined) ?? []).not.toContain('normalize-tags')

  await page.getByRole('button', { name: '重置为初始代码' }).click()
  await expect(editor).toHaveValue(/def normalize_tags\(raw\):/)
  await expect(page.locator('.practice-banner--error')).toHaveCount(0)

  await page.getByRole('button', { name: '运行测试' }).click()
  await expect(page.locator('.practice-banner--warn')).toContainText('0 / 5 项通过', {
    timeout: 90_000,
  })
  await expect(page.locator('.practice-test-list li.is-failed')).toHaveCount(5)
  // Firefox 在强制终止正在执行 WASM 的 Worker 时，会额外在控制台记录一条
  // 来自 pyodide.asm.mjs 的 “uncaught exception: undefined”，这是超时中止的预期噪音。
  const unexpectedErrors = errors.filter(
    (error) =>
      !(error.includes('pyodide/pyodide.asm.mjs') && error.includes('uncaught exception: undefined')),
  )
  expect(unexpectedErrors).toEqual([])
})

test('wrong answers enter the mistake notebook and a correct review clears it', async ({ page }) => {
  const errors = trackPageErrors(page)
  await page.goto('/quiz/functions')
  await completeQuiz(page, 'wrong')

  const stateAfterWrong = await readStoredProgress(page)
  const reviewAfterWrong = (stateAfterWrong?.quizReview ?? {}) as Record<string, unknown>
  const wrongCount = Object.keys(reviewAfterWrong).length
  expect(wrongCount).toBeGreaterThan(0)
  const attempts = (stateAfterWrong?.quizAttempts ?? []) as Array<{ setId: string; total: number }>
  expect(attempts).toHaveLength(1)
  expect(attempts[0]?.setId).toBe('functions')
  expect(attempts[0]?.total).toBe(8)
  await expect(page.getByRole('link', { name: /重练 \d+ 道错题/ })).toBeVisible()

  await page.goto('/quiz')
  await expect(page.locator('.review-notebook__intro h2')).toContainText('道题还没真正弄懂')
  await expect(page.locator('.review-notebook__list li').first()).toBeVisible()
  await page.getByRole('link', { name: /重练错题/ }).click()

  await expect(page).toHaveURL(/\/quiz\/review$/)
  await expect(page.locator('h1').first()).toHaveText('错题重练')
  await completeQuiz(page, 'correct')
  await expect(page.locator('.result-card__copy')).toContainText('错题本已经清空')
  await expect(page.locator('.result-card__copy')).toContainText(`${wrongCount} / ${wrongCount}`)

  const stateAfterReview = await readStoredProgress(page)
  expect(Object.keys((stateAfterReview?.quizReview ?? {}) as Record<string, unknown>)).toHaveLength(0)
  expect((stateAfterReview?.quizAttempts as unknown[]).length).toBe(1)

  await page.goto('/quiz/review')
  await expect(page.locator('h1').first()).toHaveText('没有待重练的错题')
  expect(errors).toEqual([])
})

test('progress can be exported, reset, imported, and invalid files are rejected', async ({
  page,
}) => {
  const errors = trackPageErrors(page)
  await page.goto('/')
  await page.evaluate(
    ({ key, state }) => localStorage.setItem(key, JSON.stringify(state)),
    { key: STORAGE_KEY, state: sampleProgress },
  )
  await page.goto('/progress')

  const lessonCount = page.locator('.progress-stats article').first().locator('strong')
  await expect(lessonCount).toHaveText('2')
  await expect(page.locator('.review-records li')).toHaveCount(2)

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出进度 JSON' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(
    /^python-learning-center-progress-\d{4}-\d{2}-\d{2}\.json$/,
  )
  const downloadPath = await download.path()
  expect(downloadPath).toBeTruthy()
  const exported = JSON.parse(await readFile(downloadPath!, 'utf8')) as {
    app: string
    version: number
    progress: { completedLessons: string[] }
  }
  expect(exported.app).toBe('python-learning-center')
  expect(exported.version).toBe(1)
  expect(exported.progress.completedLessons).toEqual([
    'python-values-types',
    'python-strings-formatting',
  ])
  await expect(page.locator('.progress-transfer__feedback')).toContainText('进度文件已导出')

  await page.getByRole('button', { name: '重置学习进度' }).click()
  await page.getByRole('button', { name: '确认重置' }).click()
  await expect(lessonCount).toHaveText('0')
  await expect(page.locator('.review-records li')).toHaveCount(0)

  const fileInput = page.locator('input[type="file"]')
  await page.evaluate(
    ({ key, state }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          ...state,
          completedLessons: ['python-sql-sqlite'],
          favorites: ['python-sql-sqlite'],
          notes: { 'python-sql-sqlite': '我自己的笔记' },
          quizAttempts: [],
          quizReview: {},
        }),
      )
    },
    { key: STORAGE_KEY, state: sampleProgress },
  )
  await page.reload()
  await expect(lessonCount).toHaveText('1')

  await fileInput.setInputFiles(downloadPath!)
  await expect(page.locator('.progress-transfer__preview')).toContainText(
    '文件里：2 节课程 · 1 条测验记录 · 2 道错题 · 0 条笔记 · 0 道 Python 练习',
  )
  await expect(page.locator('.progress-transfer__preview')).toContainText('合并后：3 节课程')
  await page.getByRole('button', { name: '合并导入' }).click()
  await expect(page.locator('.progress-transfer__feedback')).toContainText('已合并导入')
  await expect(lessonCount).toHaveText('3')
  await expect(page.locator('.review-records li')).toHaveCount(2)
  await expect(page.locator('.saved-lessons li')).toHaveCount(1)
  await expect(page.locator('.saved-lessons li')).toContainText('我自己的笔记')

  await page.getByRole('button', { name: '重置学习进度' }).click()
  await page.getByRole('button', { name: '确认重置' }).click()
  await expect(lessonCount).toHaveText('0')
  await fileInput.setInputFiles(downloadPath!)
  await page.getByRole('button', { name: '覆盖导入' }).click()
  await expect(page.locator('.progress-transfer__feedback')).toContainText('已覆盖导入')
  await expect(lessonCount).toHaveText('2')
  await expect(page.locator('.review-records li')).toHaveCount(2)

  await fileInput.setInputFiles({
    name: 'bad-progress.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 2, completedLessons: [] })),
  })
  await expect(page.locator('.progress-transfer__feedback')).toContainText('进度文件版本不兼容')
  await expect(page.locator('.progress-transfer__preview')).toHaveCount(0)
  await expect(lessonCount).toHaveText('2')

  await fileInput.setInputFiles({
    name: 'node-progress.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        app: 'node-learning-center',
        version: 1,
        progress: { version: 1, completedLessons: [] },
      }),
    ),
  })
  await expect(page.locator('.progress-transfer__feedback')).toContainText(
    '这不是 Python 学习中心导出的进度文件',
  )
  await expect(page.locator('.progress-transfer__preview')).toHaveCount(0)
  await expect(lessonCount).toHaveText('2')

  await page.getByRole('button', { name: '已掌握' }).first().click()
  await expect(page.locator('.review-records li')).toHaveCount(1)
  await page.getByRole('button', { name: '清空错题本' }).click()
  await page.getByRole('button', { name: '确认清空' }).click()
  await expect(page.locator('.review-records li')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('learning loop tracks daily goal, streak, spaced review, mastery and Markdown report', async ({
  page,
}) => {
  const errors = trackPageErrors(page)
  const today = new Date()
  const isoAt = (daysAgo: number, hour = 10) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo, hour, 0).toISOString()
  const loopState = {
    version: 1,
    completedLessons: ['python-values-types'],
    projectSteps: {},
    checklist: {},
    exercises: {},
    topics: {},
    pyLabs: ['inspect-value'],
    favorites: [],
    notes: {},
    quizAttempts: [{ setId: 'basics', score: 8, total: 8, at: isoAt(0, 9) }],
    quizReview: {
      'py-basics-01': {
        questionId: 'py-basics-01',
        setId: 'basics',
        wrongAt: isoAt(2, 9),
        attempts: 1,
      },
      'py-basics-02': {
        questionId: 'py-basics-02',
        setId: 'basics',
        wrongAt: isoAt(0, 9),
        attempts: 1,
      },
    },
    activityLog: [
      { id: 'lesson:python-values-types', kind: 'lesson', minutes: 22, at: isoAt(1, 9) },
      { id: 'lab:inspect-value', kind: 'pyLab', minutes: 6, at: isoAt(0, 9) },
    ],
    dailyGoalMinutes: 20,
  }

  await page.goto('/')
  await page.evaluate(
    ({ key, state }) => localStorage.setItem(key, JSON.stringify(state)),
    { key: STORAGE_KEY, state: loopState },
  )
  await page.goto('/progress')

  const daily = page.locator('.progress-loop')
  await expect(daily).toContainText('今日学习 6 / 20 分钟')
  await expect(daily).toContainText('连续学习 2 天')
  await expect(daily.locator('.progress-loop__bar')).toHaveAttribute('aria-valuenow', '30')
  await expect(daily.locator('.activity-week li.is-active')).toHaveCount(2)
  await daily.getByRole('button', { name: '30 分钟' }).click()
  await expect(daily.getByRole('button', { name: '30 分钟' })).toHaveAttribute('aria-pressed', 'true')
  await expect(daily).toContainText('今日学习 6 / 30 分钟')
  await page.reload()
  await expect(page.locator('.progress-loop')).toContainText('今日学习 6 / 30 分钟')

  const reviewDue = page.locator('.progress-review-due')
  await expect(reviewDue.locator('h2')).toHaveText('今日待复习：1 道')
  await expect(reviewDue.locator('.due-review-list li')).toHaveCount(1)
  await expect(reviewDue.locator('.due-review-list li').first()).toContainText('执行下面的代码')
  await expect(reviewDue.getByRole('link', { name: /去复习/ })).toHaveAttribute(
    'href',
    '/quiz/review',
  )
  await expect(page.locator('.review-records li')).toHaveCount(2)

  const basicsRow = page.locator('.module-progress-row').first()
  await expect(basicsRow).toContainText('Python 基础')
  await expect(basicsRow.locator('.module-progress-row__mastery')).toContainText('%')
  await expect(basicsRow.locator('.module-progress-row__detail')).toContainText('练习场 1/4')

  const reportDownloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出学习报告 Markdown' }).click()
  const reportDownload = await reportDownloadPromise
  expect(reportDownload.suggestedFilename()).toMatch(
    /^python-learning-center-report-\d{4}-\d{2}-\d{2}\.md$/,
  )
  const reportPath = await reportDownload.path()
  const reportText = await readFile(reportPath!, 'utf8')
  expect(reportText).toContain('# Python 学习中心 · 学习报告')
  expect(reportText).toContain('今日待复习：1 道')
  expect(reportText).toContain('连续学习：当前 2 天')
  expect(reportText).toContain('## 模块掌握度')
  expect(reportText).toContain('Python 练习场：1 / 48 道')
  await expect(page.locator('.progress-transfer__feedback')).toContainText('学习报告已导出为 Markdown')
  expect(errors).toEqual([])
})

test('learning paths switch by goal, keyboard and deep links while tracking real progress', async ({
  page,
}) => {
  const errors = trackPageErrors(page)
  const storedPath = () => page.evaluate((key) => localStorage.getItem(key), PATH_STORAGE_KEY)
  const stageOneState = {
    version: 1,
    completedLessons: [
      'python-values-types',
      'python-strings-formatting',
      'python-lists-tuples',
      'python-dicts-sets',
      'python-control-flow',
      'python-functions-closures',
      'python-iterators-generators',
      'python-modules-env',
    ],
    projectSteps: {},
    checklist: {},
    exercises: {},
    topics: {},
    pyLabs: [
      'inspect-value',
      'normalize-tags',
      'paginate-items',
      'merge-carts',
      'pick-products',
      'make-password-validator',
      'running-average',
      'parse-cli',
    ],
    favorites: [],
    notes: {},
    quizAttempts: [
      { setId: 'basics', score: 8, total: 8, at: '2026-12-01T00:00:00.000Z' },
      { setId: 'functions', score: 8, total: 8, at: '2026-12-01T00:00:00.000Z' },
    ],
    quizReview: {},
  }
  const completedState = {
    ...stageOneState,
    completedLessons: [
      ...stageOneState.completedLessons,
      'python-pandas-model',
      'python-data-cleaning',
      'python-groupby-merge',
      'python-time-series',
      'python-analytics-delivery',
      'python-missing-values-dtypes',
      'python-merge-validation',
      'python-timezone-comparisons',
      'python-experiments-stats',
    ],
    pyLabs: [
      ...stageOneState.pyLabs,
      'safe-join',
      'apply-transfer',
      'aggregate-sales',
      'select-paid-rows',
      'clean-order-row',
      'aggregate-kpis',
      'weekly-rolling',
      'reproducible-checks',
      'fill-missing-values',
      'audit-merge-keys',
      'monthly-period-comparison',
      'proportion-confidence-interval',
      'window-sales-metrics',
      'ab-test-decision',
    ],
    topics: {
      'python-pandas-performance': [0, 1, 2, 3, 4],
      'python-analytics-reproducibility': [0, 1, 2, 3, 4],
      'python-pandas-data-quality': [0, 1, 2, 3, 4],
      'python-experiment-time-stats': [0, 1, 2, 3, 4],
      'python-data-integrity': [0, 1, 2, 3, 4],
    },
    projectSteps: { 'retail-analytics': [0, 1, 2, 3, 4, 5, 6, 7] },
    quizAttempts: [
      ...stageOneState.quizAttempts,
      { setId: 'data', score: 8, total: 8, at: '2026-12-01T00:00:00.000Z' },
      { setId: 'analytics', score: 8, total: 8, at: '2026-12-01T00:00:00.000Z' },
      { setId: 'mixed', score: 8, total: 8, at: '2026-12-01T00:00:00.000Z' },
    ],
  }

  await page.goto('/')
  const homePaths = page.locator('#learning-paths')
  await expect(homePaths).toBeVisible()
  await expect(homePaths.locator('.path-tab')).toHaveCount(5)
  await expect(homePaths.locator('.path-tab[aria-selected="true"]')).toContainText('完整进阶')
  await expect(homePaths.locator('.path-stage')).toHaveCount(4)
  await expect(homePaths.locator('.path-overview__next')).toContainText(
    '变量、对象与类型：一切皆对象',
  )
  await expect(homePaths.getByRole('link', { name: /打开学习路线详情页/ })).toHaveAttribute(
    'href',
    '/paths',
  )
  await expect(
    page.locator('.site-header .desktop-nav__link').filter({ hasText: '路线' }),
  ).toHaveAttribute('href', '/paths')

  await page.locator('.site-header .desktop-nav__link').filter({ hasText: '路线' }).click()
  await expect(page).toHaveURL(/\/paths$/)
  await expect(page).toHaveTitle('学习路线 · Python 学习中心')
  await expect(page.locator('h1').first()).toContainText('先选一条路线')
  await expect(page.locator('.paths-diagnostic')).toContainText('起点诊断')
  await expect(page.locator('.paths-goal')).toHaveCount(5)
  await expect(page.locator('.paths-goal.is-active')).toContainText('第一次系统学 Python')
  await expect(page.locator('.path-tab')).toHaveCount(5)
  await expect(page.locator('.path-tab[aria-selected="true"]')).toContainText('完整进阶')
  await expect(page.locator('.path-stage')).toHaveCount(4)

  await page.locator('.paths-goal').filter({ hasText: '后台服务' }).click()
  await expect(page).toHaveURL(/\/paths\?path=backend$/)
  await expect(page.locator('.path-tab[aria-selected="true"]')).toContainText('后端服务')
  await expect(page.locator('.path-overview h3')).toHaveText('把接口、异步与交付练成主线')
  await expect(page.locator('.path-overview__next')).toContainText('下一项 · 课程')
  await expect(page.locator('.path-overview__next')).toContainText('变量、对象与类型：一切皆对象')
  await expect(page.locator('.paths-goal.is-active')).toContainText('后台服务')
  expect(await storedPath()).toBe('backend')

  await page.reload()
  await expect(page.locator('.path-tab[aria-selected="true"]')).toContainText('后端服务')
  await page.goto('/paths')
  await expect(page.locator('.path-tab[aria-selected="true"]')).toContainText('后端服务')
  await expect(page.locator('.paths-goal.is-active')).toContainText('后台服务')

  await page.locator('.path-tab[aria-selected="true"]').focus()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/\/paths\?path=analytics$/)
  await expect(page.locator('#path-tab-analytics')).toBeFocused()
  await expect(page.locator('#path-tab-analytics')).toHaveAttribute('aria-selected', 'true')
  expect(await storedPath()).toBe('analytics')
  await page.keyboard.press('End')
  await expect(page).toHaveURL(/\/paths\?path=career$/)
  await expect(page.locator('#path-tab-career')).toBeFocused()
  await expect(page.locator('#path-tab-career')).toHaveAttribute('aria-selected', 'true')
  expect(await storedPath()).toBe('career')
  await page.keyboard.press('Home')
  await expect(page).toHaveURL(/\/paths\?path=full$/)
  await expect(page.locator('#path-tab-full')).toBeFocused()
  expect(await storedPath()).toBe('full')
  await page.keyboard.press('ArrowLeft')
  await expect(page).toHaveURL(/\/paths\?path=career$/)
  await expect(page.locator('#path-tab-career')).toBeFocused()
  expect(await storedPath()).toBe('career')

  await page.goto('/paths?path=analytics')
  await expect(page.locator('#path-tab-analytics')).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.path-overview h3')).toHaveText('从清洗、口径到可复现交付')
  await expect(page.locator('.path-stage')).toHaveCount(4)
  await expect(page.locator('.path-stage').nth(1).locator('.path-chip--lesson')).toHaveCount(5)
  await expect(page.locator('.path-chip[href="/projects/retail-analytics"]')).toBeVisible()
  await expect(page.locator('.path-chip[href="/practice?pack=data-analytics"]')).toBeVisible()
  await expect(page.locator('.path-chip[href="/topics/python-pandas-performance"]')).toBeVisible()
  expect(await storedPath()).toBe('analytics')

  await page.locator('.path-chip[href="/topics/python-experiment-time-stats"]').click()
  await expect(page).toHaveURL(/\/topics\/python-experiment-time-stats$/)
  await expect(page.locator('h1').first()).toBeVisible()
  await expect(page.locator('h1').first()).toContainText('时间')

  await page.goto('/paths?path=analytics')
  await page.evaluate(
    ({ key, state }) => localStorage.setItem(key, JSON.stringify(state)),
    { key: STORAGE_KEY, state: stageOneState },
  )
  await page.reload()
  await expect(page.locator('#path-tab-analytics .path-tab__meter')).toHaveText('23%')
  await expect(page.locator('.path-overview__progress')).toContainText('18 / 77 项')
  await expect(page.locator('.path-stage.is-complete')).toHaveCount(1)
  await expect(page.locator('.path-stage.is-complete')).toContainText('已完成')
  await expect(page.locator('.path-stage.is-current')).toContainText('pandas 清洗、分组与时间序列')
  await expect(page.locator('.path-overview__next')).toContainText('下一项 · 课程')
  await expect(page.locator('.path-overview__next')).toContainText(
    'pandas 数据模型：Series、DataFrame 与 Copy-on-Write',
  )
  await expect(page.locator('.path-chip.is-done')).toHaveCount(6)
  await expect(page.locator('.paths-goal.is-active')).toContainText('23% 已完成')

  await page.goto('/progress')
  const progressPath = page.locator('.progress-path')
  await expect(progressPath).toBeVisible()
  await expect(progressPath).toContainText('数据分析')
  await expect(progressPath).toContainText('18 / 77 项')
  await expect(progressPath).toContainText('23%')
  await expect(progressPath).toContainText('下一项 · 课程 · 阶段 2')
  await expect(progressPath).toContainText('pandas 数据模型：Series、DataFrame 与 Copy-on-Write')
  await expect(progressPath.getByRole('link', { name: /继续这条路线/ })).toHaveAttribute(
    'href',
    '/learn/python-pandas-model',
  )
  await expect(progressPath.getByRole('link', { name: /切换或查看全部路线/ })).toHaveAttribute(
    'href',
    '/paths',
  )

  await page.goto('/paths?path=analytics')
  await page.evaluate(
    ({ key, state }) => localStorage.setItem(key, JSON.stringify(state)),
    { key: STORAGE_KEY, state: completedState },
  )
  await page.reload()
  await expect(page.locator('#path-tab-analytics .path-tab__meter')).toHaveText('100%')
  await expect(page.locator('.path-overview__progress')).toContainText('77 / 77 项')
  await expect(page.locator('.path-overview__next')).toContainText('路线已完成')
  await expect(page.locator('.path-overview__actions')).toContainText('查看学习报告')
  await expect(page.locator('.path-stage.is-complete')).toHaveCount(4)
  await expect(page.locator('.paths-goal.is-active')).toContainText('100% 已完成')

  await page.goto('/progress')
  await expect(page.locator('.progress-path')).toContainText('路线已完成')
  await expect(
    page.locator('.progress-path').getByRole('link', { name: '查看全部路线', exact: true }),
  ).toHaveAttribute('href', '/paths')

  await page.goto('/')
  await page.keyboard.press('Control+K')
  const search = page.getByRole('searchbox', { name: '搜索全部内容' })
  await search.fill('后台服务')
  const pathResult = page
    .locator('.search-result')
    .filter({ hasText: '学习路线：后端服务' })
    .first()
  await expect(pathResult).toContainText('路线')
  await pathResult.click()
  await expect(page).toHaveURL(/\/paths\?path=backend$/)
  await expect(page.locator('h1').first()).toContainText('先选一条路线')
  await expect(page.locator('#path-tab-backend')).toHaveAttribute('aria-selected', 'true')
  expect(errors).toEqual([])
})

test('topic actions persist across reloads and can be cleared', async ({ page }) => {
  const errors = trackPageErrors(page)

  await page.goto('/topics')
  await expect(page.locator('.topic-card')).toHaveCount(15)
  const concurrencyFilter = page.locator('.topic-filter button').filter({ hasText: '并发' })
  await concurrencyFilter.click()
  await expect(concurrencyFilter).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.topic-card')).toHaveCount(2)
  const dataFilter = page.locator('.topic-filter button').filter({ hasText: '数据' })
  await dataFilter.click()
  await expect(page.locator('.topic-card')).toHaveCount(5)
  await page.locator('.topic-filter button').filter({ hasText: '全部' }).click()
  await expect(page.locator('.topic-card')).toHaveCount(15)

  await page.goto('/topics/python-object-model')
  await expect(page).toHaveTitle('Python 对象模型：可变性、身份与协议 · Python 学习中心')
  await expect(page.locator('h1').first()).toContainText('Python 对象模型')
  await expect(page.locator('.topic-action-list li')).toHaveCount(5)
  const firstItem = page.locator('.topic-action-list li').first()
  const checkbox = firstItem.locator('input[type="checkbox"]')
  await expect(checkbox).not.toBeChecked()
  await firstItem.locator('label').click()
  await expect(checkbox).toBeChecked()
  await expect(page.locator('.topic-actions__meter strong')).toHaveText('1 / 5')

  await page.reload()
  await expect(page.locator('.topic-action-list li').first().locator('input[type="checkbox"]')).toBeChecked()
  await expect(page.locator('.topic-actions__meter strong')).toHaveText('1 / 5')
  await page.getByRole('button', { name: '清空本专题勾选' }).click()
  await expect(page.locator('.topic-action-list li').first().locator('input[type="checkbox"]')).not.toBeChecked()
  await expect(page.locator('.topic-actions__meter strong')).toHaveText('0 / 5')
  expect(errors).toEqual([])
})

test('lesson favorites and notes persist and appear on the progress page', async ({ page }) => {
  const errors = trackPageErrors(page)
  await page.goto('/learn/python-sql-sqlite')
  await expect(page.locator('h1').first()).toContainText('sqlite3 与事务')

  await page.getByRole('button', { name: '收藏本节' }).click()
  const favorite = page.getByRole('button', { name: /已收藏/ })
  await expect(favorite).toHaveAttribute('aria-pressed', 'true')

  const note = '先 SELECT 再 UPDATE 会有竞态，条件更新要放进事务。'
  const noteInput = page.getByLabel('本节笔记')
  await noteInput.fill(note)
  await page.getByRole('button', { name: '保存笔记' }).click()
  await expect(page.locator('.lesson-notes').getByRole('status')).toContainText('笔记已保存')

  await page.reload()
  await expect(page.getByRole('button', { name: /已收藏/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('本节笔记')).toHaveValue(note)

  await page.goto('/progress')
  const saved = page.locator('.saved-lessons li')
  await expect(saved).toHaveCount(1)
  await expect(saved).toContainText('sqlite3 与事务')
  await expect(saved).toContainText('先 SELECT 再 UPDATE')

  await page.goto('/learn/python-sql-sqlite')
  await page.getByRole('button', { name: '删除笔记' }).click()
  await expect(page.locator('.lesson-notes').getByRole('status')).toContainText('笔记已删除')
  await expect(page.getByLabel('本节笔记')).toHaveValue('')
  expect(errors).toEqual([])
})

test('cheatsheet supports search, category filters, deep links and copy', async ({
  page,
  context,
  browserName,
}) => {
  const errors = trackPageErrors(page)
  // 仅 Chromium 支持通过 Playwright 授权 clipboard-read / clipboard-write；
  // Firefox 使用 launchOptions 中的测试首选项，WebKit 不允许自动化上下文读取系统剪贴板。
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  }
  if (browserName === 'webkit') {
    // 记录传给真实 navigator.clipboard.writeText 的文本并继续执行原调用，
    // 写入是否成功仍由按钮切换为“已复制”确认。
    await page.addInitScript(() => {
      const original = navigator.clipboard.writeText.bind(navigator.clipboard)
      const holder = window as unknown as { __copiedText?: string }
      navigator.clipboard.writeText = async (text: string) => {
        holder.__copiedText = text
        await original(text)
      }
    })
  }

  await page.goto('/')
  await expect(page).toHaveTitle('从语言内功到生产服务 · Python 学习中心')
  await expect(page.locator('.hero-terminal')).toContainText('pytest -q')
  await expect(page.locator('.home-hero__cta').getByRole('link', { name: '打开语法速查' })).toHaveAttribute(
    'href',
    '/cheatsheet',
  )
  const homeCheatSection = page.locator('.section--muted').filter({ hasText: '语法速查' })
  await expect(homeCheatSection.locator('.home-topic')).toHaveCount(7)
  await expect(homeCheatSection.locator('.home-topic').first()).toContainText('基础语法')
  await expect(homeCheatSection.locator('.home-topic').last()).toContainText('数据分析')
  await homeCheatSection.locator('.home-topic').first().click()

  await expect(page).toHaveURL(/\/cheatsheet$/)
  await expect(page).toHaveTitle('语法速查表 · Python 学习中心')
  await expect(page.locator('h1').first()).toContainText('忘了写法')
  await expect(page.locator('.command-hero-note')).toContainText('7 类 · 64 条写法')
  await expect(page.locator('.command-card')).toHaveCount(64)
  await expect(page.locator('.command-group')).toHaveCount(7)
  await expect(page.locator('.category-tabs button')).toHaveCount(8)
  await expect(page.locator('.command-toolbar__count')).toHaveText('64 条结果')

  const searchInput = page.locator('.search-field input')
  const categoryTabs = page.locator('.category-tabs')
  await searchInput.fill('解包 星号')
  await expect(page.locator('.command-toolbar__count')).toHaveText('1 条结果')
  await expect(page.locator('.command-card')).toHaveCount(1)
  await expect(page.locator('#cheat-unpacking')).toBeVisible()

  await categoryTabs.getByRole('button', { name: /函数与类/ }).click()
  await expect(page.locator('.empty-state__code')).toHaveText('0 CHEATS')
  await expect(page.locator('.empty-state')).toContainText('没有匹配的速查条目')
  await page.getByRole('button', { name: '清除筛选' }).click()
  await expect(searchInput).toHaveValue('')
  await expect(page.locator('.command-toolbar__count')).toHaveText('64 条结果')
  await expect(page.locator('.command-card')).toHaveCount(64)
  await expect(page).toHaveURL(/\/cheatsheet$/)

  await categoryTabs.getByRole('button', { name: /异常、文件与数据/ }).click()
  await expect(page.locator('.command-toolbar__count')).toHaveText('8 条结果')
  await expect(page.locator('.command-group')).toHaveCount(1)
  await expect(page.locator('.category-tabs button[aria-pressed="true"]')).toContainText(
    '异常、文件与数据',
  )
  await searchInput.fill('BEGIN IMMEDIATE')
  await expect(page.locator('.command-toolbar__count')).toHaveText('1 条结果')
  await expect(page.locator('#cheat-sqlite-transaction')).toBeVisible()
  await page.getByRole('button', { name: '清除搜索' }).click()
  await expect(searchInput).toHaveValue('')
  await expect(page.locator('.command-card')).toHaveCount(64)

  await categoryTabs.getByRole('button', { name: /数据分析/ }).click()
  await expect(page.locator('.command-toolbar__count')).toHaveText('16 条结果')
  await expect(page.locator('.command-group')).toHaveCount(1)
  await expect(page.locator('.category-tabs button[aria-pressed="true"]')).toContainText('数据分析')
  await searchInput.fill('read_parquet')
  await expect(page.locator('.command-toolbar__count')).toHaveText('1 条结果')
  await expect(page.locator('#cheat-duckdb-parquet-sql')).toBeVisible()
  await expect(page.locator('#cheat-duckdb-parquet-sql')).toContainText('15000')
  await page.getByRole('button', { name: '清除搜索' }).click()
  await expect(page.locator('.command-card')).toHaveCount(64)

  await searchInput.fill('不存在的速查关键词xyz')
  await expect(page.locator('.empty-state__code')).toHaveText('0 CHEATS')
  await expect(page.locator('.command-card')).toHaveCount(0)
  await page.getByRole('button', { name: '清除筛选' }).click()
  await expect(page.locator('.command-card')).toHaveCount(64)

  await page.goto(`/cheatsheet?q=${encodeURIComponent('sqlite3 参数化查询与事务')}`)
  await expect(searchInput).toHaveValue('sqlite3 参数化查询与事务')
  await expect(page.locator('.command-card')).toHaveCount(1)
  await expect(page.locator('#cheat-sqlite-transaction')).toBeVisible()
  const copyButton = page.getByRole('button', {
    name: /^(复制示例|已复制)：sqlite3 参数化查询与事务$/,
  })
  await copyButton.click()
  await expect(copyButton).toHaveText('已复制')
  const clipboard =
    browserName === 'webkit'
      ? await page.evaluate(() => (window as unknown as { __copiedText?: string }).__copiedText ?? '')
      : await page.evaluate(() => navigator.clipboard.readText())
  expect(clipboard).toContain('BEGIN IMMEDIATE')
  await expect(copyButton).toHaveText('复制示例', { timeout: 4_000 })
  expect(errors).toEqual([])
})

test('project pages track step progress and persist across reloads', async ({ page }) => {
  const errors = trackPageErrors(page)

  await page.goto('/projects')
  await expect(page.locator('.project-feature')).toHaveCount(5)
  await expect(page.locator('.run-chip--spec')).toHaveCount(3)
  await expect(page.locator('.run-chip--ready')).toHaveCount(2)

  const projectSpecs = [
    ['ledger-api', 9],
    ['job-queue', 7],
    ['vaultdrop', 8],
    ['pulseboard', 7],
    ['retail-analytics', 8],
  ] as const
  for (const [slug, steps] of projectSpecs) {
    await page.goto(`/projects/${slug}`)
    await expect(page.locator('.project-step')).toHaveCount(steps)
    await expect(
      page.locator(
        slug === 'retail-analytics' || slug === 'ledger-api' ? '.run-chip--ready' : '.run-chip--spec',
      ),
    ).toBeVisible()
    await expect(page.locator('.project-aside__card')).toBeVisible()
  }

  await page.goto('/projects/retail-analytics')
  await expect(page).toHaveTitle('RetailPulse：零售经营分析与 DuckDB 复算 · 项目实战 · Python 学习中心')
  await expect(page.locator('.project-local')).toBeVisible()
  await expect(page.locator('.project-local__path')).toContainText('local-projects/retail-analytics')
  await expect(page.locator('.project-local')).toContainText('python -m retail_analytics run')
  await expect(page.locator('.project-local')).toContainText('python -m pytest -q')
  await expect(page.locator('.project-local .code-block__lang')).toHaveText(/^powershell$/i)
  await expect(page.locator('.project-local__outputs li').filter({ hasText: 'reports/report.md' })).toBeVisible()
  await expect(page.locator('.project-aside__local')).toContainText('LOCAL PROJECT')
  await expect(page.locator('.project-hero__progress strong')).toHaveText('0 / 8')

  await page.goto('/projects/ledger-api')
  await expect(page).toHaveTitle('LedgerFlow：复式记账与对账 API · 项目实战 · Python 学习中心')
  await expect(page.locator('.project-hero__progress strong')).toHaveText('0 / 9')
  await expect(page.locator('.project-local')).toBeVisible()
  await expect(page.locator('.project-local__path')).toContainText('local-projects/ledger-flow')
  await expect(page.locator('.project-local')).toContainText('python -m pytest -q')
  await expect(page.locator('.project-local')).toContainText('python -m ledger_flow demo')
  await expect(
    page.locator('.project-local__outputs li').filter({ hasText: 'reports/reconcile_report.json' }),
  ).toBeVisible()
  await expect(
    page.locator('.project-local__outputs li').filter({ hasText: 'reports/openapi.json' }),
  ).toBeVisible()
  await expect(page.locator('.project-local__note')).toContainText('Docker')
  await expect(page.locator('.project-local__note')).toContainText('PostgreSQL')
  await expect(page.locator('.project-aside__local')).toContainText('LOCAL PROJECT')
  const firstStep = page.locator('.project-step').first()
  await firstStep.locator('.step-toggle').click()
  await expect(firstStep.locator('.step-toggle')).toHaveText('✓ 已完成')
  await expect(firstStep.locator('.step-toggle')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.project-hero__progress strong')).toHaveText('1 / 9')
  await expect(page.locator('.project-aside__card')).toContainText('1 / 9')

  await page.reload()
  await expect(page.locator('.project-hero__progress strong')).toHaveText('1 / 9')
  await expect(page.locator('.project-step').first().locator('.step-toggle')).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  await page.goto('/projects')
  await expect(page.locator('.project-feature').first()).toContainText('1 / 9')
  await expect(page.locator('.project-feature').first()).toContainText('继续项目')
  expect(errors).toEqual([])
})

test('global search covers all content types, keyboard navigation and highlights matches', async ({
  page,
}) => {
  const errors = trackPageErrors(page)
  await page.goto('/')
  await page.keyboard.press('Control+K')

  const input = page.getByRole('searchbox', { name: '搜索全部内容' })
  await expect(input).toBeVisible()
  await expect(page.locator('.search-dialog__quick button')).toHaveText([
    '生成器',
    '事务',
    '幂等',
    'Pydantic',
    'asyncio',
  ])
  await page.keyboard.press('Escape')
  await expect(input).toBeHidden()

  await page.keyboard.press('Control+K')
  await page.locator('.search-dialog__quick button').filter({ hasText: '生成器' }).click()
  const results = page.locator('.search-result')
  await expect(results.first()).toContainText('课程')
  await expect(results.first()).toContainText('迭代器与生成器：按需产出数据流')
  await expect(results.first()).toHaveAttribute('data-selected', 'true')
  await expect(results.nth(1)).toContainText('速查')
  await expect(results.nth(1)).toContainText('生成器函数与 yield')
  await page.keyboard.press('ArrowDown')
  await expect(results.nth(1)).toHaveAttribute('data-selected', 'true')
  await expect(results.nth(1)).toHaveClass(/is-selected/)
  await expect(results.first()).toHaveAttribute('data-selected', 'false')
  await page.keyboard.press('ArrowUp')
  await expect(results.first()).toHaveAttribute('data-selected', 'true')
  await page.keyboard.press('ArrowDown')
  await expect(results.nth(1)).toHaveAttribute('data-selected', 'true')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/cheatsheet\?q=/)
  await expect(input).toBeHidden()
  await expect(page.locator('.command-card')).toHaveCount(1)
  await expect(page.locator('.command-card h3')).toHaveText('生成器函数与 yield')

  await page.keyboard.press('Control+K')
  await input.fill('储物柜')
  const lessonResult = page.locator('.search-result').first()
  await expect(lessonResult).toContainText('课程')
  await expect(lessonResult).toContainText('变量、对象与类型：一切皆对象')
  await expect(lessonResult.locator('mark').first()).toHaveText('储物柜')
  await lessonResult.click()
  await expect(page).toHaveURL(/\/learn\/python-values-types$/)
  await expect(page.locator('h1').first()).toContainText('变量、对象与类型')

  await page.keyboard.press('Control+K')
  await input.fill('inspect_value')
  const practiceResult = page
    .locator('.search-result')
    .filter({ hasText: 'Python 练习：先判断类型与可变性' })
    .first()
  await expect(practiceResult).toContainText('练习')
  await practiceResult.click()
  await expect(page).toHaveURL(/\/practice\?task=inspect-value$/)
  await expect(page.locator('.practice-workspace h2')).toHaveText('先判断类型与可变性')

  await page.keyboard.press('Control+K')
  await input.fill('LedgerFlow')
  const projectResult = page.locator('.search-result').first()
  await expect(projectResult).toContainText('项目')
  await expect(projectResult).toContainText('LedgerFlow')
  await projectResult.click()
  await expect(page).toHaveURL(/\/projects\/ledger-api$/)
  await expect(page.locator('h1').first()).toContainText('LedgerFlow')

  await page.keyboard.press('Control+K')
  await input.fill('RetailPulse')
  const retailResult = page.locator('.search-result').first()
  await expect(retailResult).toContainText('项目')
  await expect(retailResult).toContainText('RetailPulse')
  await retailResult.click()
  await expect(page).toHaveURL(/\/projects\/retail-analytics$/)
  await expect(page.locator('h1').first()).toContainText('RetailPulse')
  await expect(page.locator('.project-local')).toContainText('python -m retail_analytics run')

  await page.keyboard.press('Control+K')
  await input.fill('read_parquet')
  const duckdbResult = page
    .locator('.search-result')
    .filter({ hasText: 'DuckDB 直接查询 Parquet 独立复算' })
    .first()
  await expect(duckdbResult).toContainText('速查')
  await duckdbResult.click()
  await expect(page).toHaveURL(/\/cheatsheet\?q=/)
  await expect(page.locator('#cheat-duckdb-parquet-sql')).toBeVisible()

  await page.keyboard.press('Control+K')
  await input.fill('的真面目')
  const topicResult = page.locator('.search-result').first()
  await expect(topicResult).toContainText('专题')
  await expect(topicResult).toContainText('GIL 的真面目')
  await expect(topicResult.locator('mark').first()).toHaveText('的真面目')
  await topicResult.click()
  await expect(page).toHaveURL(/\/topics\/python-concurrency-model$/)
  await expect(page.locator('h1').first()).toContainText('并发选型')

  await page.keyboard.press('Control+K')
  await input.fill('质量门禁')
  const pathResult = page
    .locator('.search-result')
    .filter({ hasText: '学习路线：测试与质量' })
    .first()
  await expect(pathResult).toContainText('路线')
  await pathResult.click()
  await expect(page).toHaveURL(/\/paths\?path=quality$/)
  await expect(page.locator('#path-tab-quality')).toHaveAttribute('aria-selected', 'true')
  expect(errors).toEqual([])
})

test('internal links from the main sections all resolve', async ({ page }) => {
  test.setTimeout(180_000)
  const errors = trackPageErrors(page)
  const queue = [
    '/',
    '/paths',
    '/learn',
    '/practice',
    '/quiz',
    '/projects',
    '/topics',
    '/cheatsheet',
    '/progress',
  ]
  const seen = new Set<string>()
  const broken: string[] = []

  while (queue.length > 0 && seen.size < 220) {
    const route = queue.shift()
    if (!route || seen.has(route)) continue
    seen.add(route)

    const response = await page.goto(route)
    if (!response || response.status() >= 400) {
      broken.push(`${route} · HTTP ${response?.status() ?? 'no response'}`)
      continue
    }
    await page.locator('h1').first().waitFor({ state: 'visible', timeout: 5_000 }).catch(() => null)
    const missingHeading = (await page.locator('h1').count()) === 0
    const notFound = (await page.locator('.empty-state__code', { hasText: '404 / NOT FOUND' }).count()) > 0
    if (missingHeading || notFound) {
      broken.push(`${route} · did not render`)
      continue
    }

    const hrefs = await page.locator('a[href^="/"]').evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute('href') ?? ''),
    )
    for (const href of hrefs) {
      const path = href.split('#')[0]?.split('?')[0]
      if (path && !seen.has(path) && !queue.includes(path)) queue.push(path)
    }
  }

  expect(seen.size).toBeGreaterThan(50)
  expect(broken).toEqual([])
  expect(errors).toEqual([])
})

test('key pages have no horizontal overflow at desktop width', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(
    ({ key, state }) => localStorage.setItem(key, JSON.stringify(state)),
    { key: STORAGE_KEY, state: sampleProgress },
  )
  const desktopRoutes = [
    '/',
    '/paths',
    '/paths?path=analytics',
    '/paths?path=career',
    '/learn?module=basics',
    '/learn/python-values-types',
    '/learn/python-iterators-generators',
    '/learn/python-pandas-model',
    '/learn/python-data-cleaning',
    '/learn/python-analytics-delivery',
    '/learn/python-missing-values-dtypes',
    '/learn/python-merge-validation',
    '/learn/python-timezone-comparisons',
    '/learn/python-experiments-stats',
    '/learn/python-sql-window-cte',
    '/learn/python-sql-modeling-indexes',
    '/learn/python-sqlalchemy-orm',
    '/learn/python-postgres-alembic',
    '/learn/python-cli-env',
    '/learn/python-git-workflow',
    '/learn/python-venv-deps',
    '/learn/python-ci-collab',
    '/practice',
    '/practice?task=inspect-value',
    '/practice?task=validate-signup',
    '/practice?task=clean-order-row',
    '/practice?task=latest-entry-per-account',
    '/quiz',
    '/quiz/basics',
    '/quiz/analytics',
    '/quiz/sql',
    '/quiz/workflow',
    '/quiz/mixed',
    '/projects',
    '/projects/ledger-api',
    '/projects/retail-analytics',
    '/topics',
    '/topics/python-object-model',
    '/topics/python-pandas-performance',
    '/topics/python-analytics-reproducibility',
    '/topics/python-pandas-data-quality',
    '/topics/python-experiment-time-stats',
    '/topics/python-docker-deployment',
    '/topics/python-job-search',
    '/cheatsheet',
    '/cheatsheet?q=read_parquet',
    '/progress',
  ]
  for (const route of desktopRoutes) {
    await page.goto(route)
    await expect(page.locator('h1').first()).toBeVisible()
    const overflow = await horizontalOverflow(page)
    expect(overflow, `${route} should not overflow horizontally`).toBeLessThanOrEqual(1)
  }
})

test('header and practice layout have no horizontal overflow around the header breakpoint', async ({
  page,
}) => {
  const routes = ['/', '/paths', '/practice', '/practice?task=validate-signup', '/cheatsheet']
  for (const width of [1041, 1101, 1150, 1201]) {
    await page.setViewportSize({ width, height: 900 })
    for (const route of routes) {
      await page.goto(route)
      await expect(page.locator('h1').first()).toBeVisible()
      const overflow = await horizontalOverflow(page)
      expect(overflow, `${route} should not overflow horizontally at ${width}px`).toBeLessThanOrEqual(
        1,
      )
    }
  }
})

test('key pages have no horizontal overflow at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(
    ({ key, state }) => localStorage.setItem(key, JSON.stringify(state)),
    { key: STORAGE_KEY, state: sampleProgress },
  )
  const mobileRoutes = [
    '/',
    '/paths',
    '/paths?path=analytics',
    '/paths?path=career',
    '/learn/python-values-types',
    '/learn/python-sql-sqlite',
    '/learn/python-fastapi-contracts',
    '/learn/python-pandas-model',
    '/learn/python-analytics-delivery',
    '/learn/python-missing-values-dtypes',
    '/learn/python-merge-validation',
    '/learn/python-experiments-stats',
    '/learn/python-sql-window-cte',
    '/learn/python-postgres-alembic',
    '/learn/python-cli-env',
    '/learn/python-ci-collab',
    '/practice',
    '/practice?task=inspect-value',
    '/practice?task=validate-signup',
    '/practice?task=clean-order-row',
    '/practice?task=latest-entry-per-account',
    '/quiz',
    '/quiz/basics',
    '/quiz/analytics',
    '/quiz/sql',
    '/quiz/workflow',
    '/quiz/mixed',
    '/projects',
    '/projects/ledger-api',
    '/projects/retail-analytics',
    '/topics',
    '/topics/python-object-model',
    '/topics/python-concurrency-model',
    '/topics/python-analytics-reproducibility',
    '/topics/python-pandas-data-quality',
    '/topics/python-experiment-time-stats',
    '/topics/python-docker-deployment',
    '/topics/python-job-search',
    '/cheatsheet',
    '/progress',
  ]
  for (const route of mobileRoutes) {
    await page.goto(route)
    await expect(page.locator('h1').first()).toBeVisible()
    const overflow = await horizontalOverflow(page)
    expect(overflow, `${route} should not overflow horizontally`).toBeLessThanOrEqual(1)
  }
})

test('detail pages with long code tokens have no horizontal overflow at 320px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 })
  const detailRoutes = [
    '/paths?path=analytics',
    '/paths?path=quality',
    '/paths?path=career',
    '/learn/python-dicts-sets',
    '/learn/python-files-paths',
    '/learn/python-test-strategy',
    '/learn/python-modules-env',
    '/learn/python-data-pipeline',
    '/learn/python-dependency-injection',
    '/learn/python-pandas-model',
    '/learn/python-data-cleaning',
    '/learn/python-groupby-merge',
    '/learn/python-time-series',
    '/learn/python-analytics-delivery',
    '/learn/python-missing-values-dtypes',
    '/learn/python-merge-validation',
    '/learn/python-timezone-comparisons',
    '/learn/python-experiments-stats',
    '/learn/python-sql-window-cte',
    '/learn/python-sql-modeling-indexes',
    '/learn/python-sqlalchemy-orm',
    '/learn/python-postgres-alembic',
    '/learn/python-cli-env',
    '/learn/python-git-workflow',
    '/learn/python-venv-deps',
    '/learn/python-ci-collab',
    '/projects/vaultdrop',
    '/projects/pulseboard',
    '/projects/retail-analytics',
    '/topics/python-delivery-operations',
    '/topics/python-observability',
    '/topics/python-pandas-performance',
    '/topics/python-analytics-reproducibility',
    '/topics/python-pandas-data-quality',
    '/topics/python-experiment-time-stats',
    '/topics/python-docker-deployment',
    '/topics/python-job-search',
    '/quiz/mixed',
    '/quiz/analytics',
    '/quiz/sql',
    '/quiz/workflow',
    '/quiz/review',
    '/progress',
  ]
  for (const route of detailRoutes) {
    await page.goto(route)
    await expect(page.locator('h1').first()).toBeVisible()
    const overflow = await horizontalOverflow(page)
    expect(overflow, `${route} should not overflow horizontally at 320px`).toBeLessThanOrEqual(1)
  }
})
