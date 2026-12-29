import type { QuizQuestion } from '@/types/content'

export const asyncQuizQuestions: QuizQuestion[] = [
  {
    id: 'py-async-01',
    moduleId: 'async',
    type: 'single',
    difficulty: '入门',
    prompt: '调用一个 async def 定义的函数（不 await、不调度）时，立刻得到的是什么？',
    options: [
      { id: 'a', text: '函数体立即执行，返回 return 的结果' },
      { id: 'b', text: '一个协程对象，函数体要等到被 await 或被事件循环调度时才执行' },
      { id: 'c', text: '一个新的线程' },
      { id: 'd', text: 'None' },
    ],
    correct: ['b'],
    explanation:
      '调用 async def 函数不会执行函数体，而是返回协程对象。只有 await 它、用 asyncio.create_task 调度，或交给 asyncio.run 驱动时，函数体才会运行。直接丢弃协程对象会得到 RuntimeWarning: coroutine was never awaited。',
  },
  {
    id: 'py-async-02',
    moduleId: 'async',
    type: 'single',
    difficulty: '入门',
    prompt: '在 CPython（默认 GIL 配置）下，哪类任务最适合用 ThreadPoolExecutor 加速？',
    options: [
      { id: 'a', text: '大量纯 Python 数值计算（CPU 密集）' },
      { id: 'b', text: '网络请求、磁盘读写等 I/O 等待密集的任务' },
      { id: 'c', text: '任何任务，线程总是比进程快' },
      { id: 'd', text: '需要真正并行执行 Python 字节码的任务' },
    ],
    correct: ['b'],
    explanation:
      '线程在等待网络或磁盘时会释放 GIL，其他线程可以继续运行，所以 I/O 密集任务用线程池能显著提升吞吐。CPU 密集任务受 GIL 限制，同一时刻只有一个线程执行 Python 字节码，应改用 ProcessPoolExecutor。',
  },
  {
    id: 'py-async-03',
    moduleId: 'async',
    type: 'single',
    difficulty: '进阶',
    prompt: '在 asyncio 协程里调用 time.sleep(5) 而不是 await asyncio.sleep(5)，会发生什么？',
    options: [
      { id: 'a', text: '只会暂停当前协程，其他任务继续运行' },
      { id: 'b', text: '阻塞整个事件循环线程 5 秒，期间所有其他任务都无法推进' },
      { id: 'c', text: '自动变成异步等待，效果完全相同' },
      { id: 'd', text: '立即抛出 RuntimeError' },
    ],
    correct: ['b'],
    explanation:
      'asyncio 是单线程协作式调度：只有协程执行到 await 才会把控制权交还事件循环。time.sleep 是同步阻塞调用，不会让出控制权，整个事件循环被卡住。在协程里要用 await asyncio.sleep，或者把阻塞调用放到 asyncio.to_thread 里。',
  },
  {
    id: 'py-async-04',
    moduleId: 'async',
    type: 'single',
    difficulty: '进阶',
    prompt: '关于 asyncio.gather(*tasks) 的默认行为，哪项描述正确？',
    options: [
      { id: 'a', text: '按任务完成顺序返回结果列表' },
      { id: 'b', text: '按传入顺序返回结果列表；如果有任务抛异常，默认会把该异常向外抛出' },
      { id: 'c', text: '只要有任务抛异常，就会自动取消其余所有任务' },
      { id: 'd', text: '它按顺序串行逐个 await，没有任何并发' },
    ],
    correct: ['b'],
    explanation:
      'gather 并发调度所有任务，返回结果的顺序与传入顺序一致，而不是完成顺序。默认情况下某个任务异常会传播给调用方，但其余任务不会被自动取消；需要“一个失败就全部取消并统一汇报”时，优先使用 Python 3.11+ 的 asyncio.TaskGroup。',
  },
  {
    id: 'py-async-05',
    moduleId: 'async',
    type: 'single',
    difficulty: '进阶',
    prompt: '使用 Python 3.11+ 的 asyncio.TaskGroup 时，如果其中一个子任务抛出异常，会发生什么？',
    options: [
      { id: 'a', text: '异常被静默忽略，其余任务继续运行到结束' },
      { id: 'b', text: '同组其余任务被取消，退出 async with 块时抛出 ExceptionGroup' },
      { id: 'c', text: '整个进程立即退出' },
      { id: 'd', text: 'TaskGroup 只能用于同步函数，不能放进协程' },
    ],
    correct: ['b'],
    explanation:
      'TaskGroup 提供结构化的并发：离开 async with 块前会等待所有子任务结束。任一子任务失败时，它会取消同组剩余任务，并把所有错误包装成 ExceptionGroup 抛出（可用 except* 分别处理）。这比散落的 create_task 更容易保证不泄漏任务。',
  },
  {
    id: 'py-async-06',
    moduleId: 'async',
    type: 'single',
    difficulty: '实战',
    prompt: '重试间隔采用“指数退避 + 随机抖动”，主要目的是什么？',
    options: [
      { id: 'a', text: '让日志时间戳看起来更随机' },
      { id: 'b', text: '避免大量客户端在服务端故障恢复的同一时刻集中重试，造成重试风暴' },
      { id: 'c', text: '减少客户端的代码行数' },
      { id: 'd', text: '保证每次重试一定成功' },
    ],
    correct: ['b'],
    explanation:
      '指数退避让重试间隔逐渐变长，给下游恢复时间；随机抖动把不同客户端的重试时间打散，避免“惊群”。重试只解决瞬时故障，对参数错误这类确定性失败重试没有意义，还应设置最大次数和总超时。',
  },
  {
    id: 'py-async-07',
    moduleId: 'async',
    type: 'multiple',
    difficulty: '进阶',
    prompt: '关于并发控制与取消，以下哪些说法是正确的？（多选）',
    options: [
      { id: 'a', text: 'asyncio.Semaphore(n) 可以限制同时进入某段逻辑的协程数量' },
      { id: 'b', text: '有界 asyncio.Queue 在队列满时会让 put 等待，从而形成背压' },
      { id: 'c', text: 'asyncio 的取消是协作式的，通常在下一个 await 点生效，finally 里可以清理资源' },
      { id: 'd', text: '多进程默认共享同一份 Python 对象，不需要任何进程间通信' },
    ],
    correct: ['a', 'b', 'c'],
    explanation:
      '信号量限制并发度，有界队列让生产者等待消费者从而传递背压，取消通过 CancelledError 在 await 点注入并需要适当处理（通常清理后继续抛出）。每个进程有独立地址空间，不共享普通 Python 对象，需要通过队列、管道或共享内存显式通信。',
  },
  {
    id: 'py-async-08',
    moduleId: 'async',
    type: 'single',
    difficulty: '实战',
    prompt: '一个纯 Python 的 CPU 密集计算函数要处理 8 个任务，在标准 CPython 默认配置下，哪种方式更可能获得真实并行加速？',
    options: [
      { id: 'a', text: 'threading.Thread 开 8 个线程' },
      { id: 'b', text: 'concurrent.futures.ProcessPoolExecutor(max_workers=8)' },
      { id: 'c', text: 'asyncio.gather 并发调用 8 个协程' },
      { id: 'd', text: '在循环里把函数调用写 8 遍' },
    ],
    correct: ['b'],
    explanation:
      'GIL 保证同一进程内同一时刻只有一个线程执行 Python 字节码，所以多线程不能并行跑纯 Python 计算；进程各有独立解释器和 GIL，可以真正并行。协程更只是单线程并发，适合 I/O 等待而不是 CPU 计算。',
  },
]
