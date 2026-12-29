import type { QuizQuestion } from '@/types/content'

export const webQuizQuestions: QuizQuestion[] = [
  {
    id: 'py-web-01',
    moduleId: 'web',
    type: 'single',
    difficulty: '入门',
    prompt: '只写类型注解的函数，运行时收到不符合注解的参数会怎样？',
    code: `def double(value: int) -> int:
    return value * 2

print(double('3'))`,
    options: [
      { id: 'a', text: '自动抛出 TypeError，因为 3 不是 int' },
      { id: 'b', text: '打印 "33"：注解默认只保存在 __annotations__ 里，解释器不会自动校验或转换' },
      { id: 'c', text: '自动把 "3" 转成整数 3，输出 6' },
      { id: 'd', text: '在 def 执行时抛出 SyntaxError' },
    ],
    correct: ['b'],
    explanation:
      'Python 的类型注解首先是给类型检查器（mypy / pyright）、IDE 和框架读取的元数据，保存在函数的 __annotations__ 中，运行时不会自动强制。字符串 "3" 乘以 2 得到 "33"。真正的运行时校验要放在边界，例如用 Pydantic、显式检查或类型检查器在开发阶段拦截。',
  },
  {
    id: 'py-web-02',
    moduleId: 'web',
    type: 'single',
    difficulty: '进阶',
    prompt: 'FastAPI 路由把请求体声明为 age: int，客户端发送 {"age": "20"} 与 {"age": "abc"}（Pydantic v2 默认配置），分别会发生什么？',
    options: [
      { id: 'a', text: '两者都原样通过，字符串不会转成数字' },
      { id: 'b', text: '两者都直接返回 500 Internal Server Error' },
      { id: 'c', text: '"20" 会被宽松模式转换成 20 并通过；"abc" 无法转换，返回 422 校验错误' },
      { id: 'd', text: '"20" 和 "abc" 都返回 422，Pydantic 绝不接受字符串形式的数字' },
    ],
    correct: ['c'],
    explanation:
      'Pydantic v2 默认使用 lax（宽松）模式：数字字符串 "20" 可以解析为整数 20，这方便处理来自 HTML 表单和查询串的输入；但 "abc" 无法解析，会在进入路由函数之前被拦下，由 FastAPI 返回 422 和字段级错误详情。如果想拒绝 "20"，可以使用严格模式（strict）或更严格的字段类型。',
  },
  {
    id: 'py-web-03',
    moduleId: 'web',
    type: 'single',
    difficulty: '进阶',
    prompt: '在 Pydantic v2 模型中写 model_config = ConfigDict(extra="forbid") 的效果是什么？',
    code: `from pydantic import BaseModel, ConfigDict

class Signup(BaseModel):
    model_config = ConfigDict(extra='forbid')
    email: str`,
    options: [
      { id: 'a', text: '请求体里多出的字段会被静默丢弃，请求照常成功' },
      { id: 'b', text: '出现模型未声明的多余字段时校验失败（FastAPI 中返回 422），而不是默认的静默忽略' },
      { id: 'c', text: '自动把多余字段保存到 model_extra 并允许访问' },
      { id: 'd', text: '让模型禁止被实例化' },
    ],
    correct: ['b'],
    explanation:
      'Pydantic 默认 extra="ignore"：多余字段被忽略，适合向后兼容的读接口。extra="forbid" 在写入接口里能尽早暴露拼写错误或客户端误解契约（如把 name 写成 full_name），返回明确的 422。extra="allow" 则把多余字段保留在 model_extra 中。',
  },
  {
    id: 'py-web-04',
    moduleId: 'web',
    type: 'single',
    difficulty: '入门',
    prompt: 'FastAPI 路由收到的 JSON 缺少必填字段、类型也转换失败时，默认返回的 HTTP 状态码是？',
    options: [
      { id: 'a', text: '200 OK，并把错误放在响应体里' },
      { id: 'b', text: '400 Bad Request' },
      { id: 'c', text: '422 Unprocessable Entity / Unprocessable Content，并附字段级错误详情' },
      { id: 'd', text: '500 Internal Server Error' },
    ],
    correct: ['c'],
    explanation:
      '字段缺失、类型不符等校验错误由 RequestValidationError 处理，默认返回 422，并在 detail 中给出字段级的 loc / msg / type 详情；请求体不是合法 JSON 时同样返回 422（type 为 json_invalid）。400 常用于其他客户端错误，500 表示服务端未处理异常。',
  },
  {
    id: 'py-web-05',
    moduleId: 'web',
    type: 'single',
    difficulty: '实战',
    prompt: '创建订单接口要求客户端带 Idempotency-Key。服务端发现同一个键已经处理过，但这次请求体与上次不同，应该怎么响应？',
    options: [
      { id: 'a', text: '直接返回上次创建的资源，忽略请求体差异' },
      { id: 'b', text: '按新请求体再创建一份订单，并复用同一个编号' },
      { id: 'c', text: '返回 409 Conflict（或 422），说明该幂等键已被不同请求内容使用，不创建新资源' },
      { id: 'd', text: '返回 500，等待客户端换一个键' },
    ],
    correct: ['c'],
    explanation:
      '幂等键代表“同一次操作的重试”。同一个键 + 相同请求体应重放首次结果；同一个键 + 不同请求体说明客户端复用了键或出了 bug，必须返回 409 Conflict，绝不能悄悄创建第二份资源或重放旧结果。服务端比较的是规范化后的请求哈希，而不是原始字节。',
  },
  {
    id: 'py-web-06',
    moduleId: 'web',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面代码中，同一个请求内 get_db 会被执行几次（默认 use_cache=True）？',
    code: `def get_db():
    print('open db')
    return object()

def get_items(db=Depends(get_db)):
    return db

@app.get('/items')
def list_items(db=Depends(get_db), items=Depends(get_items)):
    ...`,
    options: [
      { id: 'a', text: '2 次：每个 Depends 引用都会重新调用一次' },
      { id: 'b', text: '1 次：同一请求中同一个依赖默认会缓存并复用结果' },
      { id: 'c', text: '0 次，依赖只会在应用启动时执行' },
      { id: 'd', text: '3 次：路由参数和嵌套依赖各算一次' },
    ],
    correct: ['b'],
    explanation:
      'FastAPI 默认对同一请求内的依赖按“可调用对象 + 安全参数”缓存（use_cache=True），所以 get_items 内部用到的 get_db 和路由参数里的 get_db 会拿到同一个对象，不会重复打开连接。这也提醒你：如果依赖真的需要每次重新执行，必须显式写 use_cache=False；而请求级资源清理应放在 yield 依赖的 finally 里。',
  },
  {
    id: 'py-web-07',
    moduleId: 'web',
    type: 'multiple',
    difficulty: '进阶',
    prompt: '关于 FastAPI 的 BackgroundTasks 与流式响应，以下哪些说法是正确的？（多选）',
    options: [
      { id: 'a', text: 'BackgroundTasks 里的任务在响应发送之后执行，适合发通知、写审计这类轻量收尾' },
      { id: 'b', text: 'BackgroundTasks 会在返回响应之前同步执行完所有任务' },
      { id: 'c', text: '进程崩溃或重启时，内存中的后台任务可能丢失，关键任务应交给持久化队列' },
      { id: 'd', text: 'StreamingResponse 适合分块输出大结果，但连接断开后需要 finally 清理资源' },
      { id: 'e', text: 'BackgroundTasks 会自动把任务持久化到数据库，保证一定执行' },
    ],
    correct: ['a', 'c', 'd'],
    explanation:
      'BackgroundTasks 在响应发出后由同一个进程执行，不阻塞响应，但也不抗重启、不保证送达，长耗时任务会占用处理请求的 worker。需要可靠执行的任务应写入数据库 outbox 或交给 Celery / RQ / Arq 等队列。流式响应在客户端断开时需要处理取消并释放文件句柄或数据库游标。',
  },
  {
    id: 'py-web-08',
    moduleId: 'web',
    type: 'single',
    difficulty: '实战',
    prompt: '接口需要根据 page 与 limit 返回分页数据，limit 来自查询串。下面哪种处理最稳妥？',
    options: [
      { id: 'a', text: '直接 int(limit) 后拼进 SQL，并信任客户端不会传异常值' },
      { id: 'b', text: '在依赖或边界统一解析并校验：拒绝非数字与小于 1 的值，把上限截断为 100，再用参数化查询执行' },
      { id: 'c', text: '用 eval(limit) 解析，既支持数字也支持表达式' },
      { id: 'd', text: '不校验，交给数据库报错后统一返回 500' },
    ],
    correct: ['b'],
    explanation:
      '分页参数是不可信输入：非数字和小于 1 的值应尽早变成 4xx 校验错误，过大的 limit 应截断到服务端上限，避免一次拉取整张表；拼进 SQL 时使用占位符参数。把这段逻辑收进可复用的依赖，所有列表接口就有一致的边界行为，也能单独写单元测试。',
  },
]
