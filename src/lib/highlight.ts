const PYTHON_KEYWORDS = new Set([
  'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del',
  'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in',
  'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while',
  'with', 'yield', 'match', 'case',
])

const PYTHON_BUILTINS = new Set([
  'abs', 'all', 'any', 'bool', 'bytes', 'callable', 'classmethod', 'dataclass', 'dict',
  'dir', 'divmod', 'enumerate', 'filter', 'float', 'frozenset', 'getattr', 'hasattr',
  'hash', 'id', 'int', 'isinstance', 'issubclass', 'iter', 'len', 'list', 'map', 'max',
  'min', 'next', 'object', 'open', 'print', 'property', 'range', 'repr', 'reversed',
  'round', 'set', 'setattr', 'slice', 'sorted', 'staticmethod', 'str', 'sum', 'super',
  'tuple', 'type', 'vars', 'zip', 'Exception', 'ValueError', 'TypeError', 'KeyError',
  'IndexError', 'RuntimeError', 'StopIteration', 'ZeroDivisionError', 'Path',
  'Field', 'Optional', 'Literal', 'Protocol', 'Iterable', 'Iterator', 'Generator',
  'Sequence', 'Mapping', 'Self', 'Annotated', 'TypedDict', 'NamedTuple',
])

const BASH_KEYWORDS = new Set([
  'if', 'then', 'else', 'elif', 'fi', 'for', 'in', 'while', 'do', 'done', 'case', 'esac',
  'function', 'export', 'local', 'return', 'echo', 'cd', 'source', 'set', 'uv', 'pip',
  'python', 'python3', 'pytest', 'ruff', 'mypy', 'docker', 'git', 'curl', 'mkdir', 'rm',
  'cp', 'mv', 'cat', 'run', 'build', 'sync', 'add',
])

const SQL_KEYWORDS = new Set([
  'select', 'from', 'where', 'and', 'or', 'not', 'insert', 'into', 'values', 'update',
  'set', 'delete', 'create', 'table', 'primary', 'key', 'foreign', 'references', 'index',
  'on', 'join', 'left', 'inner', 'group', 'by', 'order', 'having', 'limit', 'offset',
  'as', 'distinct', 'count', 'sum', 'avg', 'min', 'max', 'begin', 'commit', 'rollback',
  'transaction', 'unique', 'default', 'null', 'is', 'in', 'exists', 'returning',
])

interface Rule {
  kind: 'comment' | 'string' | 'number' | 'keyword' | 'builtin' | 'decorator' | 'option'
  source: string
}

const IDENT = '[A-Za-z_][A-Za-z0-9_]*'

const PY_STRING =
  '(?:[rRbBuUfF]{0,2})(?:"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\')'

const SHELL_RULES: Rule[] = [
  { kind: 'comment', source: '#[^\\n]*' },
  { kind: 'string', source: '"(?:\\\\.|[^"\\\\])*"|\'[^\']*\'' },
  { kind: 'option', source: '\\s--?[A-Za-z][\\w-]*' },
  { kind: 'number', source: '\\b\\d+(?:\\.\\d+)?\\b' },
  { kind: 'keyword', source: `\\b${IDENT}\\b` },
]

const RULES: Record<string, { rules: Rule[]; keywords?: Set<string>; builtins?: Set<string>; insensitive?: boolean }> = {
  python: {
    rules: [
      { kind: 'comment', source: '#[^\\n]*' },
      { kind: 'string', source: PY_STRING },
      { kind: 'decorator', source: '@[A-Za-z_][\\w.]*' },
      { kind: 'number', source: '\\b\\d[\\d_]*(?:\\.\\d+)?(?:e[+-]?\\d+)?\\b' },
      { kind: 'keyword', source: `\\b${IDENT}\\b` },
    ],
    keywords: PYTHON_KEYWORDS,
    builtins: PYTHON_BUILTINS,
  },
  bash: {
    rules: SHELL_RULES,
    keywords: BASH_KEYWORDS,
  },
  powershell: {
    rules: SHELL_RULES,
    keywords: BASH_KEYWORDS,
  },
  sql: {
    rules: [
      { kind: 'comment', source: '--[^\\n]*' },
      { kind: 'string', source: '\'(?:\\\'\\\'|[^\'])*\'' },
      { kind: 'number', source: '\\b\\d+(?:\\.\\d+)?\\b' },
      { kind: 'keyword', source: `\\b${IDENT}\\b` },
    ],
    keywords: SQL_KEYWORDS,
    insensitive: true,
  },
  json: {
    rules: [
      { kind: 'string', source: '"(?:\\\\.|[^"\\\\])*"' },
      { kind: 'number', source: '-?\\b\\d+(?:\\.\\d+)?\\b' },
      { kind: 'keyword', source: `\\b${IDENT}\\b` },
    ],
    keywords: new Set(['true', 'false', 'null']),
  },
  toml: {
    rules: [
      { kind: 'comment', source: '#[^\\n]*' },
      { kind: 'string', source: '"""[\\s\\S]*?"""|"(?:\\\\.|[^"\\\\\\n])*"|\'[^\'\\n]*\'' },
      { kind: 'number', source: '\\b\\d+(?:\\.\\d+)?\\b' },
      { kind: 'keyword', source: `\\b${IDENT}\\b` },
    ],
    keywords: new Set(['true', 'false', 'dependencies', 'project', 'build-system', 'tool', 'requires']),
  },
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function highlightCode(code: string, lang: string): string {
  const language = lang.toLowerCase()
  const config = RULES[language]
  if (!config) return escapeHtml(code)

  const keywordSet = config.insensitive
    ? new Set([...(config.keywords ?? [])].map((word) => word.toLowerCase()))
    : (config.keywords ?? new Set<string>())
  const builtinSet = config.builtins ?? new Set<string>()

  const matcher = new RegExp(
    config.rules.map((rule) => `(?<${rule.kind}>${rule.source})`).join('|'),
    config.insensitive ? 'gi' : 'g',
  )

  let output = ''
  let cursor = 0
  let match: RegExpExecArray | null

  while ((match = matcher.exec(code)) !== null) {
    if (match[0].length === 0) {
      matcher.lastIndex += 1
      continue
    }
    output += escapeHtml(code.slice(cursor, match.index))
    const groups = match.groups ?? {}
    const token = match[0]
    let className = ''

    if (groups.comment) className = 'tok-comment'
    else if (groups.string) className = 'tok-string'
    else if (groups.number) className = 'tok-number'
    else if (groups.decorator) className = 'tok-decorator'
    else if (groups.option) className = 'tok-builtin'
    else if (groups.keyword) {
      const probe = config.insensitive ? token.toLowerCase() : token
      if (keywordSet.has(probe)) className = 'tok-keyword'
      else if (builtinSet.has(token)) className = 'tok-builtin'
    }

    output += className ? `<span class="${className}">${escapeHtml(token)}</span>` : escapeHtml(token)
    cursor = match.index + token.length
  }

  output += escapeHtml(code.slice(cursor))
  return output
}
