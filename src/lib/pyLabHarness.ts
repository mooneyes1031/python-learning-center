export interface PyLabTestResult {
  name: string
  passed: boolean
  expected?: string
  actual?: string
  error?: string
}

export interface PyLabEvaluation {
  compileError?: string
  results: PyLabTestResult[]
}

export interface PyLabRunResult extends PyLabEvaluation {
  timedOut?: boolean
}

export interface PyLabWorkerRequest {
  id: number
  code: string
  entry: string
  tests: Array<{ name: string; code: string }>
}

export type PyLabWorkerReply =
  | { id: number; type: 'started' }
  | { id: number; type: 'result'; result: PyLabEvaluation }
  | { id: number; type: 'fatal'; message: string }

/** 把 Python 断言结果转成练习场可读文本。 */
export function formatLabValue(value: unknown): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'string') return value
  try {
    return String(value)
  } catch {
    return Object.prototype.toString.call(value)
  }
}

/**
 * 在 Pyodide 中运行的 Python 测试协议。
 * 主线程通过 globals 传入 JSON 字符串 _lab_request，执行后返回 JSON 字符串。
 * 每个测试在独立的命名空间里执行，可调用 assert_eq / assert_close / assert_in / assert_true / assert_raises。
 */
export const PY_LAB_HARNESS = String.raw`
import contextlib
import io
import json
import math
import traceback

_payload = json.loads(_lab_request)


class _LabAssertion(Exception):
    def __init__(self, expected, actual):
        super().__init__(expected)
        self.expected = expected
        self.actual = actual


def _fmt(value):
    try:
        text = repr(value)
    except BaseException:
        text = object.__repr__(value)
    if len(text) > 320:
        text = text[:317] + '...'
    return text


def _fail(expected, actual):
    raise _LabAssertion(_fmt(expected), _fmt(actual))


def assert_eq(actual, expected):
    try:
        matched = actual == expected
    except BaseException:
        matched = False
    if not matched:
        _fail(expected, actual)


def assert_close(actual, expected, tol=1e-9):
    try:
        matched = math.isclose(actual, expected, rel_tol=tol, abs_tol=tol)
    except BaseException:
        matched = False
    if not matched:
        _fail(expected, actual)


def assert_true(condition, message='条件不成立'):
    if not condition:
        _fail(message, '条件为假：' + _fmt(condition))


def assert_in(member, container):
    try:
        matched = member in container
    except BaseException:
        matched = False
    if not matched:
        _fail('包含 ' + _fmt(member), '实际内容：' + _fmt(container))


def assert_raises(exc_type, fn, *args, **kwargs):
    try:
        fn(*args, **kwargs)
    except exc_type:
        return True
    except BaseException as exc:
        _fail('抛出 ' + exc_type.__name__, '抛出了 ' + type(exc).__name__ + ': ' + str(exc))
    _fail('抛出 ' + exc_type.__name__, '没有抛出任何异常')


def _location(exc):
    tb = traceback.extract_tb(exc.__traceback__)
    for frame in reversed(tb):
        if frame.filename == '<你的代码>':
            return '代码第 ' + str(frame.lineno) + ' 行'
        if frame.filename.startswith('<测试'):
            return '测试第 ' + str(frame.lineno) + ' 行'
    return ''


def _format_error(exc):
    if isinstance(exc, SyntaxError):
        return '语法错误：第 ' + str(exc.lineno) + ' 行 ' + str(exc.msg)
    name = type(exc).__name__
    message = str(exc)
    line = name + ': ' + message if message else name
    location = _location(exc)
    return line + '（' + location + '）' if location else line


def _no_input(*args, **kwargs):
    raise RuntimeError('练习场不支持 input()，请把输入写成函数参数并直接 return 结果')


def _run():
    code = _payload['code']
    entry_name = _payload['entry']
    tests = _payload['tests']
    user_ns = {'__name__': '__main__', 'input': _no_input}
    try:
        compiled = compile(code, '<你的代码>', 'exec')
    except SyntaxError as exc:
        return {'compileError': _format_error(exc), 'results': []}
    try:
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            exec(compiled, user_ns)
    except BaseException as exc:
        return {'compileError': _format_error(exc), 'results': []}

    if entry_name not in user_ns:
        return {'compileError': '没有找到 ' + entry_name + '，请检查函数或类名是否写对。', 'results': []}

    helpers = {
        'assert_eq': assert_eq,
        'assert_close': assert_close,
        'assert_true': assert_true,
        'assert_in': assert_in,
        'assert_raises': assert_raises,
        'entry': user_ns[entry_name],
    }
    results = []
    for test in tests:
        test_name = test['name']
        namespace = dict(user_ns)
        namespace.update(helpers)
        try:
            compiled_test = compile(test['code'], '<测试: ' + test_name + '>', 'exec')
            with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                exec(compiled_test, namespace)
        except _LabAssertion as exc:
            results.append({'name': test_name, 'passed': False, 'expected': exc.expected, 'actual': exc.actual})
        except BaseException as exc:
            results.append({'name': test_name, 'passed': False, 'error': _format_error(exc)})
        else:
            results.append({'name': test_name, 'passed': True})
    return {'results': results}


_lab_json = json.dumps(_run(), ensure_ascii=False)
_lab_json
`
