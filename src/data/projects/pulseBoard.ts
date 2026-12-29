import type { Project } from '@/types/content'

export const pulseBoardProject: Project = {
  slug: 'pulseboard',
  title: 'PulseBoard：实时指标看板与 WebSocket 通知',
  subtitle: '用 FastAPI WebSocket、asyncio 任务组与有界队列，把指标推送做成可背压、可重连的实时通道',
  level: '实战',
  duration: '6–8 小时',
  stack: ['Python 3.12+', 'FastAPI', 'WebSocket', 'asyncio', 'sqlite3', 'pytest'],
  runnable: {
    status: 'spec',
    label: '规范驱动 · 7 个步骤',
    detail:
      '先完成练习场里的 sliding-window-allow、schedule-slots、retry-delays 与 fake-clock，把窗口计算、并发槽位和退避逻辑写成纯函数；再按下面步骤接入 FastAPI WebSocket，把背压与重连变成可测试的连接状态。验收测试包与最小参考实现位于 local-projects/project-acceptance/（pulseboard/ 与 tests/test_pulseboard_*.py，共 30 条用例），可运行 python -m pytest -q 用同一套测试验收自己的实现；真实 Redis 多实例扇出、wss/TLS 与 k6 压测未在本机实测。',
  },
  summary:
    '实现一个实时指标看板：服务端从一批模拟指标源聚合每秒计数，按房间（room）向 WebSocket 客户端推送增量；每个连接有独立的发送队列，队列满时优先丢弃最旧的增量并计数，绝不让一个慢客户端拖住整个房间。客户端断线后用游标重连，补发错过的窗口；服务收到关闭信号时先通知客户端、再在宽限期内排空连接。',
  outcomes: [
    '能区分连接级状态与房间级状态，用 asyncio.Lock 保护订阅表并解释为何不能在持锁时 await 发送',
    '能为每个连接建立有界 asyncio.Queue，实现慢消费者背压：合并或丢弃增量并暴露 dropped 计数',
    '能用一次性签名票据完成 WebSocket 鉴权，避免把长期凭据放进查询串',
    '能实现 ping/pong 心跳与超时检测，清理半开连接而不误杀正常空闲连接',
    '能用单调递增游标与环形缓冲支持断线重连补发，并说明何时必须退化为全量快照',
    '能用 asyncio.TaskGroup 与 lifespan 管理后台采集任务，在优雅停机时有序取消并关闭连接',
  ],
  architecture: [
    '应用工厂 create_app()：lifespan 启动 MetricHub（房间表、采集任务、票据密钥），关闭时停止接收新连接并排空',
    'MetricHub：维护 rooms: dict[str, Room]；Room 保存订阅连接集合、单调递增 seq 与最近 N 条环形缓冲（history_limit 默认 300，可设为 0 关闭历史）',
    'Connection：封装一个 WebSocket、一个 queue（asyncio.Queue(maxsize=64)）、一个发送锁与一个 sender 协程；业务方只往队列 put_nowait，心跳等控制面消息走 send_control 绕过队列但共用发送锁',
    'Producer：模拟指标源按秒聚合成 MetricWindow(seq, room, route, count, p95_ms)，写入缓冲并扇出到每个连接队列',
    '背压策略：队列满时丢弃最旧的未发送增量（保留最新值）并累加 dropped 计数；dropped 严格大于 max_dropped（默认 20）才主动断开慢客户端',
    '鉴权：HTTP 接口用已认证身份换取 30 秒有效的一次性连接票据（HMAC 签名），WebSocket 握手时由 TicketStore.consume 在锁内一次完成校验与作废 nonce',
  ],
  dataModel: [
    {
      name: 'MetricWindow',
      kind: 'dataclass(frozen=True)',
      example: 'route, count, error_count, p95_ms, seq, room, window_start',
      purpose: '一条不可变的增量窗口；seq 在每个房间内单调递增，作为重连游标',
    },
    {
      name: 'rooms',
      kind: 'dict[str, Room]',
      example: '{"payments": Room(name="payments", seq=128, history=deque(maxlen=300))}',
      purpose: '房间运行时状态：订阅连接、最新序号与用于补发的环形缓冲；history_limit=0 时只保留实时推送',
    },
    {
      name: 'Connection',
      kind: 'class',
      example:
        'id, user_id, rooms, queue(asyncio.Queue(maxsize=64)), dropped, max_dropped, closed_event, pong_event, _send_lock, sender_task',
      purpose: '单个 WebSocket 的发送侧状态；queue 满即触发背压策略，控制消息经 send_control 绕过队列并与 sender 共用 _send_lock',
    },
    {
      name: 'ReplayPlan',
      kind: 'dataclass(frozen=True)',
      example: 'action("replay" | "resync"), messages, reason("cursor_ahead" | "cursor_too_old" | None)',
      purpose: 'replay_plan(history, after, current_seq) 的纯函数结果，决定按游标补发还是要求客户端全量重建',
    },
    {
      name: 'audit_events',
      kind: 'table (SQLite，可选)',
      example: 'id, at, room, user_id, event, detail',
      purpose: '记录订阅、退订、慢客户端断开与票据拒绝，便于排障与统计',
    },
  ],
  steps: [
    {
      title: '1. 一次性连接票据：别把长期 token 放进 WebSocket URL',
      text:
        '浏览器 WebSocket API 不能自定义请求头，很多人就把长期 token 放进查询串，结果 token 进了访问日志、浏览器历史和代理缓存。正确做法是先用普通 HTTP 接口（带认证）换一张短时票据：票据内容为 `user_id:expires:nonce`，用 HMAC-SHA256 签名，有效期 30 秒。`issue_ticket` / `verify_ticket` 是纯函数：`expires == now` 仍然有效，只有严格过期（`expires < now`）才拒绝，`user_id` 不能为空、含 `:`、含控制字符或超过 64 字符，`ttl` 必须是正整数。一次性的语义由 `TicketStore.consume` 保证：它用一把线程锁把“校验通过后检查并作废 nonce”合成一个原子步骤，同一张票据并发消费只能成功一次，消费时顺手清理已过期的 nonce 记录。',
      code: {
        lang: 'python',
        title: 'app/tickets.py',
        code: `import hashlib
import hmac
import secrets
import threading
import time

def _sign(secret: str, payload: str) -> str:
    return hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()

def issue_ticket(secret: str, user_id: str, ttl: int = 30, now: int | None = None) -> str:
    if not isinstance(secret, str) or not secret:
        raise ValueError("secret must be a non-empty string")
    if (
        not user_id
        or len(user_id) > 64
        or ":" in user_id
        or any(ord(ch) < 32 or ord(ch) == 127 for ch in user_id)
    ):
        raise ValueError("invalid user_id")
    if isinstance(ttl, bool) or not isinstance(ttl, int) or ttl <= 0:
        raise ValueError("ttl must be a positive integer")
    expires = (int(time.time()) if now is None else now) + ttl
    nonce = secrets.token_urlsafe(8)
    payload = f"{user_id}:{expires}:{nonce}"
    return f"{payload}:{_sign(secret, payload)}"

def verify_ticket(secret: str, ticket: str, now: int | None = None) -> str | None:
    if not isinstance(secret, str) or not secret or not isinstance(ticket, str):
        return None
    try:
        user_id, expires_raw, nonce, sig = ticket.split(":", 3)
        expires = int(expires_raw)
    except ValueError:
        return None
    if not user_id or not nonce or not sig:
        return None
    current = int(time.time()) if now is None else now
    if expires < current:          # expires == now 仍然有效，严格过期才拒绝
        return None
    expected = _sign(secret, f"{user_id}:{expires}:{nonce}")
    try:
        valid = hmac.compare_digest(expected.encode(), sig.encode())
    except UnicodeError:
        return None
    return user_id if valid else None

class TicketStore:
    """线程安全的内存票据仓库：consume 在锁内一次完成校验与作废 nonce。"""

    def __init__(self, secret: str, ttl: int = 30, *, now_fn=time.time):
        if not isinstance(secret, str) or not secret:
            raise ValueError("secret must be a non-empty string")
        if isinstance(ttl, bool) or not isinstance(ttl, int) or ttl <= 0:
            raise ValueError("ttl must be a positive integer")
        self.secret, self.ttl, self._now_fn = secret, ttl, now_fn
        self._lock = threading.Lock()
        self._used: dict[str, int] = {}

    def issue(self, user_id: str, *, now: int | None = None) -> str:
        current = int(self._now_fn()) if now is None else now
        return issue_ticket(self.secret, user_id, ttl=self.ttl, now=current)

    def consume(self, ticket: str, *, now: int | None = None) -> str | None:
        current = int(self._now_fn()) if now is None else now
        user_id = verify_ticket(self.secret, ticket, now=current)
        if user_id is None:
            return None
        _, expires_raw, nonce, _ = ticket.split(":", 3)
        with self._lock:
            self._used = {n: e for n, e in self._used.items() if e >= current}
            if nonce in self._used:
                return None
            self._used[nonce] = int(expires_raw)
        return user_id`,
      },
    },
    {
      title: '2. Connection 与有界发送队列：让慢客户端只影响自己',
      text:
        '每个 WebSocket 只允许一个协程负责 `send_json`（Starlette 不允许并发写同一连接）。业务扇出时不直接 `await ws.send_json`，而是 `put_nowait` 到该连接的队列。队列满时丢掉最旧的一条再放入最新增量，并累加 `dropped`；这样慢客户端的积压不会无限增长，也不会阻塞采集循环。若 `dropped > max_dropped`（严格大于，默认 20；`max_queue_size < 1` 或 `max_dropped < 0` 构造时抛 `ValueError`），调用 `request_close(1008, "slow_consumer", ..., flush=False)`：只标记关闭并唤醒 sender，由 sender 丢弃积压、发送一条 `closed` 通知并关闭连接。不要在扇出路径里直接再往已满队列 `put_nowait` 收尾消息，否则会抛 `QueueFull`。控制面消息（如 ping）走 `send_control`：绕过有界队列，但与 sender 共用 `_send_lock`，避免两个协程并发写同一个 WebSocket；`pong_event` 由接收循环在收到客户端 pong 时设置。',
      code: {
        lang: 'python',
        title: 'app/connection.py',
        code: `import asyncio
import contextlib

class Connection:
    def __init__(self, id, user_id, ws, *, max_queue_size: int = 64, max_dropped: int = 20):
        if max_queue_size < 1 or max_dropped < 0:
            raise ValueError("invalid queue limits")
        self.id = id
        self.user_id = user_id
        self.ws = ws
        self.rooms: set[str] = set()
        self.queue: asyncio.Queue = asyncio.Queue(maxsize=max_queue_size)
        self.dropped = 0
        self.max_dropped = max_dropped
        self.closed = False
        self.close_code: int | None = None
        self.close_reason: str | None = None
        self.finish_message: dict | None = None
        self.close_flush = True
        self.closed_event = asyncio.Event()
        self.pong_event = asyncio.Event()      # 心跳等待客户端 pong
        self._send_lock = asyncio.Lock()       # sender 与 send_control 共用

    def offer(self, message: dict) -> bool:
        if self.closed:
            return False
        try:
            self.queue.put_nowait(message)
        except asyncio.QueueFull:
            self.queue.get_nowait()
            self.queue.task_done()
            self.dropped += 1
            self.queue.put_nowait(message)
        if self.dropped > self.max_dropped:
            self.request_close(
                1008, "slow_consumer",
                {"type": "closed", "reason": "slow_consumer"},
                flush=False,
            )
        return True

    def request_close(self, code: int, reason: str, finish_message: dict | None = None, *, flush: bool = True) -> None:
        if self.closed:
            return
        self.closed = True
        self.close_code, self.close_reason = code, reason
        self.finish_message, self.close_flush = finish_message, flush
        self.closed_event.set()

    async def send_control(self, message: dict) -> None:
        """ping 等控制消息绕过有界队列，但共用发送锁避免并发写 WebSocket。"""
        async with self._send_lock:
            await self.ws.send_json(message)

    async def _send(self, message: dict) -> None:
        async with self._send_lock:
            await self.ws.send_json(message)

    def _discard_pending(self) -> None:
        while not self.queue.empty():
            self.queue.get_nowait()
            self.queue.task_done()

    async def _finish(self) -> None:
        if self.finish_message is not None:
            with contextlib.suppress(Exception):
                await self._send(self.finish_message)
        with contextlib.suppress(Exception):
            await self.ws.close(code=self.close_code or 1000, reason=self.close_reason or "")

    async def sender(self) -> None:
        while True:
            if self.closed and not self.close_flush:
                self._discard_pending()
            else:
                try:
                    message = self.queue.get_nowait()
                except asyncio.QueueEmpty:
                    pass
                else:
                    try:
                        await self._send(message)
                    finally:
                        self.queue.task_done()
                    continue
            if self.closed:
                await self._finish()
                return
            get_task = asyncio.create_task(self.queue.get())
            close_task = asyncio.create_task(self.closed_event.wait())
            try:
                done, _ = await asyncio.wait(
                    {get_task, close_task}, return_when=asyncio.FIRST_COMPLETED
                )
            finally:
                for task in (get_task, close_task):
                    if not task.done():
                        task.cancel()
                await asyncio.gather(get_task, close_task, return_exceptions=True)
            if get_task in done:
                message = get_task.result()
                if self.closed and not self.close_flush:
                    self.queue.task_done()   # 关闭且不排空：丢弃刚取出的消息
                    continue
                try:
                    await self._send(message)
                finally:
                    self.queue.task_done()`,
      },
    },
    {
      title: '3. Room 扇出：锁只保护订阅表，不包住网络发送',
      text:
        '`Room.subscribe` / `unsubscribe` 在事件循环单线程里本来无需锁，但只要处理函数里出现 `await`，订阅表就可能在 await 期间被其他协程修改。因此用 `asyncio.Lock` 只保护“读一份订阅者快照、修改集合、追加历史”这几步；拿到快照后在锁外逐个 `offer`。任何情况下都不要在持锁时 `await ws.send_json`，否则一个卡住的连接会冻结整个房间。`Room(name, *, history_limit=300)` 的环形缓冲长度可配置（`0` 表示不留历史，只做实时推送）；`subscribe` 返回历史消息的副本，断开路径用同步的 `unsubscribe_nowait` 退订。与房间配套的 `replay_plan(history, after, current_seq)` 是纯函数，把客户端游标 `after` 换算成补发/重同步计划，便于脱离事件循环单测。',
      code: {
        lang: 'python',
        title: 'app/hub.py',
        code: `import asyncio
from collections import deque
from dataclasses import dataclass

@dataclass(frozen=True)
class ReplayPlan:
    action: str          # "replay" | "resync"
    messages: tuple = ()
    reason: str | None = None

def replay_plan(history, after: int, current_seq: int) -> ReplayPlan:
    items = list(history)
    if after < 0:
        return ReplayPlan("resync", reason="cursor_too_old")
    if after > current_seq:
        return ReplayPlan("resync", reason="cursor_ahead")
    if after == current_seq:
        return ReplayPlan("replay", ())
    if not items:
        return ReplayPlan("resync", reason="cursor_too_old")
    if after < int(items[0]["seq"]) - 1:
        return ReplayPlan("resync", reason="cursor_too_old")
    missed = tuple(dict(item) for item in items if int(item["seq"]) > after)
    return ReplayPlan("replay", missed)

class Room:
    def __init__(self, name: str, *, history_limit: int = 300):
        if history_limit < 0:
            raise ValueError("history_limit must be >= 0")
        self.name = name
        self.seq = 0
        self.history: deque = deque(maxlen=history_limit)
        self.subscribers: dict[str, "Connection"] = {}
        self.lock = asyncio.Lock()

    def subscriber_count(self) -> int:
        return len(self.subscribers)

    async def publish(self, window: dict) -> int:
        async with self.lock:
            self.seq += 1
            message = {**window, "type": "metric", "room": self.name, "seq": self.seq}
            self.history.append(message)
            targets = list(self.subscribers.values())
        for conn in targets:          # 锁已释放；offer 是同步操作，不做网络 await
            conn.offer(message)
        return self.seq

    async def subscribe(self, conn) -> list[dict]:
        async with self.lock:
            self.subscribers[conn.id] = conn
            conn.rooms.add(self.name)
            return [dict(item) for item in self.history]

    async def unsubscribe(self, conn) -> None:
        async with self.lock:
            self.subscribers.pop(conn.id, None)
            conn.rooms.discard(self.name)

    def unsubscribe_nowait(self, conn) -> None:
        """断开/取消路径同步退订；锁内临界区没有 await，不会撕裂内存状态。"""
        self.subscribers.pop(conn.id, None)
        conn.rooms.discard(self.name)`,
      },
    },
    {
      title: '4. 心跳与半开连接检测',
      text:
        'TCP 连接在没有数据时可能早已断开而服务端毫无察觉。服务端每 15 秒发一次 `{"type": "ping", "ts": ...}`，并要求客户端在 10 秒内回 `pong`；连续两次未响应（`max_misses=2`）才判定半开并关闭连接，单次超时只累计 miss、继续下一轮，避免一次抖动误杀空闲连接。也可使用 WebSocket 协议级 ping 帧，但浏览器端无法主动发送协议 ping，所以应用层心跳更通用。心跳走 `send_control` 绕过有界队列，但与 sender 共用发送锁，且不能把 ping 塞进队列被指标增量挤掉；发送 ping 本身失败时直接请求关闭（`heartbeat_send_failed`）。`heartbeat_loop` 的关键字参数全部可注入，测试里用毫秒级间隔驱动，不依赖真实长 sleep。',
      code: {
        lang: 'python',
        title: 'app/heartbeat.py',
        code: `import asyncio
import time

class HeartbeatTracker:
    def __init__(self, timeout: float = 10.0, max_misses: int = 2):
        if timeout <= 0:
            raise ValueError("timeout must be positive")
        if isinstance(max_misses, bool) or not isinstance(max_misses, int) or max_misses < 1:
            raise ValueError("max_misses must be a positive integer")
        self.timeout = float(timeout)
        self.max_misses = max_misses
        self.misses = 0
        self.pending = False

    def ping_sent(self) -> None:
        self.pending = True

    def pong_received(self) -> bool:
        if not self.pending:
            return False          # 迟到或多余的 pong 不算数
        self.pending = False
        self.misses = 0
        return True

    def record_timeout(self) -> bool:
        if self.pending:
            self.pending = False
            self.misses += 1
        return self.misses >= self.max_misses

async def heartbeat_loop(
    conn,
    *,
    interval: float = 15.0,
    timeout: float = 10.0,
    max_misses: int = 2,
    clock=time.monotonic,
    wall_clock=time.time,
) -> None:
    tracker = HeartbeatTracker(timeout=timeout, max_misses=max_misses)
    while not conn.closed:
        try:
            await asyncio.wait_for(conn.closed_event.wait(), timeout=interval)
            return                # 等待期间连接已关闭，及时退出
        except TimeoutError:
            pass
        if conn.closed:
            return
        conn.pong_event.clear()
        tracker.ping_sent()
        try:
            await conn.send_control({"type": "ping", "ts": wall_clock()})
        except Exception:
            conn.request_close(1001, "heartbeat_send_failed", None)
            return
        try:
            await asyncio.wait_for(conn.pong_event.wait(), timeout=timeout)
        except TimeoutError:
            if tracker.record_timeout():
                conn.request_close(
                    1001, "heartbeat_timeout",
                    {"type": "closed", "reason": "heartbeat_timeout"},
                )
                return
            continue
        if conn.closed:
            return
        tracker.pong_received()`,
      },
    },
    {
      title: '5. 滑动窗口聚合：用单调时钟计算每秒指标',
      text:
        '采集器为每个 (room, route) 维护一个按秒分桶的滑动窗口计数，用 `time.monotonic()` 而不是墙钟时间，避免 NTP 校时让窗口倒退。按需调用 `snapshot` 产出不可变 `MetricWindow`；p95 只能统计“仍在时间窗口内、且最多最近 `max_samples` 个”的耗时样本，不能用一个单独的 `deque(maxlen=512)` 存耗时，否则窗口外的旧样本被新样本挤掉之前仍会混进 p95。事件时间戳严格早于 `now - max_duration` 才淘汰（恰好等于截止时间保留）；升序下标为 `min(len - 1, int(len * 0.95))`，空窗口 p95 为 `0.0`。纯计算函数要能脱离事件循环单测，并对非法的窗口时长、样本数与负耗时报 `ValueError`。',
      code: {
        lang: 'python',
        title: 'app/aggregate.py',
        code: `from collections import deque
from dataclasses import dataclass

@dataclass(frozen=True)
class MetricWindow:
    route: str
    count: int
    error_count: int
    p95_ms: float
    seq: int = 0
    room: str = ""
    window_start: float = 0.0

class RouteWindow:
    def __init__(self, max_duration_seconds: float = 60.0, max_samples: int = 512):
        if isinstance(max_duration_seconds, bool) or max_duration_seconds <= 0:
            raise ValueError("max_duration_seconds must be positive")
        if isinstance(max_samples, bool) or not isinstance(max_samples, int) or max_samples < 1:
            raise ValueError("max_samples must be a positive integer")
        self.max_duration = float(max_duration_seconds)
        self.max_samples = max_samples
        self.events: deque[tuple[float, bool, float]] = deque()

    def record(self, now: float, failed: bool, duration_ms: float) -> None:
        if duration_ms < 0:
            raise ValueError("duration_ms must be non-negative")
        self.events.append((float(now), bool(failed), float(duration_ms)))
        self._evict(float(now))

    def _evict(self, now: float) -> None:
        cutoff = now - self.max_duration
        while self.events and self.events[0][0] < cutoff:   # 恰好等于截止时间的保留
            self.events.popleft()

    def snapshot(
        self, route: str, now: float, *, seq: int = 0, room: str = "", window_start: float = 0.0
    ) -> MetricWindow:
        self._evict(float(now))
        count = len(self.events)
        error_count = sum(1 for _, failed, _ in self.events if failed)
        if count == 0:
            p95 = 0.0
        else:
            recent = list(self.events)[-self.max_samples :]
            ordered = sorted(duration_ms for _, _, duration_ms in recent)
            p95 = ordered[min(len(ordered) - 1, int(len(ordered) * 0.95))]
        return MetricWindow(
            route=route, count=count, error_count=error_count, p95_ms=p95,
            seq=seq, room=room, window_start=window_start,
        )`,
      },
    },
    {
      title: '6. 断线重连：游标补发与全量快照退化',
      text:
        '客户端在 URL 里带 `room` 与可选的 `after`（上次收到的最大 seq）。握手前先处理停机（`stopping` 时关闭 1013，且不消费票据）并一次性消费票据（无效/过期/重放关闭 4401），再 `accept()`。服务端先发 `hello`（包含当前 seq），再用纯函数 `replay_plan(history, after, current_seq)` 决定补发还是 `resync`：`after > current_seq` 是 `cursor_ahead`，`after == current_seq` 返回空补发，历史为空但 `after < current_seq` 或 `after < history[0]["seq"] - 1` 是 `cursor_too_old`，其余情况补发所有 `seq > after` 的历史副本。补发历史必须在启动 sender 之前直接写回，避免和 sender 并发写同一个 WebSocket；启动 sender 与心跳后，接收循环只把 `{"type": "pong"}` 转成 `conn.pong_event.set()`。断线清理用同步的 `cleanup_nowait`（取消 sender、退订并移除连接），不要在 `finally` 里 `await`（TestClient 关闭连接时会立刻取消 endpoint 任务）。',
      code: {
        lang: 'python',
        title: 'app/routes_ws.py',
        code: `import asyncio
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from .heartbeat import heartbeat_loop
from .hub import replay_plan

router = APIRouter()

@router.websocket("/ws/metrics")
async def metrics_socket(
    ws: WebSocket,
    room: str = Query(min_length=1, max_length=40),
    after: int | None = Query(default=None, ge=0),
    ticket: str = Query(min_length=10),
):
    hub = ws.app.state.hub
    if hub.stopping:
        await ws.close(code=1013, reason="server shutting down")
        return
    user_id = hub.tickets.consume(ticket)   # 锁内校验签名/过期并作废 nonce
    if user_id is None:
        await ws.close(code=4401, reason="invalid ticket")
        return
    await ws.accept()
    conn = None
    heartbeat_task = None
    try:
        conn = hub.register(user_id, ws)
        room_obj = hub.get_room(room)
        history = await room_obj.subscribe(conn)
        await ws.send_json({"type": "hello", "room": room_obj.name, "seq": room_obj.seq})
        if after is not None:
            plan = replay_plan(history, after, room_obj.seq)
            if plan.action == "resync":
                await ws.send_json({"type": "resync", "reason": plan.reason})
            else:
                for item in plan.messages:
                    await ws.send_json(item)
        hub.start_sender(conn)
        heartbeat_task = asyncio.create_task(heartbeat_loop(conn))
        while True:
            try:
                message = await ws.receive_json()
            except (WebSocketDisconnect, ValueError):
                break
            if isinstance(message, dict) and message.get("type") == "pong":
                conn.pong_event.set()
    except (WebSocketDisconnect, RuntimeError):
        pass
    finally:
        if heartbeat_task is not None and not heartbeat_task.done():
            heartbeat_task.cancel()
        if conn is not None:
            hub.cleanup_nowait(conn)   # 同步取消 sender、退订并移除连接`,
      },
    },
    {
      title: '7. 优雅停机与测试：TaskGroup 收尾、等待队列排空',
      text:
        'lifespan 的关闭阶段必须按顺序：先设置 `hub.stopping` 让新连接被拒、停止采集任务，再向所有连接发送 `{"type": "shutdown"}` 并 `await asyncio.sleep(grace)` 让 sender 把队列排空，最后取消剩余任务并关闭 WebSocket。测试里用 `TestClient.websocket_connect` 验证订阅、补发与慢消费者断开；纯逻辑部分用假时钟和确定性序列，不依赖真实 sleep。慢消费者默认阈值是 20 次丢弃，边界测试里显式传 `max_dropped=1` 精确触发关闭，而不是期待默认配置下几次丢弃就断开。下面的示例用 `asyncio.run(...)` 驱动协程，不需要 `pytest-asyncio` 或 `anyio` 插件。',
      code: {
        lang: 'python',
        title: 'tests/test_hub.py',
        code: `import asyncio
from app.connection import Connection
from app.hub import Room

class FakeWS:
    def __init__(self):
        self.sent = []
        self.close_calls = []

    async def send_json(self, message):
        self.sent.append(message)

    async def close(self, code=1000, reason=""):
        self.close_calls.append((code, reason))

def test_publish_fans_out_with_monotonic_seq():
    async def scenario():
        room = Room("payments")
        fast = Connection("c1", "u1", FakeWS())
        slow = Connection("c2", "u2", FakeWS())
        await room.subscribe(fast)
        await room.subscribe(slow)
        seq1 = await room.publish({"route": "/pay", "count": 3})
        seq2 = await room.publish({"route": "/pay", "count": 5})
        assert (seq1, seq2) == (1, 2)
        assert fast.queue.qsize() == 2
        assert room.history[-1]["room"] == "payments"

    asyncio.run(scenario())

def test_slow_consumer_drops_oldest_and_marks_closed():
    async def scenario():
        ws = FakeWS()
        conn = Connection("c1", "u1", ws, max_queue_size=2, max_dropped=1)
        for seq in range(1, 5):
            conn.offer({"seq": seq})
        assert conn.dropped == 2          # 第 3、4 次 offer 各丢一条最旧消息
        assert conn.closed is True        # dropped=2 严格大于 max_dropped=1
        assert conn.close_code == 1008
        assert conn.finish_message == {"type": "closed", "reason": "slow_consumer"}

        # sender 丢弃积压队列，只发送 closed 通知并关闭 WebSocket
        await asyncio.wait_for(conn.sender(), timeout=1.0)
        assert ws.sent == [{"type": "closed", "reason": "slow_consumer"}]
        assert ws.close_calls == [(1008, "slow_consumer")]

    asyncio.run(scenario())`,
      },
    },
  ],
  checklist: [
    'WebSocket 鉴权使用短时一次性签名票据，校验失败用 4401 关闭且不泄露原因细节',
    '每个连接只有一个 sender 协程写 WebSocket，业务扇出只向有界队列 put_nowait；控制面消息走 send_control 并与 sender 共用发送锁',
    '队列满时丢弃最旧增量并累加 dropped；超过阈值主动关闭慢客户端而不影响同房间其他人',
    'Room 的锁只保护订阅表与历史缓冲，锁内没有任何网络 await',
    '心跳与 pong 超时检测能清理半开连接，且心跳消息不经过指标队列',
    '聚合使用 time.monotonic() 分桶，p95 使用有界样本，纯函数可独立单测',
    '重连携带 after 游标能补发缓冲内的缺失窗口；游标过旧或超前时明确返回 resync',
    'SIGTERM 后停止新连接与采集，通知客户端 shutdown 并在宽限期内排空队列',
  ],
  pitfalls: [
    '在广播循环里直接 await ws.send_json，一个网络卡住的客户端让整个房间的推送停摆',
    '把长期 JWT 放进 WebSocket 查询串，token 进入访问日志与浏览器历史',
    '无界 asyncio.Queue，慢客户端导致内存持续上涨直到进程 OOM',
    '持有房间锁时做网络发送或查询数据库，其他订阅者全部排队等待',
    '用 time.time() 计算窗口，系统校时后出现负时间窗口或计数错乱',
    '只靠 TCP 连接状态判断在线，不设心跳，半开连接长期占用房间与队列',
    '重连不设游标直接重发历史，客户端出现重复计数；游标太旧时不告知全量重建',
  ],
  extensions: [
    '用 Redis Pub/Sub 或 Streams 在多个应用实例间扇出房间消息，并比较本地与分布式游标的差异',
    '增加房间级权限：公开房间任意登录用户可订阅，私有房间需 owner 授权票据',
    '支持客户端上行消息（如切换关注的路由集合），对频繁消息做 100ms 节流合并',
    '接入 Prometheus 指标：在线连接数、每连接队列长度、dropped 总数、推送延迟直方图',
    '用 k6 WebSocket 场景压测 1000 个并发连接与 10% 慢消费者，记录内存和 P95 延迟',
  ],
}
