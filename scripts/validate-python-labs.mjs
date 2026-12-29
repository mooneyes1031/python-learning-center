import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'py-labs-'))
const moduleDir = path.join(tmpRoot, 'modules')

function transpile(sourcePath, outPath) {
  const source = fs.readFileSync(sourcePath, 'utf8')
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: sourcePath,
  }).outputText
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(
    outPath,
    output.replace(/from\s+['"](\.[^'"]+?)['"]/g, (match, specifier) => {
      if (specifier.endsWith('.mjs') || specifier.endsWith('.js')) return match
      return `from '${specifier}.mjs'`
    }),
    'utf8',
  )
}

function cleanup() {
  fs.rmSync(tmpRoot, { recursive: true, force: true })
}

let exitCode = 0
try {
  // 1. 转译数据与测试协议，加载题目数据
  transpile(path.join(root, 'src/data/pyLabs.ts'), path.join(moduleDir, 'pyLabs.mjs'))
  const packDir = path.join(root, 'src/data/pyLabs')
  for (const file of fs.readdirSync(packDir).filter((name) => name.endsWith('.ts'))) {
    transpile(path.join(packDir, file), path.join(moduleDir, 'pyLabs', file.replace(/\.ts$/, '.mjs')))
  }
  transpile(path.join(root, 'src/lib/pyLabHarness.ts'), path.join(moduleDir, 'pyLabHarness.mjs'))

  const { pyLabPacks, pyLabTasks } = await import(pathToFileURL(path.join(moduleDir, 'pyLabs.mjs')).href)
  const { PY_LAB_HARNESS } = await import(pathToFileURL(path.join(moduleDir, 'pyLabHarness.mjs')).href)

  // 2. 结构校验
  const problems = []
  const lessonSlugs = new Set()
  const courseDir = path.join(root, 'src/data/courses')
  for (const file of fs.readdirSync(courseDir).filter((name) => name.endsWith('.ts'))) {
    const source = fs.readFileSync(path.join(courseDir, file), 'utf8')
    for (const match of source.matchAll(/^\s{4}slug:\s*'([^']+)'/gm)) lessonSlugs.add(match[1])
  }

  const packIds = new Set()
  for (const pack of pyLabPacks) {
    if (packIds.has(pack.id)) problems.push(`题包 id 重复：${pack.id}`)
    packIds.add(pack.id)
    if (!pack.title || !pack.description || !pack.lessonSlugs.length) {
      problems.push(`题包 ${pack.id} 缺少标题、描述或课程关联`)
    }
    for (const slug of pack.lessonSlugs) {
      if (!lessonSlugs.has(slug)) problems.push(`题包 ${pack.id} 引用了不存在的课程 ${slug}`)
    }
  }

  const taskIds = new Set()
  const taskById = new Map()
  for (const task of pyLabTasks) {
    if (taskIds.has(task.id)) problems.push(`题目 id 重复：${task.id}`)
    taskIds.add(task.id)
    taskById.set(task.id, task)
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(task.entry)) problems.push(`题目 ${task.id} 的 entry 非法：${task.entry}`)
    if (!task.prompt || !task.hint || !task.explanation) problems.push(`题目 ${task.id} 缺少题面、提示或解析`)
    if (!task.requirements?.length) problems.push(`题目 ${task.id} 缺少验收要求`)
    if (!task.tests?.length) problems.push(`题目 ${task.id} 缺少测试`)
    if (task.starter.trim() === task.solution.trim()) problems.push(`题目 ${task.id} 的 starter 与 solution 相同`)
    if (!packIds.has(task.packId)) problems.push(`题目 ${task.id} 引用了不存在的题包 ${task.packId}`)
    if (!lessonSlugs.has(task.lessonSlug)) problems.push(`题目 ${task.id} 引用了不存在的课程 ${task.lessonSlug}`)
    for (const test of task.tests ?? []) {
      if (!test.name || !test.code) problems.push(`题目 ${task.id} 存在空测试`)
    }
  }
  for (const pack of pyLabPacks) {
    if (!pyLabTasks.some((task) => task.packId === pack.id)) problems.push(`题包 ${pack.id} 没有任何题目`)
  }
  for (const slug of lessonSlugs) {
    if (!pyLabTasks.some((task) => task.lessonSlug === slug)) problems.push(`课程 ${slug} 没有关联任何练习题`)
  }

  if (problems.length) {
    console.error('练习场数据校验失败：')
    for (const problem of problems) console.error('  - ' + problem)
    exitCode = 1
  }

  // 3. 用本机 Python 运行生产版断言协议，验证题解全部通过、初始代码无法通过
  const runs = []
  for (const task of pyLabTasks) {
    runs.push({ key: 'solution', id: task.id, code: task.solution, entry: task.entry, tests: task.tests })
    runs.push({ key: 'starter', id: task.id, code: task.starter, entry: task.entry, tests: task.tests })
  }

  fs.writeFileSync(path.join(tmpRoot, 'harness.py'), PY_LAB_HARNESS, 'utf8')
  fs.writeFileSync(path.join(tmpRoot, 'tasks.json'), JSON.stringify(runs), 'utf8')

  const runner = `import json
from pathlib import Path

base = Path(__file__).resolve().parent
payload = json.loads((base / 'tasks.json').read_text(encoding='utf-8'))
harness_code = (base / 'harness.py').read_text(encoding='utf-8')
results = []
for job in payload:
    ns = {'_lab_request': json.dumps({'code': job['code'], 'entry': job['entry'], 'tests': job['tests']})}
    try:
        exec(compile(harness_code, '<harness>', 'exec'), ns)
        evaluation = json.loads(ns['_lab_json'])
        results.append({'key': job['key'], 'id': job['id'], 'evaluation': evaluation})
    except BaseException as exc:
        results.append({'key': job['key'], 'id': job['id'], 'runnerError': type(exc).__name__ + ': ' + str(exc)})
(base / 'results.json').write_text(json.dumps(results), encoding='utf-8')
`
  fs.writeFileSync(path.join(tmpRoot, 'runner.py'), runner, 'utf8')

  const python = process.env.PYTHON || 'python'
  const proc = spawnSync(python, [path.join(tmpRoot, 'runner.py')], { encoding: 'utf8' })
  if (proc.error) {
    console.error(`无法启动 Python（${python}）：${proc.error.message}`)
    exitCode = 1
  } else if (proc.status !== 0) {
    console.error('Python 校验进程异常退出：')
    console.error(proc.stderr || proc.stdout)
    exitCode = 1
  } else {
    const results = JSON.parse(fs.readFileSync(path.join(tmpRoot, 'results.json'), 'utf8'))
    let passedTasks = 0
    const failures = []
    for (const result of results) {
      const task = taskById.get(result.id)
      if (result.key === 'solution') {
        const evaluation = result.evaluation
        const ok =
          !result.runnerError &&
          evaluation &&
          !evaluation.compileError &&
          Array.isArray(evaluation.results) &&
          evaluation.results.length === task.tests.length &&
          evaluation.results.every((item) => item.passed)
        if (ok) {
          passedTasks += 1
        } else {
          const detail = result.runnerError
            ? result.runnerError
            : evaluation?.compileError
              ? evaluation.compileError
              : (evaluation?.results ?? [])
                  .filter((item) => !item.passed)
                  .map((item) => `${item.name} → 期望 ${item.expected ?? '无'} / 实际 ${item.actual ?? item.error ?? '无'}`)
                  .join('；')
          failures.push(`[${result.id}] 题解未全部通过：${detail || '未知原因'}`)
        }
      } else {
        const evaluation = result.evaluation
        const starterPassed =
          !result.runnerError &&
          evaluation &&
          !evaluation.compileError &&
          evaluation.results.length > 0 &&
          evaluation.results.every((item) => item.passed)
        if (starterPassed) failures.push(`[${result.id}] 初始代码 starter 已经能通过全部测试`)
      }
    }
    if (failures.length) {
      console.error('Python 实跑校验失败：')
      for (const failure of failures) console.error('  - ' + failure)
      exitCode = 1
    } else {
      console.log(
        `练习场校验通过：${pyLabPacks.length} 个题包、${pyLabTasks.length} 道题，${passedTasks} 份题解在 Python 下全部测试通过，所有 starter 均未直接通过。`,
      )
    }
  }
} catch (error) {
  console.error(error)
  exitCode = 1
} finally {
  cleanup()
}
process.exit(exitCode)
