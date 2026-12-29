import { describe, expect, it } from 'vitest'
import { highlightCode } from './highlight'

describe('highlightCode', () => {
  it('escapes HTML before adding token markup', () => {
    const result = highlightCode('<script>alert("x")</script>', 'python')
    expect(result).not.toContain('<script>')
    expect(result).toContain('&lt;script&gt;')
  })

  it('highlights Python keywords, builtins, strings, numbers, comments and decorators', () => {
    const code = `@dataclass\nclass Order:\n    total = Decimal("19.90")  # 金额\n    def pay(self, amount=3):\n        return len(amount)`
    const result = highlightCode(code, 'python')
    expect(result).toContain('tok-decorator">@dataclass')
    expect(result).toContain('tok-keyword">class')
    expect(result).toContain('Decimal(<span class="tok-string">')
    expect(result).toContain('tok-string">&quot;19.90&quot;')
    expect(result).toContain('tok-number">3')
    expect(result).toContain('tok-comment"># 金额')
    expect(result).toContain('tok-keyword">def')
    expect(result).toContain('tok-keyword">return')
    expect(result).toContain('tok-builtin">len')
  })

  it('does not treat text inside Python strings or comments as keywords', () => {
    const result = highlightCode('value = "return class"  # def import', 'python')
    expect(result.match(/tok-keyword/g)).toBeNull()
    expect(result).toContain('tok-string')
    expect(result).toContain('tok-comment')
  })

  it('supports triple-quoted and prefixed Python strings', () => {
    const result = highlightCode('text = f"""hello {name}"""', 'python')
    expect(result).toContain('tok-string')
    expect(result).toContain('f&quot;&quot;&quot;hello {name}&quot;&quot;&quot;')
  })

  it('highlights bash comments, options and commands', () => {
    const result = highlightCode('uv run pytest -q  # 运行测试', 'bash')
    expect(result).toContain('tok-keyword">uv')
    expect(result).toContain('tok-keyword">pytest')
    expect(result).toContain('tok-builtin"> -q')
    expect(result).toContain('tok-comment"># 运行测试')

    const powershell = highlightCode('python -m pip install -r requirements.txt  # 安装依赖', 'powershell')
    expect(powershell).toContain('tok-keyword">python')
    expect(powershell).toContain('tok-keyword">pip')
    expect(powershell).toContain('tok-builtin"> -m')
    expect(powershell).toContain('tok-comment"># 安装依赖')
  })

  it('highlights SQL keywords case-insensitively and skips comments', () => {
    const result = highlightCode("select balance from accounts -- 余额\nwhere id = 1 and note = 'ok'", 'sql')
    expect(result).toContain('tok-keyword">select')
    expect(result).toContain('tok-keyword">from')
    expect(result).toContain('tok-keyword">where')
    expect(result).toContain('tok-comment">-- 余额')
    expect(result).toContain('tok-string">&#39;ok&#39;')
    expect(result).toContain('tok-number">1')
  })

  it('highlights JSON literals and TOML tables', () => {
    const json = highlightCode('{"ok": true, "count": 3, "name": null}', 'json')
    expect(json).toContain('tok-keyword">true')
    expect(json).toContain('tok-keyword">null')
    expect(json).toContain('tok-number">3')
    expect(json).toContain('tok-string">&quot;ok&quot;')

    const toml = highlightCode('[project]\nname = "ledger"\nrequires-python = ">=3.12" # 版本', 'toml')
    expect(toml).toContain('tok-keyword">project')
    expect(toml).toContain('tok-keyword">requires')
    expect(toml).toContain('tok-comment"># 版本')
    expect(toml).toContain('tok-string">&quot;ledger&quot;')
  })

  it('keeps unknown languages safe and unstyled', () => {
    const result = highlightCode('plain <value> & "quoted"', 'unknown')
    expect(result).toBe('plain &lt;value&gt; &amp; &quot;quoted&quot;')
  })
})
