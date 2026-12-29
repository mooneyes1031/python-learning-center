import type { Lesson } from '@/types/content'

export const asyncLessons: Lesson[] = [
  {
    slug: 'python-threads-processes',
    moduleId: 'async',
    order: 1,
    title: '线程、进程与 GIL：先分清瓶颈在哪',
    summary:
      'I/O 等待适合线程，CPU 密集计算需要进程。理解 GIL 的真实影响，用 ThreadPoolExecutor、ProcessPoolExecutor 和队列把并发控制在可观测的边界内。',
    minutes: 13,
    level: '进阶',
    tags: ['GIL', '线程池', '进程池', '并发'],
    objectives: [
      '区分 I/O 密集与 CPU 密集任务，选择合适的并发模型',
      '用线程池和进程池限制并发、收集异常并正确关闭',
      '识别共享状态、竞态和进程启动方式带来的真实故障',
    ],
    context: {
      scene: '一个图片处理服务把压缩任务放进线程池，CPU 打满但吞吐几乎没提升；另一个批量请求脚本开了 500 个线程，把下游打挂，自己也因为内存耗尽被系统杀掉。',
      why: '并发不是“多开几个线程”这么简单；选错模型不会更快，只会让故障更难排查。',
      where: '批量 HTTP 请求、文件转换、图片处理、数据导入、报表计算、后台任务。',
      role: '并发模型决定任务如何共享 CPU、内存和 I/O 资源；选型错误会让延迟、成本和稳定性一起恶化。',
    },
    plain: {
      oneLiner: '线程像几个人共用一间厨房，进程像几间独立厨房；等外卖时多几个人有用，切菜时多几把刀才真的更快。',
      analogy: 'GIL 像厨房里只有一把主菜刀：一个人切菜时，其他人只能等；但等水烧开时，别人可以先去洗菜。',
      misconception: '以为 Python 多线程完全没用。GIL 主要限制同一时刻执行 Python 字节码，I/O 等待期间线程会释放 GIL，所以网络和文件任务仍能并发；CPU 密集任务才需要多进程或原生扩展。',
    },
    blocks: [
      {
        type: 'p',
        text: 'CPython 的 GIL 让同一进程内同一时刻只有一个线程执行 Python 字节码。线程适合等待网络、磁盘、数据库的任务；CPU 密集的纯 Python 计算应使用 `ProcessPoolExecutor`，或者把热点下沉到 NumPy、数据库和原生扩展。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '线程池：限制并发并收集异常',
          code: `from concurrent.futures import ThreadPoolExecutor, as_completed
import time

def fetch(url: str) -> str:
    # 用 sleep 模拟网络等待；真实代码用 httpx/requests
    time.sleep(0.05)
    if 'fail' in url:
        raise ConnectionError(f'无法连接 {url}')
    return f'ok:{url}'

urls = [f'https://example.com/{i}' for i in range(6)] + ['https://example.com/fail']

results: list[str] = []
errors: list[str] = []
with ThreadPoolExecutor(max_workers=4) as pool:
    futures = {pool.submit(fetch, url): url for url in urls}
    for future in as_completed(futures):
        url = futures[future]
        try:
            results.append(future.result())
        except Exception as exc:
            errors.append(f'{url}: {exc}')

print(len(results), len(errors))  # 6 1
# with 退出时会等待线程结束，相当于 shutdown(wait=True)`,
        },
      },
      {
        type: 'plain',
        focus: '为什么线程池不能开无限大？',
        text: '每个线程都要栈和调度开销，更重要的是下游连接、文件句柄和内存都有限。并发超过承载能力，延迟会上升、错误会增多，最终可能把服务和下游一起拖垮。',
        terms: [
          { term: 'GIL', meaning: 'CPython 全局解释器锁，限制同一进程内多个线程同时执行 Python 字节码。' },
          { term: 'I/O 密集', meaning: '大部分时间在等待网络、磁盘或数据库，CPU 并不忙。' },
          { term: 'CPU 密集', meaning: '大部分时间在做计算，CPU 使用率高。' },
          { term: '背压', meaning: '当消费速度跟不上时，让生产者等待或拒绝，避免队列无限增长。' },
        ],
        example: '下载 1000 个小文件可用 8~16 个线程；视频转码用进程池，且并发数不超过 CPU 核数。',
      },
      {
        type: 'h2',
        text: '进程池：绕开 GIL，但别共享内存',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'CPU 任务使用进程池',
          code: `from concurrent.futures import ProcessPoolExecutor

def count_primes(limit: int) -> int:
    count = 0
    for number in range(2, limit):
        for divisor in range(2, int(number ** 0.5) + 1):
            if number % divisor == 0:
                break
        else:
            count += 1
    return count

if __name__ == '__main__':   # Windows 上创建进程池必须有这层保护
    with ProcessPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(count_primes, [20_000, 20_000]))
    print(results)  # 两个子进程各算一份，内存不共享

# 进程间传参和返回值会被序列化；大对象传输有成本。
# 不要在多个进程里各自写同一个文件；交给主进程汇总或使用队列。`,
        },
      },
      {
        type: 'table',
        head: ['场景', '推荐模型', '原因'],
        rows: [
          ['大量 HTTP / 数据库等待', '线程池或 asyncio', '等待期间可以切换任务，GIL 不是瓶颈'],
          ['纯 Python 数值计算', '进程池', '绕开 GIL，利用多核'],
          ['需要共享内存状态', '线程 + 锁，或单进程', '进程内存隔离，共享要序列化或显式共享内存'],
          ['高并发网络服务', 'asyncio', '单线程事件循环，大量连接时开销更低'],
          ['简单脚本批处理', '先串行 + 测量', '并发会引入复杂度，确认瓶颈再优化'],
        ],
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '共享可变状态需要锁，但锁不是万能药',
        text: '多个线程同时 `count += 1` 可能丢失更新，因为读取、加一、写回不是原子操作。用 `threading.Lock` 保护临界区，或改用队列/单线程汇总；锁范围过大会让并发退化成串行。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '锁与队列',
          code: `import threading
from queue import Queue

counter = 0
lock = threading.Lock()

def worker() -> None:
    global counter
    for _ in range(10_000):
        with lock:
            counter += 1

threads = [threading.Thread(target=worker) for _ in range(4)]
for thread in threads:
    thread.start()
for thread in threads:
    thread.join()
print(counter)  # 40000

# 更推荐：把结果放进队列，由单一消费者汇总
queue: Queue[int] = Queue()
def producer(value: int) -> None:
    queue.put(value)

threads = [threading.Thread(target=producer, args=(i,)) for i in range(4)]
for thread in threads:
    thread.start()
for thread in threads:
    thread.join()
print(queue.qsize())  # 4`,
        },
      },
      {
        type: 'list',
        items: [
          '为线程池设置有界队列和超时；不要让请求无限堆积。',
          '捕获 `future.result()` 的异常，否则任务失败可能被静默忽略。',
          '服务关闭时调用 `shutdown(wait=True, cancel_futures=True)` 或等待进行中的任务。',
          '不要在持锁时做网络请求或长时间计算；缩小临界区。',
          '进程池的函数必须可序列化，不能是 lambda 或绑定复杂对象。',
        ],
      },
    ],
    exercise: {
      question: '为什么一个纯 Python 的图片像素处理循环放进 ThreadPoolExecutor 后没有明显加速？应该换什么？',
      hint: 'GIL 在 CPU 密集任务中会怎样？',
      answer: '纯 Python 计算大部分时间持有 GIL，多个线程不能同时执行字节码，所以不会利用多核。应改用 ProcessPoolExecutor 把任务分到多个进程，或者使用 NumPy/Pillow 等底层释放 GIL 的库。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '批量同步脚本从 4 个线程调到 200 个，开始时吞吐提升，随后下游数据库连接数打满，接口大面积超时。脚本自己也开始 OOM，因为所有响应都堆在内存里等待汇总。',
      troubleshooting: [
        {
          symptom: '增加线程后 CPU 不高但吞吐不涨，延迟反而变大',
          likelyCause: '并发超过下游承载能力，或任务本身是 CPU 密集但用了线程。',
          action: '测量任务类型和下游容量；I/O 任务使用有界线程池或 asyncio 信号量；CPU 任务换进程池；减少并发并观察尾延迟。',
        },
        {
          symptom: '计数器偶尔少加，或状态出现不可能的组合',
          likelyCause: '多个线程无锁修改共享可变状态，读取-修改-写入发生竞态。',
          action: '用锁保护临界区，或把状态交给单线程汇总；用队列传递消息；对关键不变量写并发测试。',
        },
        {
          symptom: 'Windows 上进程池脚本递归启动或直接报错',
          likelyCause: 'Windows 使用 spawn 启动子进程，模块顶层代码会被重新导入，缺少 `if __name__ == "__main__"` 保护。',
          action: '把进程池启动放进 `main()`，用 `if __name__ == "__main__": main()` 保护；确保传给子进程的函数在模块顶层可导入。',
        },
      ],
      checklist: [
        { text: '并发数有明确上限', note: '线程池、进程池、信号量都要有界，并与下游容量匹配。' },
        { text: '任务异常被收集和记录', note: '检查 future.result()，不要只提交不等待。' },
        { text: '关闭流程会等待或取消任务', note: '服务退出时避免截断正在写的数据。' },
        { text: '共享状态有锁或单一所有者', note: '优先用队列/消息传递，减少锁的复杂度。' },
      ],
      exercises: [
        {
          question: '一个任务是“调用 10 个 HTTP API 后合并结果”，用线程池和 asyncio 都可以。各自的取舍是什么？',
          hint: '生态、调试、并发规模。',
          answer: '线程池代码直观，适合已有同步 SDK；每个连接占一个线程，规模大时开销明显。asyncio 在高并发连接下更省资源，但需要异步客户端，且阻塞调用会卡住事件循环。选型看现有依赖和并发规模。',
        },
        {
          question: '为什么在持锁时调用外部 API 很危险？',
          hint: '其他线程要等多久？',
          answer: '外部 API 可能很慢或超时，其他线程会一直等锁，吞吐下降甚至死锁。应只在锁内更新内存状态，网络调用放到锁外。',
        },
      ],
      references: [
        { label: 'concurrent.futures 官方文档', url: 'https://docs.python.org/3/library/concurrent.futures.html' },
        { label: 'threading：线程与锁', url: 'https://docs.python.org/3/library/threading.html' },
      ],
    },
  },
  {
    slug: 'python-asyncio-basics',
    moduleId: 'async',
    order: 2,
    title: 'asyncio：用事件循环组织等待',
    summary:
      'async/await 不是“自动多线程”，而是在单线程事件循环里协作式切换。掌握 create_task、gather、TaskGroup、取消和超时，避免一个阻塞调用拖垮全部协程。',
    minutes: 13,
    level: '进阶',
    tags: ['asyncio', '协程', '取消', '超时'],
    objectives: [
      '解释协程、任务和事件循环之间的关系',
      '用 TaskGroup / gather 并发执行并正确处理异常与取消',
      '识别阻塞调用、忘记 await 和未处理任务等常见故障',
    ],
    context: {
      scene: '一个异步采集器在协程里调用了同步 HTTP 客户端，单次请求就卡住整个事件循环；另一个服务用 gather 并发十个请求，其中一个失败后其他请求仍在后台跑，关闭时不断报“Task was destroyed but it is pending”。',
      why: '异步代码的并发是显式协作；写错不会报错，而是表现为延迟升高、资源泄漏和关闭困难。',
      where: '高并发 API 客户端、Web 服务、WebSocket、数据库访问、爬虫、实时数据处理。',
      role: '事件循环负责调度可运行的协程；开发者负责确保每个等待点真的让出控制权，并管理任务生命周期。',
    },
    plain: {
      oneLiner: 'async 函数像一张“待办卡”，调用它只是把卡放进队列，事件循环负责在合适的时候执行。',
      analogy: '一个服务员同时照看十桌客人：点完菜就去下一桌，等厨房出菜时不会站在原地看着。',
      misconception: '以为加了 async 就会自动并发。顺序 await 仍然是串行；而且一个同步阻塞调用会让整个事件循环停住，所有协程都跟着卡。',
    },
    blocks: [
      {
        type: 'p',
        text: '调用 `async def` 函数得到的是协程对象，不会立即执行；需要 `await` 或把它包装成 Task 交给事件循环。`asyncio.run()` 负责创建循环、运行主协程并在结束时清理。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '顺序等待 vs 并发执行',
          code: `import asyncio
import time

async def fetch(name: str, delay: float) -> str:
    await asyncio.sleep(delay)
    return f'{name}:{delay}'

async def sequential() -> list[str]:
    start = time.perf_counter()
    results = [await fetch('a', 0.2), await fetch('b', 0.2)]
    print('顺序', round(time.perf_counter() - start, 2))  # 约 0.4
    return results

async def concurrent() -> list[str]:
    start = time.perf_counter()
    results = await asyncio.gather(
        fetch('a', 0.2),
        fetch('b', 0.2),
    )
    print('并发', round(time.perf_counter() - start, 2))  # 约 0.2
    return results

async def main() -> None:
    await sequential()
    await concurrent()

asyncio.run(main())`,
        },
      },
      {
        type: 'plain',
        focus: 'gather 和 TaskGroup 有什么区别？',
        text: 'gather 更像“把多个 awaitable 聚合成一个结果列表”，默认一个失败不会自动取消其他任务；TaskGroup 是结构化并发，块内任何一个任务失败，组内其他任务会被取消，并且退出前等待全部结束。',
        terms: [
          { term: '协程 (coroutine)', meaning: 'async def 定义的函数调用后得到的可等待对象。' },
          { term: '任务 (Task)', meaning: '被事件循环调度的协程，可并发运行、取消和查询状态。' },
          { term: '结构化并发', meaning: '任务有明确的生命周期边界，父作用域退出前必须处理所有子任务。' },
          { term: '取消 (cancellation)', meaning: '请求任务停止；协程会在下一个 await 点收到 CancelledError。' },
        ],
        example: '`async with asyncio.TaskGroup() as tg: tg.create_task(...)` 能保证异常传播和清理更可控。',
      },
      {
        type: 'h2',
        text: '任务生命周期、超时与取消',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: 'TaskGroup、超时与取消',
          code: `import asyncio

async def slow(name: str, seconds: float) -> str:
    try:
        await asyncio.sleep(seconds)
        return name
    except asyncio.CancelledError:
        print(f'{name} 被取消，清理资源')
        raise

async def main() -> None:
    # 1) 超时：超时后取消内部任务
    try:
        await asyncio.wait_for(slow('timeout-demo', 2), timeout=0.3)
    except TimeoutError:
        print('超时')

    # 2) 结构化并发：任一任务失败，其他任务取消
    try:
        async with asyncio.TaskGroup() as group:
            group.create_task(slow('ok', 0.1))
            group.create_task(fail_later())
    except* ValueError as errors:
        print('捕获异常组:', errors.exceptions)

async def fail_later() -> None:
    await asyncio.sleep(0.2)
    raise ValueError('坏数据')

asyncio.run(main())`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '不要在协程里直接调用 time.sleep 或同步 HTTP',
        text: '`time.sleep`、同步数据库驱动和 CPU 大循环都会阻塞事件循环，其他协程全部停住。I/O 用异步库；无法替换的同步调用放进 `asyncio.to_thread()`，CPU 任务放进进程池。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '把阻塞调用移出事件循环',
          code: `import asyncio
import time

def blocking_read(path: str) -> str:
    time.sleep(0.2)
    return f'content:{path}'

async def main() -> None:
    # 错误：直接调用会阻塞整个事件循环
    # blocking_read('a.txt')

    # 正确：放到线程池，事件循环可以继续调度其他协程
    results = await asyncio.gather(
        asyncio.to_thread(blocking_read, 'a.txt'),
        asyncio.to_thread(blocking_read, 'b.txt'),
    )
    print(results)

asyncio.run(main())`,
        },
      },
      {
        type: 'table',
        head: ['写法', '行为', '适用场景'],
        rows: [
          ['await f()', '顺序等待，一个完成再下一个', '有依赖关系、需要前一步结果'],
          ['asyncio.gather(*aws)', '并发等待，结果按输入顺序', '一组独立请求，允许部分失败策略'],
          ['TaskGroup', '结构化并发，失败会取消同组任务', '需要可靠清理和异常传播'],
          ['asyncio.wait_for', '超时后取消等待的任务', '外部调用必须有上限'],
          ['asyncio.to_thread', '把同步阻塞函数放到线程池', '无法替换的同步 SDK'],
        ],
      },
      {
        type: 'list',
        items: [
          '创建了 Task 就要负责等待、取消或在后台保留引用；不要“发射后不管”。',
          '取消不是立即终止；协程应在 `CancelledError` 中清理资源后重新抛出。',
          '不要用 `asyncio.run` 在已有事件循环里嵌套运行；Web 服务应直接 `await`。',
          '设置连接超时、读取超时和总超时，并区分可重试与不可重试错误。',
        ],
      },
    ],
    exercise: {
      question: '为什么 `await asyncio.sleep(1)` 不会阻塞事件循环，而 `time.sleep(1)` 会？',
      hint: '哪个操作会让出控制权？',
      answer: 'asyncio.sleep 会挂起当前协程，把控制权交还事件循环，循环可以运行其他任务；time.sleep 是同步阻塞系统调用，整个线程停住，事件循环无法调度。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '一个 FastAPI 异步接口在请求处理函数里调用同步数据库驱动，单次查询 50ms。平时看不出问题，压测到 200 并发时所有接口 P99 飙到数秒，CPU 却不高；日志显示事件循环延迟持续升高。',
      troubleshooting: [
        {
          symptom: '并发一高所有接口都变慢，CPU 却不高',
          plain: '唯一的服务员被一桌客人拉住聊天，其他桌都等着。',
          likelyCause: '协程里执行了同步阻塞调用，事件循环被占住。',
          action: '用异步驱动替换同步 I/O；无法替换时用 `asyncio.to_thread`；监控事件循环延迟；不要在请求路径里做同步 CPU 重计算。',
        },
        {
          symptom: '程序退出时报 Task was destroyed but it is pending',
          likelyCause: '用 create_task 启动后台任务但没有保存引用，也没有等待完成。',
          action: '使用 TaskGroup 或在应用 lifespan 中管理任务集合；关闭时取消并 await 所有任务；给后台任务加异常回调记录错误。',
        },
        {
          symptom: '一个子任务失败后其他任务继续跑，资源没有释放',
          likelyCause: '使用 gather 默认行为，异常没有取消同组任务，或没有正确传播。',
          action: '需要全有或全无时使用 TaskGroup；需要部分失败可接受时使用 gather(return_exceptions=True) 并逐项处理；在 finally 中释放共享资源。',
        },
      ],
      checklist: [
        { text: '所有外部调用都有超时', note: '连接、读取、总时长分别设置，避免永久等待。' },
        { text: '请求路径里没有同步阻塞调用', note: '检查 time.sleep、同步 HTTP、同步数据库和 CPU 大循环。' },
        { text: '后台任务有生命周期管理', note: '保存引用，关闭时取消并等待，异常有日志。' },
        { text: '取消路径会清理资源', note: '捕获 CancelledError 后释放连接/文件，再重新抛出。' },
      ],
      exercises: [
        {
          question: '两个独立请求，一个失败不影响另一个。应该用 gather 还是 TaskGroup？怎样处理异常？',
          hint: '“部分失败可接受”与“全有或全无”是不同语义。',
          answer: '如果允许部分失败，用 `gather(..., return_exceptions=True)`，逐项检查结果类型；如果任何一个失败都必须整体失败并取消其他任务，用 TaskGroup。关键是先明确业务语义。',
        },
        {
          question: '为什么在协程里用 `requests.get` 不是“异步”的？',
          hint: 'requests 是同步库还是异步库？',
          answer: 'requests 是同步阻塞库，调用期间整个线程停住，事件循环无法运行其他协程。应使用 httpx.AsyncClient 等异步客户端，或用 to_thread 包装。',
        },
      ],
      references: [
        { label: 'asyncio 官方文档', url: 'https://docs.python.org/3/library/asyncio.html' },
        { label: '协程与任务', url: 'https://docs.python.org/3/library/asyncio-task.html' },
      ],
    },
  },
  {
    slug: 'python-async-patterns',
    moduleId: 'async',
    order: 3,
    title: '并发控制、重试与背压：让异步系统稳住',
    summary:
      '用信号量限制同时进行的请求，用有界队列形成背压，用指数退避和抖动处理瞬时失败。理解至少一次投递、幂等和优雅关闭，才算真正会写异步任务。',
    minutes: 13,
    level: '实战',
    tags: ['Semaphore', '重试', '背压', '幂等'],
    objectives: [
      '用 Semaphore / 队列限制并发并观察积压',
      '设计带超时、退避、抖动和错误分类的重试策略',
      '实现生产者-消费者与优雅关闭，避免任务丢失或重复副作用',
    ],
    context: {
      scene: '采集器一次创建 5000 个任务抓取合作方接口，瞬间把对方限流打满；重试逻辑又对 400 错误无限重试，队列越堆越长，最后内存爆掉。',
      why: '异步让启动任务变得容易，也让失控变得容易；没有并发上限和背压，系统在压力下会一起崩。',
      where: '批量采集、消息消费、Webhook 投递、文件处理、报表生成、调用第三方 API。',
      role: '并发控制保护下游，重试处理瞬时故障，背压保护自己；三者共同决定系统在过载时是否可预测。',
    },
    plain: {
      oneLiner: '并发上限是“同时最多开几桌”，队列是“等候区”，背压是“等候区满了就暂时不让人进”。',
      analogy: '餐厅不会因为客人多就把所有菜同时下锅；厨房有出菜能力，前台要有排队和限流。',
      misconception: '以为重试越多次越可靠。对不可重试的错误重试只会放大故障；没有退避和上限的重试会形成重试风暴。',
    },
    blocks: [
      {
        type: 'p',
        text: '`asyncio.Semaphore` 限制同时进入临界区的协程数量。它不会自动排队限长，任务仍然可以先被创建；要控制内存和积压，还需要有界队列或限制生产速度。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '信号量限制并发',
          code: `import asyncio
import random

async def fetch(item_id: int, sem: asyncio.Semaphore) -> tuple[int, str]:
    async with sem:
        await asyncio.sleep(random.uniform(0.05, 0.15))
        if item_id == 3:
            raise ConnectionError('临时网络错误')
        return item_id, f'item-{item_id}'

async def main() -> None:
    sem = asyncio.Semaphore(3)   # 最多 3 个请求同时进行
    tasks = [asyncio.create_task(fetch(i, sem)) for i in range(8)]
    # gather(return_exceptions=True) 会等所有任务结束并把异常作为结果返回；
    # 若希望一个失败就取消其他任务，改用 asyncio.TaskGroup 并捕获 ExceptionGroup。
    outcomes = await asyncio.gather(*tasks, return_exceptions=True)
    results = [item for item in outcomes if not isinstance(item, BaseException)]
    errors = [str(item) for item in outcomes if isinstance(item, BaseException)]
    print(len(results), errors)   # 7 ['临时网络错误']

asyncio.run(main())`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '信号量不是队列',
        text: '如果先创建一百万个任务再让它们等信号量，内存已经被占满。正确做法是限制“在途任务数”：用固定数量 worker 从队列取任务，或者用 `asyncio.as_completed` 分批提交。',
      },
      {
        type: 'plain',
        focus: '什么叫背压？',
        text: '当生产者产生任务的速度超过消费者处理速度，队列会越来越长。背压就是让生产者感知到“下游忙不过来”，通过有界队列阻塞、拒绝新任务或降低拉取速度，避免内存无限增长。',
        terms: [
          { term: '重试风暴', meaning: '大量失败请求同时重试，进一步压垮已经过载的服务。' },
          { term: '指数退避', meaning: '每次失败后等待时间按指数增长，例如 1s、2s、4s。' },
          { term: '抖动 (jitter)', meaning: '在退避时间上加入随机量，避免大量客户端同时重试。' },
          { term: '至少一次投递', meaning: '消息可能重复送达，消费者必须幂等。' },
        ],
        example: '失败后等待 `min(cap, base * 2 ** attempt) * random.uniform(0.5, 1.5)`，并设置最大尝试次数。',
      },
      {
        type: 'h2',
        text: '重试：只重试值得重试的错误',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '带退避、抖动和错误分类的重试',
          code: `import asyncio
import random

class RetryableError(Exception):
    pass

class PermanentError(Exception):
    pass

async def call_api(attempt: int) -> str:
    if attempt < 2:
        raise RetryableError('503 service unavailable')
    return 'ok'

async def with_retry(operation, *, attempts: int = 4, base: float = 0.2, cap: float = 2.0):
    last_error: Exception | None = None
    for attempt in range(attempts):
        try:
            return await operation(attempt)
        except PermanentError:
            raise
        except RetryableError as exc:
            last_error = exc
            if attempt == attempts - 1:
                break
            delay = min(cap, base * (2 ** attempt)) * random.uniform(0.5, 1.5)
            await asyncio.sleep(delay)
    raise last_error or RuntimeError('重试失败')

async def main() -> None:
    print(await with_retry(call_api))

asyncio.run(main())`,
        },
      },
      {
        type: 'h2',
        text: '有界队列与优雅关闭',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '生产者-消费者 + 有界队列',
          code: `import asyncio

async def producer(queue: asyncio.Queue[int], *, consumers: int) -> None:
    for value in range(20):
        await queue.put(value)       # 队列满时在这里等待，形成背压
    for _ in range(consumers):       # 每个消费者各需要一个结束哨兵
        await queue.put(-1)

async def consumer(queue: asyncio.Queue[int], results: list[int]) -> None:
    while True:
        value = await queue.get()
        try:
            if value < 0:
                return
            await asyncio.sleep(0.01)  # 模拟处理
            results.append(value * 2)
        finally:
            queue.task_done()

async def main() -> None:
    queue: asyncio.Queue[int] = asyncio.Queue(maxsize=5)
    results: list[int] = []
    workers = [asyncio.create_task(consumer(queue, results)) for _ in range(2)]
    await producer(queue, consumers=len(workers))
    await queue.join()
    await asyncio.gather(*workers)
    print(len(results), sorted(results)[:4])   # 20 [0, 2, 4, 6]

asyncio.run(main())`,
        },
      },
      {
        type: 'table',
        head: ['失败类型', '例子', '策略'],
        rows: [
          ['瞬时网络错误', '超时、连接重置、503', '有限次退避重试 + 抖动'],
          ['限流', '429 + Retry-After', '遵守服务端等待时间，降低并发'],
          ['客户端错误', '400、401、403、404', '通常不重试，修正请求或权限'],
          ['业务冲突', '库存不足、重复幂等键', '不重试，返回明确业务结果'],
          ['未知异常', '代码 bug、数据损坏', '记录并告警，不要静默重试'],
        ],
      },
      {
        type: 'list',
        items: [
          '重试必须有上限、总时长上限和错误分类，不能无限循环。',
          '写操作重试前确认幂等键；否则可能重复扣款或重复下单。',
          '消费者处理失败时，决定是重入队列、进死信还是人工处理，并记录原因。',
          '关闭时停止接收新任务，等待队列排空或保存进度，再取消剩余任务。',
        ],
      },
    ],
    exercise: {
      question: '为什么对 400 Bad Request 做指数退避重试通常没有意义？',
      hint: '错误来自请求本身还是暂时状态？',
      answer: '400 表示请求格式或参数有问题，重试同一请求仍会失败，只会浪费资源。应修正请求、记录错误或返回给调用方；只对瞬时网络错误、超时、503 和部分 429 做有限重试。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        'Webhook 投递服务在合作方故障时把所有失败消息立即重新入队，没有退避。合作方恢复的瞬间，积压的十万条消息同时打到对方，再次把它打挂；同时部分消息被重复投递，导致下游重复发货。',
      troubleshooting: [
        {
          symptom: '下游恢复后立刻再次被打挂',
          likelyCause: '失败消息没有退避，重试集中爆发；并发没有上限。',
          action: '指数退避 + 抖动 + 最大尝试次数；使用延迟队列；限制同时在途的投递数；监控重试队列长度和年龄。',
        },
        {
          symptom: '同一个订单被处理两次',
          likelyCause: '至少一次投递语义下消费者没有幂等，或重试前没有确认幂等键。',
          action: '消息携带稳定幂等键，消费者在事务中先占位/去重；唯一约束兜底；把重复投递当作正常情况测试。',
        },
        {
          symptom: '关闭服务时队列里的任务丢失或处理到一半',
          likelyCause: '收到信号后立即退出，没有停止生产、排空队列或保存检查点。',
          action: '先停止接收新任务，再等待在途任务完成；超时后取消并记录未完成项；对关键任务使用持久化队列和确认机制。',
        },
      ],
      checklist: [
        { text: '重试有上限、退避和抖动', note: '总时长也要有上限，避免请求挂太久。' },
        { text: '写操作具备幂等键', note: '重试不会产生重复副作用，数据库唯一约束兜底。' },
        { text: '队列有界并监控积压', note: '队列长度、最老消息年龄、处理速率都要有指标。' },
        { text: '关闭流程可排空或恢复', note: '停止接收、等待在途、保存进度，再退出。' },
      ],
      exercises: [
        {
          question: '为什么“重试三次”还需要总超时？',
          hint: '每次请求本身可能很慢。',
          answer: '如果每次请求都可能卡 30 秒，三次重试最坏会占用 90 秒以上，拖住连接和请求生命周期。需要给单次请求和整体重试都设置上限，超时后快速失败。',
        },
        {
          question: '有界队列满了，生产者应该阻塞、拒绝还是丢弃？如何选择？',
          hint: '业务能否接受延迟、拒绝或丢数据？',
          answer: '关键任务可以阻塞生产者形成背压；在线请求可以快速拒绝并返回 429/503；可丢弃的遥测数据可以采样或丢弃。选择取决于数据重要性和可接受的用户体验，不能默认无限排队。',
        },
      ],
      references: [
        { label: 'asyncio 同步原语', url: 'https://docs.python.org/3/library/asyncio-sync.html' },
        { label: 'asyncio 队列', url: 'https://docs.python.org/3/library/asyncio-queue.html' },
      ],
    },
  },
]
