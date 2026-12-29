import type { Project } from '@/types/content'

export const jobQueueProject: Project = {
  slug: 'job-queue',
  title: 'QueuePilot：可恢复的后台任务队列',
  subtitle: '用一张 SQLite 表和 asyncio worker 实现原子抢占、租约续期、指数退避重试、死信与优雅停机',
  level: '实战',
  duration: '5–7 小时',
  stack: ['Python 3.12+', 'asyncio', 'sqlite3', 'pytest', 'Docker'],
  runnable: {
    status: 'spec',
    label: '规范驱动 · 7 个步骤',
    detail:
      '先完成练习场里的 plan-batches、schedule-slots 与 retry-delays，再按步骤在本地实现队列；所有故障都可以用注入的假时钟和故意抛错的 handler 在 pytest 里复现。验收测试包与最小参考实现位于 local-projects/project-acceptance/（queuepilot/ 与 tests/test_queuepilot_*.py，共 16 条用例），可运行 python -m pytest -q 用同一套测试验收自己的实现；Docker 构建与 PostgreSQL 版队列未在本机实测。',
  },
  summary:
    '实现一个单机可恢复的后台任务队列：生产者把任务写入 jobs 表，多个 worker 用原子 SQL 抢占任务并拿到带过期时间的租约；handler 失败时区分可重试与永久失败，按指数退避安排下次执行；超过次数进入死信。进程被杀后，过期租约会被其他 worker 重新接管。',
  outcomes: [
    '能用状态机描述任务从 queued 到 succeeded / dead 的合法迁移，并把非法迁移挡在 SQL 条件里',
    '能写出多 worker 下不会重复抢占的原子 SQL，并解释租约与心跳的作用',
    '能为可重试错误计算带上限的指数退避时间，并区分可重试与永久失败',
    '能让 handler 幂等：同一任务被重复执行时只产生一次业务结果',
    '能用 asyncio 信号处理实现优雅停机，在截止时间内排空或释放租约',
    '能用故障演练和测试证明崩溃、毒丸任务与重复投递下的行为',
  ],
  architecture: [
    'Producer：在业务事务里向 jobs 插入一行，或与业务写入共用同一个数据库事务（outbox 思路）',
    'Scheduler / Worker：N 个 asyncio 协程循环抢占任务；每个任务在独立子协程中执行并带租约心跳',
    '存储：SQLite WAL 模式；jobs 表保存状态、尝试次数、下次执行时间与租约持有者；job_events 只追加',
    'RetryPolicy：可重试错误按退避回到 queued；PermanentError、未注册 handler 或超过 max_attempts 进入 dead',
    '幂等层：job_results 以 job_id 为主键，handler 在业务事务里先查结果或依赖唯一约束',
    '可观测性：结构化日志带 job_id / attempt / worker_id；stats() 汇总各状态数量与最老任务等待时间',
  ],
  dataModel: [
    {
      name: 'jobs',
      kind: 'table',
      example: 'id, queue, task, payload, status, attempts, max_attempts, run_at, locked_by, lease_expires_at, last_error',
      purpose: '任务主体与调度状态；status ∈ queued / running / succeeded / dead，run_at 与 lease_expires_at 用定宽 UTC 字符串存储',
    },
    {
      name: 'job_events',
      kind: 'append-only table',
      example: 'id, job_id, type, attempt, worker_id, detail, created_at',
      purpose: '状态迁移审计：enqueued / claimed / lease_expired / retried / succeeded / dead / released',
    },
    {
      name: 'job_results',
      kind: 'table',
      example: 'job_id PRIMARY KEY, value, created_at',
      purpose: '保存 handler 结果，配合 job_id 主键保证重复执行只落库一次',
    },
    {
      name: 'schedules（扩展）',
      kind: 'table',
      example: 'name PRIMARY KEY, task, payload, interval_seconds, next_run_at',
      purpose: '定时任务的唯一定义，避免每次重启重复注册',
    },
  ],
  steps: [
    {
      title: '1. 先定义状态机与表结构',
      text:
        '任务只有四种状态：`queued` 可被抢占，`running` 被某个 worker 持有租约，`succeeded` 与 `dead` 是终态。所有迁移都写成带 `WHERE status = ...` 的条件更新，影响行数为 0 就表示别人已经先完成迁移。`run_at` 同时承担“延迟执行”和“失败后下次可运行时间”。时间对外统一用 epoch 秒（float），写库前转成定宽 UTC 字符串 `YYYY-MM-DDTHH:MM:SS.ffffffZ`，这样 SQLite 的字符串比较就等价于时间先后。',
      code: {
        lang: 'sql',
        title: 'queue/schema.sql',
        code: `PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  queue TEXT NOT NULL DEFAULT 'default',
  task TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'succeeded', 'dead')),
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts >= 1),
  run_at TEXT NOT NULL,
  locked_by TEXT,
  lease_expires_at TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS jobs_claim_idx ON jobs (status, queue, run_at);
CREATE INDEX IF NOT EXISTS jobs_lease_idx ON jobs (status, lease_expires_at);

CREATE TABLE IF NOT EXISTS job_results (
  job_id INTEGER PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
  value TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS job_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  attempt INTEGER NOT NULL DEFAULT 0,
  worker_id TEXT,
  detail TEXT,
  created_at TEXT NOT NULL
);`,
      },
    },
    {
      title: '2. 用一条原子 SQL 抢占任务',
      text:
        '多个 worker 同时轮询时，不能先 SELECT 再 UPDATE。SQLite 3.35+ 支持 `UPDATE ... RETURNING`，配合子查询在一条语句里挑出“到点了的 queued 任务”或“租约已过期的 running 任务”，设置 `locked_by`、新的 `lease_expires_at` 并让 attempts 加 1。用 `BEGIN IMMEDIATE` 包住可以避免两个连接同时升级写锁时的 SQLITE_BUSY 竞争。契约里的 `claim_next(worker_id, queue="default", *, now=None, lease_seconds=30.0)` 只接受关键字形式的 `now`（epoch 秒）与 `lease_seconds`（必须为正）；同一个事务里写入 `claimed` 事件，若接管的是过期 `running` 任务还要写入 `lease_expired` 事件；返回前把 SQL 列 `locked_by` 归一化为 `worker_id`、把 `payload` 从 JSON 解析成对象。',
      code: {
        lang: 'python',
        title: 'queue/store.py',
        code: `import json
import time
from datetime import datetime, timezone

def format_ts(epoch: float) -> str:
    """把 epoch 秒转成定宽 UTC 字符串，保证 SQLite 字符串比较与时间顺序一致。"""
    return datetime.fromtimestamp(epoch, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")

CLAIM_SQL = """
UPDATE jobs
SET status = 'running',
    locked_by = :worker_id,
    lease_expires_at = :lease_until,
    attempts = attempts + 1,
    updated_at = :now
WHERE id = (
  SELECT id FROM jobs
  WHERE queue = :queue
    AND (
      (status = 'queued' AND run_at <= :now)
      OR (status = 'running' AND lease_expires_at <= :now)
    )
  ORDER BY run_at, id
  LIMIT 1
)
RETURNING id, queue, task, payload, attempts, max_attempts, locked_by, lease_expires_at
"""

def claim_next(
    db, worker_id: str, queue: str = "default",
    *, now: float | None = None, lease_seconds: float = 30.0,
):
    if lease_seconds <= 0:
        raise ValueError("lease_seconds must be positive")
    now_epoch = time.time() if now is None else float(now)
    now_s = format_ts(now_epoch)
    db.execute("BEGIN IMMEDIATE")
    try:
        row = db.execute(
            CLAIM_SQL,
            {
                "worker_id": worker_id,
                "lease_until": format_ts(now_epoch + lease_seconds),
                "now": now_s,
                "queue": queue,
            },
        ).fetchone()
        # 同一事务里还应写入 claimed / lease_expired 事件（见 job_events 表）
        db.commit()
    except BaseException:
        db.rollback()
        raise
    if row is None:
        return None
    claimed = dict(row)
    claimed["payload"] = json.loads(claimed["payload"])
    claimed["worker_id"] = claimed.pop("locked_by")
    return claimed`,
      },
    },
    {
      title: '3. Worker 主循环与租约心跳',
      text:
        '每个 worker 槽位实现为 `Worker(store, handlers, *, worker_id, queue="default", clock=None, policy=None, lease_seconds=30.0, heartbeat_interval=None, poll_interval=0.05, rand=..., log_sink=None)`，一次处理一个任务（`await run_once() -> "idle" | "succeeded" | "retried" | "dead" | "lease_lost"`）。抢占到任务后同时启动 handler 执行协程（handler 可以是同步或异步函数）与心跳协程，执行期间每隔 `lease_seconds / 3`（可用 `heartbeat_interval` 覆盖）续期一次，续期只允许当前持有者成功。心跳续期失败（`renew_lease` 返回 `False`，说明租约已被其他 worker 接管）时要立刻取消 handler 且不写结果，记为 `lease_lost`；正常完成由 `complete` 在同一事务里写结果并标记 `succeeded`，handler 失败走 `fail`（`PermanentError` 与未注册 handler 不可重试，其他异常按可重试处理）。`start()` 启动 `run_forever()` 持续轮询，空闲时等待 `poll_interval`；`shutdown(grace)` 先停止抢占，等当前任务在宽限期内自然结束（返回 `False`），超时才取消执行并用 `release_lease` 把任务退回 `queued`、清空租约并记录 `released` 事件（返回 `True`）。每次执行都向 `log_sink` 输出一行 JSON 日志；不要用 `await asyncio.sleep(lease_seconds / 3)` 且不检查续期结果的写法，也不要在停机时等心跳自然醒来。',
      code: {
        lang: 'python',
        title: 'queue/worker.py',
        code: `import asyncio
import inspect
import json
import logging
import random
import time

logger = logging.getLogger("queuepilot.worker")

class SystemClock:
    def now(self) -> float:
        return time.time()

class Worker:
    def __init__(
        self,
        store,
        handlers: dict,
        *,
        worker_id: str,
        queue: str = "default",
        clock=None,
        policy=None,
        lease_seconds: float = 30.0,
        heartbeat_interval: float | None = None,
        poll_interval: float = 0.05,
        rand=random.random,
        log_sink=None,
    ):
        if lease_seconds <= 0:
            raise ValueError("lease_seconds must be positive")
        self.store, self.handlers = store, dict(handlers)
        self.worker_id, self.queue = worker_id, queue
        self.clock = clock or SystemClock()
        self.policy = policy or RetryPolicy()
        self.lease_seconds = float(lease_seconds)
        self.heartbeat_interval = float(
            lease_seconds / 3 if heartbeat_interval is None else heartbeat_interval
        )
        self.poll_interval, self.rand = poll_interval, rand
        self.log_sink = log_sink or logger.info
        self.stopping = asyncio.Event()
        self._loop_task = None
        self._current_job = None

    def _emit(self, **fields) -> None:
        record = {"event": "job_finished", "worker_id": self.worker_id}
        record.update(fields)
        self.log_sink(json.dumps(record, ensure_ascii=False, sort_keys=True))

    async def _invoke(self, task: str, payload: dict):
        handler = self.handlers.get(task)
        if handler is None:
            raise PermanentError(f"no handler registered for task {task!r}")
        result = handler(payload)
        return await result if inspect.isawaitable(result) else result

    async def _heartbeat(self, job_id: int, stop: asyncio.Event) -> None:
        while True:
            try:
                await asyncio.wait_for(stop.wait(), timeout=self.heartbeat_interval)
                return
            except TimeoutError:
                pass
            if not self.store.renew_lease(
                job_id, self.worker_id,
                now=self.clock.now(), lease_seconds=self.lease_seconds,
            ):
                return          # 续期失败：租约已被接管

    async def run_once(self) -> str:
        job = self.store.claim_next(
            self.worker_id, self.queue,
            now=self.clock.now(), lease_seconds=self.lease_seconds,
        )
        if job is None:
            return "idle"
        started = self.clock.now()
        job_task = asyncio.create_task(self._invoke(job["task"], job["payload"]))
        beat_stop = asyncio.Event()
        beat_task = asyncio.create_task(self._heartbeat(job["id"], beat_stop))
        self._current_job = job
        outcome, error_text = "lease_lost", None
        try:
            done, _ = await asyncio.wait(
                {job_task, beat_task}, return_when=asyncio.FIRST_COMPLETED
            )
            if job_task in done and not job_task.cancelled():
                exc = job_task.exception()
                if exc is None:
                    ok = self.store.complete(
                        job["id"], self.worker_id, job_task.result(), now=self.clock.now()
                    )
                    outcome = "succeeded" if ok else "lease_lost"
                else:
                    error_text = f"{type(exc).__name__}: {exc}"
                    state = self.store.fail(
                        job["id"], self.worker_id, exc,
                        retryable=not isinstance(exc, PermanentError),
                        policy=self.policy, now=self.clock.now(), rand=self.rand(),
                    )
                    outcome = {"queued": "retried", "dead": "dead"}.get(state, "lease_lost")
            else:
                # 心跳续期失败（租约已被别的 worker 接管）：立刻取消执行，不写结果
                job_task.cancel()
                await asyncio.gather(job_task, return_exceptions=True)
        finally:
            if not job_task.done():
                job_task.cancel()
                await asyncio.gather(job_task, return_exceptions=True)
            beat_stop.set()
            beat_task.cancel()
            await asyncio.gather(beat_task, return_exceptions=True)
            self._current_job = None
        fields = {
            "job_id": job["id"], "task": job["task"], "attempt": job["attempts"],
            "duration_ms": round((self.clock.now() - started) * 1000, 3),
            "outcome": outcome,
        }
        if error_text is not None:
            fields["error"] = error_text
        self._emit(**fields)
        return outcome

    async def run_forever(self) -> None:
        while not self.stopping.is_set():
            if await self.run_once() == "idle" and not self.stopping.is_set():
                try:
                    await asyncio.wait_for(self.stopping.wait(), timeout=self.poll_interval)
                except TimeoutError:
                    pass

    def start(self) -> asyncio.Task:
        if self._loop_task is None or self._loop_task.done():
            self.stopping = asyncio.Event()
            self._loop_task = asyncio.create_task(self.run_forever())
        return self._loop_task

    async def shutdown(self, grace: float = 0.5) -> bool:
        """停止抢占；宽限期内自然结束返回 False，超时取消执行并释放租约返回 True。"""
        if grace < 0:
            raise ValueError("grace must be >= 0")
        self.stopping.set()
        loop = self._loop_task
        if loop is None:
            return False
        try:
            await asyncio.wait_for(asyncio.shield(loop), timeout=grace)
            return False
        except TimeoutError:
            job = self._current_job
            loop.cancel()
            await asyncio.gather(loop, return_exceptions=True)
            if job is None:
                return False
            released = self.store.release_lease(job["id"], self.worker_id, now=self.clock.now())
            if released:
                self._emit(
                    job_id=job["id"], task=job["task"], attempt=job["attempts"],
                    duration_ms=0.0, outcome="released",
                )
            return released`,
      },
    },
    {
      title: '4. 失败分类、指数退避与死信',
      text:
        'handler 主动抛 `PermanentError` 表示重试没有意义（参数错误、资源不存在），未注册 handler 同样按永久失败处理，直接进入 `dead`。其他异常视为可重试：若 `attempts >= max_attempts` 也进入 `dead`，否则按 `raw = min(base * factor ** (attempts - 1), cap)` 计算基准延迟，并在 `[raw * (1 - jitter), raw * (1 + jitter)]` 内按 `rand ∈ [0, 1]` 线性插值加抖动，把任务改回 `queued` 并设置新的 `run_at`。注意 `attempts` 已在抢占时加 1，所以首次失败后的等待是 base。`RetryPolicy` 构造时校验 `base_seconds > 0`、`factor >= 1`、`cap_seconds > 0`、`0 <= jitter <= 1`；`delay_for(attempts, rand)` 校验 `attempts` 是 ≥1 的整数（非 bool）、`rand ∈ [0, 1]`（非 bool，`NaN` 也拒绝），非法参数抛 `ValueError`。',
      code: {
        lang: 'python',
        title: 'queue/retry.py',
        code: `from dataclasses import dataclass

class RetryableError(Exception):
    pass

class PermanentError(Exception):
    pass

@dataclass(frozen=True)
class RetryPolicy:
    base_seconds: float = 5.0
    factor: float = 2.0
    cap_seconds: float = 300.0
    jitter: float = 0.2

    def __post_init__(self) -> None:
        if self.base_seconds <= 0:
            raise ValueError("base_seconds must be positive")
        if self.factor < 1:
            raise ValueError("factor must be >= 1")
        if self.cap_seconds <= 0:
            raise ValueError("cap_seconds must be positive")
        if not 0.0 <= self.jitter <= 1.0:
            raise ValueError("jitter must be between 0 and 1")

    def delay_for(self, attempts: int, rand: float) -> float:
        if isinstance(attempts, bool) or not isinstance(attempts, int) or attempts < 1:
            raise ValueError("attempts must be an integer >= 1")
        if (
            isinstance(rand, bool)
            or not isinstance(rand, (int, float))
            or not 0.0 <= rand <= 1.0
        ):
            raise ValueError("rand must be between 0 and 1")
        raw = min(self.base_seconds * self.factor ** (attempts - 1), self.cap_seconds)
        spread = raw * self.jitter
        return raw - spread + rand * spread * 2`,
      },
    },
    {
      title: '5. 幂等 handler：同一任务重复执行只生效一次',
      text:
        '租约过期后任务会被另一个 worker 重新执行，所以 handler 必须假设“至少一次”投递。存储层的 `record_result(job_id, value, *, now=None)` 用 `INSERT ... ON CONFLICT(job_id) DO NOTHING` 写入 `job_results`，已存在的结果绝不覆盖；`complete(job_id, worker_id, value=None, *, now=None)` 只有在 `status = "running" AND locked_by = worker_id` 时，才在同一事务里写结果并标记 `succeeded`，被抢走租约的老 worker 调用会返回 `False` 且不改任何数据。业务 handler 应把副作用与结果写入放进同一个数据库事务：先按 `job_id` 查 `job_results`，存在就直接返回（说明上次其实已经成功，只是没来得及标记完成）；不存在则执行副作用并以主键插入结果，重复插入会触发唯一约束，回滚后重读结果即可。',
      code: {
        lang: 'python',
        title: 'queue/handlers/send_receipt.py',
        code: `def handle_send_receipt(db, job, payload):
    job_id = job["id"]
    db.execute("BEGIN IMMEDIATE")
    try:
        done = db.execute("SELECT value FROM job_results WHERE job_id = ?", (job_id,)).fetchone()
        if done is not None:
            db.rollback()
            return done["value"]
        receipt_id = deliver_receipt(payload["order_id"], payload["email"])
        db.execute(
            "INSERT INTO job_results (job_id, value, created_at) VALUES (?, ?, ?)",
            (job_id, receipt_id, now_iso()),
        )
        db.commit()
        return receipt_id
    except BaseException:
        db.rollback()
        raise`,
      },
    },
    {
      title: '6. 故障演练：崩溃、毒丸与重复投递',
      text:
        '至少做三次演练。第一，worker 抢占任务后直接 `kill -9`：租约到期后另一个 worker 重新执行，handler 的幂等检查让回执不会发两封。第二，毒丸任务每次都抛异常：`attempts` 到达 `max_attempts` 后进入 `dead`，不再占用 worker。第三，租约 30 秒但 worker 卡死（进程还在、心跳不再续期）：租约过期后任务被另一个 worker 接管，原 worker 恢复后写结果会因 `locked_by` 不再匹配而返回 `False`。把这些场景固化成测试，用注入的 `clock`（`now()` 返回 epoch 秒）和 `advance()` 推进时间，不真的等待几十秒。',
      code: {
        lang: 'python',
        title: 'tests/test_recovery.py',
        code: `def test_crashed_worker_job_is_reclaimed(store, fake_clock):
    job = store.enqueue("send_receipt", {"order_id": 7, "email": "a@example.com"},
                        now=fake_clock.now())
    claimed = store.claim_next("worker-a", "default", now=fake_clock.now(), lease_seconds=30)
    assert claimed["id"] == job
    fake_clock.advance(31)
    reclaimed = store.claim_next("worker-b", "default", now=fake_clock.now(), lease_seconds=30)
    assert reclaimed["id"] == job
    assert reclaimed["attempts"] == 2
    assert reclaimed["worker_id"] == "worker-b"
    # 老 worker 恢复后写结果失败，不会覆盖新持有者的状态
    assert store.complete(job, "worker-a", "stale", now=fake_clock.now()) is False`,
      },
    },
    {
      title: '7. 优雅停机、可观测性与容器交付',
      text:
        '收到 SIGTERM 后先停止抢占新任务（`shutdown(grace)` 设置 `stopping` 事件），再给正在执行的任务一个宽限期：宽限期内完成的正常标记 `succeeded` 并返回 `False`；超过宽限期仍未完成，主动释放租约（`release_lease`：`locked_by = NULL`、`status = "queued"`、`lease_expires_at = NULL`，记录 `released` 事件，`shutdown` 返回 `True`）让别的实例立即接管，而不是等租约自然过期。每次执行输出一行结构化 JSON 日志，字段包含 `event="job_finished"`、`worker_id`、`job_id`、`task`、`attempt`、`duration_ms`、`outcome`（`succeeded` / `retried` / `dead` / `lease_lost` / `released`），失败时附 `error`；用 `stats(*, now=None)` 查询各状态数量（`counts` 含 `queued/running/succeeded/dead`）与最老 queued 任务的等待秒数（无排队任务时为 `None`），作为队列积压告警依据。',
      code: {
        lang: 'dockerfile',
        title: 'Dockerfile',
        code: `FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1
WORKDIR /app
COPY . .
RUN useradd --system --uid 10001 pilot && mkdir -p /data && chown pilot /data
USER pilot
VOLUME ["/data"]
ENTRYPOINT ["python", "-m", "queue.worker_cli"]
CMD ["--db", "/data/queue.db", "--workers", "4"]`,
      },
    },
  ],
  checklist: [
    'jobs 表对 status 有 CHECK 约束，每次状态迁移都用带旧状态条件的 UPDATE 并检查影响行数',
    '两个 worker 并发抢占时，同一个任务在任一时点只有一个有效租约持有者',
    '租约过期后任务能被其他 worker 接管，attempts 正确递增，老持有者续期/完成/失败都失败',
    '指数退避带上限与抖动；PermanentError 与未注册 handler 直接进入 dead；超过 max_attempts 进入 dead',
    'handler 幂等：同一任务重复执行或租约被接管时，业务结果只落库一次',
    '长任务通过心跳续期；心跳发现租约已被别人拿走时主动停止执行且不写结果',
    'SIGTERM 后不再抢占新任务，宽限期内收尾或释放租约，进程在截止时间内退出',
    '日志为结构化 JSON，stats() 能给出各状态数量与最老任务等待时间',
  ],
  pitfalls: [
    '先 SELECT 再 UPDATE 抢占任务，多个 worker 同时拿到同一条任务',
    '没有租约或租约永不过期，worker 崩溃后任务永久卡在 running',
    '把 handler 当成“最多执行一次”，重试或租约接管时重复发通知、重复扣款',
    '无限重试且没有退避，毒丸任务反复失败打满日志和 CPU，拖垮同队列的正常任务',
    '在 SQLite 里长时间持有写事务同时执行网络调用，导致其他 worker 全部 SQLITE_BUSY',
    '宽限期结束后直接取消协程却不释放租约，也不记录事件，排障时看不出任务去了哪里',
  ],
  extensions: [
    '把存储换成 PostgreSQL，用 FOR UPDATE SKIP LOCKED 抢占任务并比较吞吐与锁行为',
    '加入定时任务与 cron 表达式，用唯一键保证副本之间只有一个调度者',
    '支持队列优先级与每队列并发上限，例如邮件队列最多 2 个并发',
    '增加 Web 管理界面：列表筛选、查看 job_events、手动重试 dead 任务',
    '接入指标导出（Prometheus 文本格式）与 OpenTelemetry 追踪上下文传播',
  ],
}
