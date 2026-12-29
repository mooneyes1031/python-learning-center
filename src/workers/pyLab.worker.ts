interface PyodideInterface {
  runPythonAsync(code: string): Promise<unknown>
  globals: {
    set(name: string, value: string): void
  }
}

interface PyodideModule {
  loadPyodide(options: { indexURL: string }): Promise<PyodideInterface>
}

interface LabWorkerScope {
  onmessage: ((event: MessageEvent<PyLabWorkerRequest>) => void) | null
  postMessage(message: PyLabWorkerReply): void
  location: Location
}

import {
  PY_LAB_HARNESS,
  type PyLabEvaluation,
  type PyLabWorkerReply,
  type PyLabWorkerRequest,
} from '@/lib/pyLabHarness'

const scope = self as unknown as LabWorkerScope
let pyodidePromise: Promise<PyodideInterface> | null = null

function loadRuntime(): Promise<PyodideInterface> {
  if (!pyodidePromise) {
    const indexURL = new URL('/pyodide/', scope.location.origin).href
    pyodidePromise = (async () => {
      // Pyodide 314 的 ESM 运行时拒绝 classic worker，因此这里由 module worker 动态加载。
      const pyodideUrl = new URL('/pyodide/pyodide.mjs', scope.location.origin).href
      const module = (await import(/* @vite-ignore */ pyodideUrl)) as PyodideModule
      return module.loadPyodide({ indexURL })
    })().catch((error: unknown) => {
      pyodidePromise = null
      throw error
    })
  }
  return pyodidePromise
}

function describeError(error: unknown): string {
  if (error instanceof Error) return error.message || error.name
  return String(error)
}

async function evaluate(request: PyLabWorkerRequest): Promise<PyLabEvaluation> {
  const pyodide = await loadRuntime()
  scope.postMessage({ id: request.id, type: 'started' })
  pyodide.globals.set(
    '_lab_request',
    JSON.stringify({ code: request.code, entry: request.entry, tests: request.tests }),
  )
  const raw = await pyodide.runPythonAsync(PY_LAB_HARNESS)
  if (typeof raw !== 'string') {
    return { compileError: 'Python 执行器返回了无法识别的结果。', results: [] }
  }
  try {
    const parsed = JSON.parse(raw) as PyLabEvaluation
    return {
      compileError: parsed.compileError,
      results: Array.isArray(parsed.results) ? parsed.results : [],
    }
  } catch {
    return { compileError: 'Python 执行结果无法解析，请刷新页面后重试。', results: [] }
  }
}

scope.onmessage = (event) => {
  const request = event.data
  void evaluate(request)
    .then((result) => {
      scope.postMessage({ id: request.id, type: 'result', result })
    })
    .catch((error: unknown) => {
      scope.postMessage({
        id: request.id,
        type: 'fatal',
        message: `浏览器内 Python 运行时加载或执行失败：${describeError(error)}`,
      })
    })
}
