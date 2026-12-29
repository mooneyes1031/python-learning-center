import type { PyLabTask } from '@/types/content'

export const pack05Async: PyLabTask[] = [
  {
    id: 'plan-batches',
    packId: 'concurrency-async',
    lessonSlug: 'python-threads-processes',
    title: '把任务轮询分给多个 worker',
    level: '进阶',
    minutes: 6,
    prompt:
      '把一批待处理任务分给固定数量的 worker 是线程池、进程池的共同前置步骤。写 plan_batches(items, workers)：返回一个长度为 workers 的列表，每个元素是一个任务列表，按轮询方式分配，空位保留空列表。',
    requirements: [
      'workers 必须是 int（bool 不算），否则抛 TypeError；workers < 1 抛 ValueError。',
      'items 可以是任意可迭代对象，按原顺序逐项分给第 0、1、…、workers-1、0、1… 个列表。',
      '返回列表长度恰好为 workers，每个内层列表互相独立；即使 items 为空或少于 workers，也要保留所有槽位。',
      '每个批次内部保持任务原来的先后顺序；不修改输入数据。',
    ],
    entry: 'plan_batches',
    starter: `def plan_batches(items, workers):
    # 先校验 workers
    # 先建 workers 个空列表，再按 index % workers 追加
    pass`,
    hint:
      '不要写 [[]] * workers，那会让所有槽位指向同一个列表。用 [[] for _ in range(workers)] 创建互相独立的列表，然后 for index, item in enumerate(items): batches[index % workers].append(item)。',
    solution: `def plan_batches(items, workers):
    if isinstance(workers, bool) or not isinstance(workers, int):
        raise TypeError('workers 必须是整数')
    if workers < 1:
        raise ValueError('workers 必须大于 0')
    batches = [[] for _ in range(workers)]
    for index, item in enumerate(items):
        batches[index % workers].append(item)
    return batches`,
    explanation:
      '轮询分配不要求预先知道任务总耗时，实现只需一个取模运算，而且各批次大小最多相差 1。真正用线程池或进程池时，同样的“按槽位分组”逻辑会换成队列或 submit，但先想清楚如何切分数据，并发代码会容易验证得多。',
    tests: [
      {
        name: '轮询分配并保持组内顺序',
        code: `assert_eq(entry([1, 2, 3, 4, 5, 6, 7], 3), [[1, 4, 7], [2, 5], [3, 6]])`,
      },
      {
        name: '单个 worker 或 worker 多于任务',
        code: `assert_eq(entry(['a', 'b', 'c'], 1), [['a', 'b', 'c']])
assert_eq(entry([1, 2], 4), [[1], [2], [], []])`,
      },
      {
        name: '空输入仍返回 workers 个独立空列表',
        code: `result = entry([], 3)
assert_eq(result, [[], [], []])
result[0].append('x')
assert_eq(result, [['x'], [], []])`,
      },
      {
        name: '支持生成器且不修改原数据',
        code: `data = [1, 2, 3]
out = entry((x * 10 for x in data), 2)
assert_eq(out, [[10, 30], [20]])
assert_eq(data, [1, 2, 3])
unsorted = [3, 1, 2]
assert_eq(entry(unsorted, 2), [[3, 2], [1]])
assert_eq(unsorted, [3, 1, 2])`,
      },
      {
        name: '非法 workers 抛出异常',
        code: `assert_raises(TypeError, entry, [], True)
assert_raises(TypeError, entry, [], 1.5)
assert_raises(ValueError, entry, [], 0)
assert_raises(ValueError, entry, [], -2)`,
      },
    ],
  },
  {
    id: 'schedule-slots',
    packId: 'concurrency-async',
    lessonSlug: 'python-asyncio-basics',
    title: '估算固定并发槽位的完成时间',
    level: '进阶',
    minutes: 8,
    prompt:
      '假设同一时刻最多有 concurrency 个任务在跑，每个任务 i 一旦开始就不中断，耗时 durations[i]。写 schedule_slots(durations, concurrency)：按任务顺序，把每个任务交给当前累计负载最小的槽位（负载相同选编号更小的），返回 {"makespan": 最大负载, "slots": 每个槽位的任务下标列表, "loads": 每个槽位的累计耗时}。',
    requirements: [
      'concurrency 必须是 int（bool 不算），否则抛 TypeError；concurrency < 1 抛 ValueError。',
      'durations 是任意可迭代对象；每个耗时必须是 int 或 float（bool 不算），否则抛 TypeError；负数抛 ValueError。',
      '按输入顺序为每个任务选择当前 loads 最小的槽位，有并列时选下标更小的槽位。',
      '返回字典的键固定为 makespan、slots、loads；slots 与 loads 长度都等于 concurrency，没有任务的槽位保留空列表与 0。',
      '空输入时 makespan 为 0。',
    ],
    entry: 'schedule_slots',
    starter: `def schedule_slots(durations, concurrency):
    # 校验 concurrency，初始化 slots 与 loads
    # 遍历任务：找到 (loads[slot], slot) 最小的槽位，记录下标并累加耗时
    pass`,
    hint:
      "用 target = min(range(concurrency), key=lambda slot: (loads[slot], slot)) 选槽位：Python 的 min 返回第一个最小值，所以 key 里带 slot 能让并列规则更明确。每步执行 slots[target].append(index) 与 loads[target] += duration。",
    solution: `def schedule_slots(durations, concurrency):
    if isinstance(concurrency, bool) or not isinstance(concurrency, int):
        raise TypeError('concurrency 必须是整数')
    if concurrency < 1:
        raise ValueError('concurrency 必须大于 0')
    slots = [[] for _ in range(concurrency)]
    loads = [0] * concurrency
    for index, duration in enumerate(durations):
        if isinstance(duration, bool) or not isinstance(duration, (int, float)):
            raise TypeError('耗时必须是数字')
        if duration < 0:
            raise ValueError('耗时不能为负数')
        target = min(range(concurrency), key=lambda slot: (loads[slot], slot))
        slots[target].append(index)
        loads[target] += duration
    return {'makespan': max(loads), 'slots': slots, 'loads': loads}`,
    explanation:
      '事件循环在单线程里调度协程，理解并发的关键是“同一时刻只有有限个槽位在推进”。这个贪心模拟每次把新任务交给最早空闲的槽位，符合 asyncio 里 create_task 后任务排队等待信号量的直觉；makespan 则帮助我们判断并发度是否真的缩短了总耗时。',
    tests: [
      {
        name: '按最早空闲槽位分配任务',
        code: `assert_eq(entry([5, 3, 4, 2, 1], 2), {'makespan': 8, 'slots': [[0, 3, 4], [1, 2]], 'loads': [8, 7]})`,
      },
      {
        name: '负载相同时选择编号更小的槽位',
        code: `assert_eq(entry([2, 2, 2, 2], 2), {'makespan': 4, 'slots': [[0, 2], [1, 3]], 'loads': [4, 4]})`,
      },
      {
        name: '槽位多于任务与空输入',
        code: `assert_eq(entry([3], 3), {'makespan': 3, 'slots': [[0], [], []], 'loads': [3, 0, 0]})
assert_eq(entry([], 2), {'makespan': 0, 'slots': [[], []], 'loads': [0, 0]})`,
      },
      {
        name: '支持小数耗时与生成器输入',
        code: `assert_eq(entry((x for x in [1.5, 2.5, 1.0]), 2), {'makespan': 2.5, 'slots': [[0, 2], [1]], 'loads': [2.5, 2.5]})`,
      },
      {
        name: '校验耗时与并发数',
        code: `assert_raises(ValueError, entry, [], 0)
assert_raises(TypeError, entry, [], True)
assert_raises(ValueError, entry, [1, -1], 2)
assert_raises(TypeError, entry, [1, True], 2)
assert_raises(TypeError, entry, [1, '2'], 2)`,
      },
    ],
  },
  {
    id: 'retry-delays',
    packId: 'concurrency-async',
    lessonSlug: 'python-async-patterns',
    title: '计算指数退避的重试间隔',
    level: '进阶',
    minutes: 6,
    prompt:
      '调用外部接口失败后不要立刻重试，而要按指数退避等待。写 retry_delays(attempts, base=0.5, factor=2.0, max_delay=30.0)：返回长度为 attempts 的列表，第 i 次重试（i 从 0 开始）等待 min(base * factor ** i, max_delay) 秒。',
    requirements: [
      'attempts 必须是 int（bool 不算），否则抛 TypeError；attempts < 0 抛 ValueError；attempts 为 0 返回空列表。',
      'base、factor、max_delay 必须是数字（bool 不算），否则抛 TypeError；base <= 0、max_delay <= 0 或 factor < 1 抛 ValueError。',
      '第 i 项为 min(base * factor ** i, max_delay)，一旦达到上限后续重试都等于 max_delay。',
      '参数校验必须在函数调用时立即完成，返回新列表（不是生成器）。',
    ],
    entry: 'retry_delays',
    starter: `def retry_delays(attempts, base=0.5, factor=2.0, max_delay=30.0):
    # 先完成全部参数校验
    # 逐项乘 factor 并封顶到 max_delay，返回新列表
    pass`,
    hint:
      '先校验 attempts，再统一校验 base / factor / max_delay 三个数字参数。不要在这里用 yield：生成器会把参数校验推迟到第一次迭代，调用 retry_delays(-1) 时就不会立刻报错了。也不要用 factor ** index 一次算幂（attempts 很大时会 OverflowError），改成逐项乘 factor 并封顶到 max_delay，达到上限后一直填 max_delay。',
    solution: `def retry_delays(attempts, base=0.5, factor=2.0, max_delay=30.0):
    if isinstance(attempts, bool) or not isinstance(attempts, int):
        raise TypeError('attempts 必须是整数')
    if attempts < 0:
        raise ValueError('attempts 不能为负数')
    for name, value in (('base', base), ('factor', factor), ('max_delay', max_delay)):
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise TypeError(name + ' 必须是数字')
    if base <= 0 or max_delay <= 0:
        raise ValueError('base 与 max_delay 必须大于 0')
    if factor < 1:
        raise ValueError('factor 不能小于 1')
    delays = []
    delay = min(base, max_delay)
    for _ in range(attempts):
        delays.append(delay)
        if delay >= max_delay:
            delay = max_delay
        else:
            try:
                delay = delay * factor
            except OverflowError:
                delay = max_delay
            if delay > max_delay:
                delay = max_delay
    return delays`,
    explanation:
      '指数退避让客户端在服务端过载时逐渐放慢请求频率，上限 max_delay 防止等待时间无限增长。实现上用递推并提前封顶，既与公式一致，也避免 attempts 很大或 factor 很大时求幂溢出。真实生产环境还会在上限内加随机抖动（jitter），避免大量客户端在同一时刻重试；把纯计算逻辑写成可测试的 retry_delays，抖动和 sleep 都可以在调用层单独处理。',
    tests: [
      {
        name: '默认参数生成指数退避序列',
        code: `assert_eq(entry(5), [0.5, 1.0, 2.0, 4.0, 8.0])`,
      },
      {
        name: '达到上限后被截断',
        code: `assert_eq(entry(6, 1.0, 2.0, 10.0), [1.0, 2.0, 4.0, 8.0, 10.0, 10.0])
big = entry(1100)
assert_eq(len(big), 1100)
assert_eq(big[:6], [0.5, 1.0, 2.0, 4.0, 8.0, 16.0])
assert_eq(big[-1], 30.0)
assert_eq(entry(3, 1.0, 1e200, 30.0), [1.0, 30.0, 30.0])`,
      },
      {
        name: '0 次重试返回空列表，factor 可以等于 1',
        code: `assert_eq(entry(0), [])
assert_eq(entry(3, 2, 1, 30), [2, 2, 2])`,
      },
      {
        name: '小数延迟按近似相等比较',
        code: `result = entry(3, 0.1, 3, 5)
assert_eq(len(result), 3)
assert_close(result[0], 0.1)
assert_close(result[1], 0.3)
assert_close(result[2], 0.9)`,
      },
      {
        name: '非法参数在调用时立即抛异常',
        code: `assert_raises(TypeError, entry, True)
assert_raises(TypeError, entry, 1.5)
assert_raises(ValueError, entry, -1)
assert_raises(ValueError, entry, 3, 0)
assert_raises(ValueError, entry, 3, 0.5, 0.5)
assert_raises(ValueError, entry, 3, 0.5, 2, 0)
assert_raises(TypeError, entry, 3, '0.5')
assert_raises(TypeError, entry, 3, True)
assert_raises(TypeError, entry, 3, 0.5, True)
assert_raises(TypeError, entry, 3, 0.5, 2, True)
assert_raises(TypeError, entry, 3, 0.5, None)`,
      },
    ],
  },
  {
    id: 'sliding-window-allow',
    packId: 'concurrency-async',
    lessonSlug: 'python-async-patterns',
    title: '滑动窗口限流决策',
    level: '实战',
    minutes: 8,
    prompt:
      '为了避免瞬时流量打满下游，需要按滑动窗口限流。写 sliding_window_allow(timestamps, limit, window_seconds)：timestamps 是请求到达时间（非递减数字序列），同一时刻最多放行 limit 个请求；统计窗口为 (now - window_seconds, now]，即正好在 now - window_seconds 的旧请求已经过期。返回与请求一一对应的布尔列表，表示每个请求是否被放行；被拒绝的请求不占用名额。',
    requirements: [
      'limit 必须是 int（bool 不算），否则抛 TypeError；limit < 1 抛 ValueError。',
      'window_seconds 必须是数字（bool 不算），否则抛 TypeError；<= 0 抛 ValueError。',
      'timestamps 是任意可迭代对象，每个值必须是数字（bool 不算，否则抛 TypeError），且必须非递减（出现下降抛 ValueError）；校验要在开始决策前完成。',
      '只统计已放行的请求；窗口内已放行数量 < limit 时放行并记录当前时间，否则拒绝。',
      '返回与输入等长的布尔列表；空输入返回 []。',
    ],
    entry: 'sliding_window_allow',
    starter: `def sliding_window_allow(timestamps, limit, window_seconds):
    # 校验 limit 与 window_seconds
    # 先 list(timestamps) 并校验每个时间戳类型与顺序
    # 维护已放行时间列表 accepted，每次过滤出 > now - window_seconds 的记录
    pass`,
    hint:
      "先把 timestamps 转成列表并完成校验，再进入决策循环。每一步用 accepted = [stamp for stamp in accepted if stamp > now - window_seconds] 淘汰过期记录；如果 len(accepted) < limit，就 accepted.append(now) 并记 True，否则只记 False。",
    solution: `def sliding_window_allow(timestamps, limit, window_seconds):
    if isinstance(limit, bool) or not isinstance(limit, int):
        raise TypeError('limit 必须是整数')
    if limit < 1:
        raise ValueError('limit 必须大于 0')
    if isinstance(window_seconds, bool) or not isinstance(window_seconds, (int, float)):
        raise TypeError('window_seconds 必须是数字')
    if window_seconds <= 0:
        raise ValueError('window_seconds 必须大于 0')
    times = list(timestamps)
    for index, value in enumerate(times):
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise TypeError('时间戳必须是数字')
        if index > 0 and value < times[index - 1]:
            raise ValueError('时间戳必须非递减')
    accepted = []
    decisions = []
    for now in times:
        accepted = [stamp for stamp in accepted if stamp > now - window_seconds]
        if len(accepted) < limit:
            accepted.append(now)
            decisions.append(True)
        else:
            decisions.append(False)
    return decisions`,
    explanation:
      '滑动窗口比固定时间桶更精确：它只回看最近 window_seconds 秒内“已放行”的请求。边界条件用 > 而不是 >=，所以时间戳正好相差 window_seconds 的请求已过期，不会永远占着名额。被拒绝的请求不写入 accepted，否则一次突发拒绝会把后续窗口也堵死；这正是令牌桶、信号量这类背压机制的共同直觉。',
    tests: [
      {
        name: '达到上限后拒绝，旧请求滑出窗口后恢复',
        code: `assert_eq(entry([0, 1, 2, 3, 4], 2, 3), [True, True, False, True, True])`,
      },
      {
        name: '窗口边界：正好等于 window 之前的请求已过期',
        code: `assert_eq(entry([1, 3, 4], 1, 2), [True, True, False])
assert_eq(entry([0, 2, 2.5, 3.5], 1, 2), [True, True, False, False])`,
      },
      {
        name: '同一时间戳的并发请求同样受上限约束',
        code: `assert_eq(entry([1, 1, 1, 1], 2, 5), [True, True, False, False])
assert_eq(entry([5, 5], 2, 5), [True, True])`,
      },
      {
        name: '空输入与生成器输入',
        code: `assert_eq(entry([], 3, 10), [])
assert_eq(entry((x for x in [0, 1, 2, 10]), 1, 5), [True, False, False, True])`,
      },
      {
        name: '校验参数类型、窗口与时间戳顺序',
        code: `assert_raises(ValueError, entry, [], 0, 10)
assert_raises(TypeError, entry, [], True, 10)
assert_raises(ValueError, entry, [1], 1, 0)
assert_raises(ValueError, entry, [2, 1], 1, 5)
assert_raises(TypeError, entry, [0, '1'], 1, 5)`,
      },
    ],
  },
]
