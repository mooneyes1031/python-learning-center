"""Room 扇出、历史补发计划、MetricHub 与优雅停机。"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import secrets
from collections import deque
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from .connection import Connection
from .tickets import TicketStore

logger = logging.getLogger("pulseboard.hub")
if not logger.handlers:
    logger.addHandler(logging.NullHandler())


@dataclass(frozen=True)
class ReplayPlan:
    action: str  # "replay" | "resync"
    messages: tuple[dict[str, Any], ...] = ()
    reason: str | None = None


def replay_plan(
    history: Iterable[Mapping[str, Any]],
    after: int,
    current_seq: int,
) -> ReplayPlan:
    """根据客户端游标 `after` 与当前历史决定补发或 resync。

    - after > current_seq：客户端游标超前（服务端重启或数据异常）→ resync(cursor_ahead)
    - after == current_seq：不欠任何消息 → 空补发
    - 历史为空但 after < current_seq：中间窗口已被淘汰 → resync(cursor_too_old)
    - after < 历史首条 seq - 1：缺少 after+1 → resync(cursor_too_old)
    - 否则：补发所有 seq > after 的历史消息
    """
    items = list(history)
    if after < 0:
        return ReplayPlan("resync", reason="cursor_too_old")
    if after > current_seq:
        return ReplayPlan("resync", reason="cursor_ahead")
    if after == current_seq:
        return ReplayPlan("replay", ())
    if not items:
        return ReplayPlan("resync", reason="cursor_too_old")
    first_seq = int(items[0]["seq"])
    if after < first_seq - 1:
        return ReplayPlan("resync", reason="cursor_too_old")
    missed = tuple(dict(item) for item in items if int(item["seq"]) > after)
    return ReplayPlan("replay", missed)


class Room:
    """一个指标房间：单调 seq、环形历史缓冲与订阅表，锁只保护内存状态。"""

    def __init__(self, name: str, *, history_limit: int = 300) -> None:
        if history_limit < 0:
            raise ValueError("history_limit must be >= 0")
        self.name = name
        self.seq = 0
        self.history: deque[dict[str, Any]] = deque(maxlen=history_limit)
        self.subscribers: dict[str, Connection] = {}
        self.lock = asyncio.Lock()

    def subscriber_count(self) -> int:
        return len(self.subscribers)

    async def publish(self, window: Mapping[str, Any]) -> int:
        async with self.lock:
            self.seq += 1
            message = {**window, "type": "metric", "room": self.name, "seq": self.seq}
            self.history.append(message)
            targets = list(self.subscribers.values())
        # 锁已释放：扇出只是同步 offer（put_nowait），不做任何网络 await
        for conn in targets:
            conn.offer(message)
        return self.seq

    async def subscribe(self, conn: Connection) -> list[dict[str, Any]]:
        async with self.lock:
            self.subscribers[conn.id] = conn
            conn.rooms.add(self.name)
            return [dict(item) for item in self.history]

    async def unsubscribe(self, conn: Connection) -> None:
        async with self.lock:
            self.subscribers.pop(conn.id, None)
            conn.rooms.discard(self.name)

    def unsubscribe_nowait(self, conn: Connection) -> None:
        """同步退订（用于 endpoint 取消/断开路径，不经过 await 检查点）。

        Room 的锁内临界区没有任何 await，单线程事件循环里不存在“持锁中被抢占”的
        情况；因此同步清理与异步 publish/subscribe 交错执行也不会破坏内存状态。
        """
        self.subscribers.pop(conn.id, None)
        conn.rooms.discard(self.name)


class MetricHub:
    """房间表 + 票据仓库 + 连接注册表，供 FastAPI lifespan 管理。"""

    def __init__(
        self,
        *,
        secret: str | None = None,
        history_limit: int = 300,
        queue_size: int = 64,
        max_dropped: int = 20,
        ticket_ttl: int = 30,
    ) -> None:
        if history_limit < 0:
            raise ValueError("history_limit must be >= 0")
        self.secret = secret or secrets.token_urlsafe(32)
        self.history_limit = history_limit
        self.queue_size = queue_size
        self.max_dropped = max_dropped
        self.rooms: dict[str, Room] = {}
        self.tickets = TicketStore(self.secret, ttl=ticket_ttl)
        self.connections: dict[str, Connection] = {}
        self.stopping = False
        self._next_conn = 0
        self._senders: dict[str, asyncio.Task[None]] = {}

    def get_room(self, name: str) -> Room:
        if not isinstance(name, str):
            raise ValueError("invalid room")
        cleaned = name.strip()
        if (
            not cleaned
            or len(cleaned) > 40
            or any(ord(ch) < 32 or ord(ch) == 127 for ch in cleaned)
        ):
            raise ValueError("invalid room")
        room = self.rooms.get(cleaned)
        if room is None:
            room = Room(cleaned, history_limit=self.history_limit)
            self.rooms[cleaned] = room
        return room

    def next_conn_id(self) -> str:
        self._next_conn += 1
        return f"c{self._next_conn}"

    def register(
        self,
        user_id: str,
        ws: Any,
        *,
        max_dropped: int | None = None,
    ) -> Connection:
        conn = Connection(
            self.next_conn_id(),
            user_id,
            ws,
            max_queue_size=self.queue_size,
            max_dropped=self.max_dropped if max_dropped is None else max_dropped,
        )
        self.connections[conn.id] = conn
        return conn

    @staticmethod
    def _consume_task_result(task: asyncio.Task[None]) -> None:
        """后台任务结束后取走异常，避免 asyncio 报 “exception was never retrieved”。"""
        if task.cancelled():
            return
        exc = task.exception()
        if exc is not None:
            logger.debug("background task ended with %r", exc, exc_info=exc)

    def start_sender(self, conn: Connection) -> asyncio.Task[None]:
        task = asyncio.create_task(conn.sender(), name=f"pulseboard-sender-{conn.id}")
        task.add_done_callback(self._consume_task_result)
        self._senders[conn.id] = task
        return task

    async def publish(self, room: str, window: Mapping[str, Any]) -> int:
        if self.stopping:
            raise RuntimeError("hub is stopping")
        return await self.get_room(room).publish(window)

    async def cleanup(self, conn: Connection) -> None:
        """连接断开后的收尾：取消 sender、退订所有房间、从注册表移除。"""
        task = self._senders.pop(conn.id, None)
        if task is not None and task is not asyncio.current_task() and not task.done():
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)
        for room_name in list(conn.rooms):
            room = self.rooms.get(room_name)
            if room is not None:
                await room.unsubscribe(conn)
        conn.rooms.clear()
        self.connections.pop(conn.id, None)
        if not conn.closed:
            conn.request_close(1000, "disconnected", None)

    def cleanup_nowait(self, conn: Connection) -> asyncio.Task[None] | None:
        """同步版清理：取消 sender、退订、移除连接，全程不 await。

        WebSocket endpoint 在收到断开或被取消时必须在同一轮事件循环内收尾；
        若此时还有 await，测试/服务器的取消信号会在 await 处再次打断清理。
        """
        task = self._senders.pop(conn.id, None)
        if task is not None and task is not asyncio.current_task() and not task.done():
            task.cancel()
        for room_name in list(conn.rooms):
            room = self.rooms.get(room_name)
            if room is not None:
                room.unsubscribe_nowait(conn)
        conn.rooms.clear()
        self.connections.pop(conn.id, None)
        if not conn.closed:
            conn.request_close(1000, "disconnected", None)
        return task

    async def shutdown(self, grace: float = 0.5) -> None:
        """优雅停机：拒绝新发布，通知所有连接 shutdown，宽限期内排空，超时强制关闭。"""
        if grace < 0:
            raise ValueError("grace must be >= 0")
        self.stopping = True

        pairs: list[tuple[Connection, asyncio.Task[None]]] = []
        without_sender: list[Connection] = []
        for conn in list(self.connections.values()):
            conn.request_close(1001, "server_shutdown", {"type": "shutdown"})
            task = self._senders.get(conn.id)
            if task is not None and not task.done():
                pairs.append((conn, task))
            elif task is None:
                without_sender.append(conn)

        if pairs:
            await asyncio.wait(
                [task for _, task in pairs], timeout=grace
            )
        for conn, task in pairs:
            if task.done():
                # 正常收尾的 sender 自己已经调用 ws.close；吞掉异常避免停机被单连接拖垮
                if not task.cancelled():
                    with contextlib.suppress(Exception):
                        task.result()
                continue
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)
            await self._force_close(conn)
        for conn in without_sender:
            await self._force_close(conn)

    async def _force_close(self, conn: Connection) -> None:
        with contextlib.suppress(Exception):
            await conn.ws.close(code=1001, reason="server_shutdown")
