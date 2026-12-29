"""Connection 发送侧状态、有界队列背压、心跳状态机与心跳循环。"""

from __future__ import annotations

import asyncio
import contextlib
import time
from typing import Any, Awaitable, Callable


class Connection:
    """单个 WebSocket 连接的发送侧封装。

    - 业务方只调用 `offer()`（同步、永不阻塞）；队列满时丢弃最旧一条再放最新；
    - 只有 `sender()` 负责出队与发送；
    - 关闭统一走 `request_close()`：sender 退出等待，按 `flush` 决定先排空还是丢弃
      队列，然后发送 `finish_message` 并调用 `ws.close(code, reason)`。
    """

    def __init__(
        self,
        id: str,
        user_id: str,
        ws: Any,
        *,
        max_queue_size: int = 64,
        max_dropped: int = 20,
    ) -> None:
        if max_queue_size < 1:
            raise ValueError("max_queue_size must be >= 1")
        if max_dropped < 0:
            raise ValueError("max_dropped must be >= 0")
        self.id = id
        self.user_id = user_id
        self.ws = ws
        self.rooms: set[str] = set()
        self.queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=max_queue_size)
        self.dropped = 0
        self.max_dropped = max_dropped
        self.closed = False
        self.close_code: int | None = None
        self.close_reason: str | None = None
        self.finish_message: dict[str, Any] | None = None
        self.close_flush = True
        self.closed_event = asyncio.Event()
        self.pong_event = asyncio.Event()
        self._send_lock = asyncio.Lock()

    def offer(self, message: dict[str, Any]) -> bool:
        """尝试把消息放进发送队列；连接已关闭返回 False。"""
        if self.closed:
            return False
        try:
            self.queue.put_nowait(message)
        except asyncio.QueueFull:
            try:
                self.queue.get_nowait()
                self.queue.task_done()
            except asyncio.QueueEmpty:  # pragma: no cover - 单线程事件循环下不会发生
                pass
            self.dropped += 1
            self.queue.put_nowait(message)
        if self.dropped > self.max_dropped:
            self.request_close(
                1008,
                "slow_consumer",
                {"type": "closed", "reason": "slow_consumer"},
                flush=False,
            )
        return True

    def request_close(
        self,
        code: int,
        reason: str,
        finish_message: dict[str, Any] | None = None,
        *,
        flush: bool = True,
    ) -> None:
        """请求关闭连接（幂等）；真正发送收尾消息与 close 帧由 sender 完成。"""
        if self.closed:
            return
        self.closed = True
        self.close_code = code
        self.close_reason = reason
        self.finish_message = finish_message
        self.close_flush = flush
        self.closed_event.set()

    async def send_control(self, message: dict[str, Any]) -> None:
        """控制面消息（如 ping）绕过有界队列，但共用发送锁避免并发写 WebSocket。"""
        async with self._send_lock:
            await self.ws.send_json(message)

    async def _send(self, message: dict[str, Any]) -> None:
        async with self._send_lock:
            await self.ws.send_json(message)

    def _discard_pending(self) -> None:
        while True:
            try:
                self.queue.get_nowait()
            except asyncio.QueueEmpty:
                break
            else:
                self.queue.task_done()

    async def _finish(self) -> None:
        if self.finish_message is not None:
            with contextlib.suppress(Exception):
                await self._send(self.finish_message)
        with contextlib.suppress(Exception):
            await self.ws.close(
                code=self.close_code if self.close_code is not None else 1000,
                reason=self.close_reason or "",
            )

    async def _wait_for_work(self) -> tuple[bool, Any]:
        """队列为空且未关闭时等待“新消息”或“关闭信号”先发生。"""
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
        return (get_task in done), (get_task.result() if get_task in done else None)

    async def sender(self) -> None:
        """唯一写业务消息的协程：正常出队发送；关闭时排空/丢弃队列并收尾。"""
        try:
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

                has_message, message = await self._wait_for_work()
                if has_message:
                    if self.closed and not self.close_flush:
                        self.queue.task_done()
                        continue
                    try:
                        await self._send(message)
                    finally:
                        self.queue.task_done()
        except asyncio.CancelledError:
            raise


class HeartbeatTracker:
    """协议无关的心跳状态机：连续超时 `max_misses` 次才判定半开连接。"""

    def __init__(self, timeout: float = 10.0, max_misses: int = 2) -> None:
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
        """合法 pong：仅当正在等待 pong 时有效，并清零连续 miss 计数。"""
        if not self.pending:
            return False
        self.pending = False
        self.misses = 0
        return True

    def record_timeout(self) -> bool:
        """记一次等待 pong 超时；返回 True 表示达到阈值、应关闭连接。"""
        if self.pending:
            self.pending = False
            self.misses += 1
        return self.misses >= self.max_misses


async def heartbeat_loop(
    conn: Connection,
    *,
    interval: float = 15.0,
    timeout: float = 10.0,
    max_misses: int = 2,
    clock: Callable[[], float] = time.monotonic,
    wall_clock: Callable[[], float] = time.time,
) -> None:
    """每 `interval` 秒发一次应用层 ping，等待客户端回 pong（不经过指标队列）。

    客户端回 `{"type": "pong"}` 时由接收循环设置 `conn.pong_event`。
    连续 `max_misses` 次超时才关闭连接，单次抖动不会误杀空闲连接。
    """
    tracker = HeartbeatTracker(timeout=timeout, max_misses=max_misses)
    while not conn.closed:
        try:
            await asyncio.wait_for(conn.closed_event.wait(), timeout=interval)
            return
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
                    1001,
                    "heartbeat_timeout",
                    {"type": "closed", "reason": "heartbeat_timeout"},
                )
                return
            continue
        if conn.closed:
            return
        tracker.pong_received()
