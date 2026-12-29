import type { PyLabTask } from '@/types/content'
import type {
  PyLabEvaluation,
  PyLabRunResult,
  PyLabWorkerReply,
  PyLabWorkerRequest,
} from './pyLabHarness'

export type { PyLabRunResult } from './pyLabHarness'

interface RunOptions {
  /** 首次加载 Pyodide 的等待上限（毫秒） */
  initTimeoutMs?: number
  /** 用户代码与测试真正开始执行的超时上限（毫秒） */
  executionTimeoutMs?: number
}

interface ActiveRun {
  id: number
  worker: Worker
  resolve: (result: PyLabRunResult) => void
  timer: ReturnType<typeof setTimeout>
  phase: 'init' | 'running'
  executionTimeoutMs: number
}

const DEFAULT_INIT_TIMEOUT = 45_000
const DEFAULT_EXECUTION_TIMEOUT = 6_000

let sharedWorker: Worker | null = null
let activeRun: ActiveRun | null = null
let nextId = 1
let queue: Promise<void> = Promise.resolve()

function clearTimer(run: ActiveRun) {
  clearTimeout(run.timer)
}

function disposeWorker(worker: Worker) {
  worker.terminate()
  if (sharedWorker === worker) sharedWorker = null
}

function finishActive(result: PyLabRunResult, dispose = false) {
  const run = activeRun
  if (!run) return
  activeRun = null
  clearTimer(run)
  if (dispose) disposeWorker(run.worker)
  run.resolve(result)
}

function armTimer(run: ActiveRun, delay: number, onTimeout: () => void) {
  clearTimer(run)
  run.timer = setTimeout(onTimeout, delay)
}

function handleMessage(worker: Worker, event: MessageEvent<PyLabWorkerReply>) {
  const reply = event.data
  const run = activeRun
  if (!run || run.worker !== worker || run.id !== reply.id) return
  if (reply.type === 'started') {
    run.phase = 'running'
    armTimer(run, run.executionTimeoutMs, () => {
      // 死循环或阻塞调用无法在 Worker 内安全打断，直接终止并重建运行时。
      finishActive({ timedOut: true, results: [] }, true)
    })
    return
  }
  if (reply.type === 'result') {
    finishActive({ ...reply.result, results: reply.result.results ?? [] })
    return
  }
  finishActive({ compileError: reply.message, results: [] }, true)
}

function handleWorkerFailure(worker: Worker, message: string) {
  if (activeRun?.worker === worker) {
    finishActive(
      {
        compileError: message || '浏览器内 Python 运行时出错，请重试。',
        results: [],
      },
      true,
    )
  } else if (sharedWorker === worker) {
    disposeWorker(worker)
  }
}

function ensureWorker(): Worker {
  if (sharedWorker) return sharedWorker
  const worker = new Worker(new URL('../workers/pyLab.worker.ts', import.meta.url), {
    type: 'module',
  })
  sharedWorker = worker
  worker.onmessage = (event: MessageEvent<PyLabWorkerReply>) => handleMessage(worker, event)
  worker.onerror = (event) => {
    handleWorkerFailure(worker, event.message)
  }
  worker.onmessageerror = () => {
    handleWorkerFailure(worker, '浏览器内 Python 运行时消息无法解析，请重试。')
  }
  return worker
}

function execute(
  task: PyLabTask,
  code: string,
  initTimeoutMs: number,
  executionTimeoutMs: number,
): Promise<PyLabRunResult> {
  return new Promise((resolve) => {
    const worker = ensureWorker()
    const id = nextId++
    const run: ActiveRun = {
      id,
      worker,
      resolve,
      phase: 'init',
      executionTimeoutMs,
      timer: setTimeout(() => undefined, 0),
    }
    activeRun = run
    armTimer(run, initTimeoutMs, () => {
      finishActive(
        {
          compileError: '浏览器内 Python 运行时加载超时，请检查网络或刷新页面后重试。',
          results: [],
        },
        true,
      )
    })

    const request: PyLabWorkerRequest = {
      id,
      code,
      entry: task.entry,
      tests: task.tests.map((test) => ({ name: test.name, code: test.code })),
    }
    worker.postMessage(request)
  })
}

/**
 * 在浏览器内用 Pyodide 运行一道 Python 练习。
 * 任务按顺序复用同一个 module worker；超时或运行时崩溃时会终止并重建 worker。
 */
export function runPyLabTask(
  task: PyLabTask,
  code: string,
  options: RunOptions = {},
): Promise<PyLabRunResult> {
  const initTimeoutMs = options.initTimeoutMs ?? DEFAULT_INIT_TIMEOUT
  const executionTimeoutMs = options.executionTimeoutMs ?? DEFAULT_EXECUTION_TIMEOUT
  const job = () => execute(task, code, initTimeoutMs, executionTimeoutMs)
  const result = queue.then(job, job)
  queue = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

/** 重置共享运行时（主要供测试或调试使用）。 */
export function resetPyRuntime() {
  if (sharedWorker) {
    disposeWorker(sharedWorker)
  }
  activeRun = null
}

export type { PyLabEvaluation }
