"""PulseBoard FastAPI 应用：票据接口、发布接口与 WebSocket 指标推送。"""

from __future__ import annotations

import asyncio
import contextlib
import secrets
from contextlib import asynccontextmanager
from typing import Any

from fastapi import (
    Depends,
    FastAPI,
    Header,
    HTTPException,
    Path,
    Query,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from pydantic import BaseModel, Field

from .connection import Connection, heartbeat_loop
from .hub import MetricHub, replay_plan


class MetricIn(BaseModel):
    route: str = Field(min_length=1, max_length=200)
    count: int = Field(ge=0)
    error_count: int = Field(ge=0)
    p95_ms: float = Field(ge=0)


def _clean_user_id(raw: str) -> str:
    user_id = raw.strip()
    if (
        not user_id
        or len(user_id) > 64
        or ":" in user_id
        or any(ord(ch) < 32 or ord(ch) == 127 for ch in user_id)
    ):
        raise HTTPException(422, "invalid user id")
    return user_id


def create_app(
    *,
    secret: str | None = None,
    history_limit: int = 300,
    queue_size: int = 64,
    max_dropped: int = 20,
    ticket_ttl: int = 30,
    shutdown_grace: float = 0.5,
    heartbeat_interval: float = 15.0,
    heartbeat_timeout: float = 10.0,
    heartbeat_max_misses: int = 2,
) -> FastAPI:
    hub = MetricHub(
        secret=secret or secrets.token_urlsafe(32),
        history_limit=history_limit,
        queue_size=queue_size,
        max_dropped=max_dropped,
        ticket_ttl=ticket_ttl,
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.hub = hub
        try:
            yield
        finally:
            await hub.shutdown(grace=shutdown_grace)

    app = FastAPI(title="PulseBoard", lifespan=lifespan)
    app.state.hub = hub

    def get_user_id(x_user_id: str = Header(alias="X-User-Id")) -> str:
        return _clean_user_id(x_user_id)

    @app.post("/tickets")
    def create_ticket(user_id: str = Depends(get_user_id)) -> dict[str, Any]:
        ticket = hub.tickets.issue(user_id)
        return {"ticket": ticket, "expires_in": hub.tickets.ttl, "user_id": user_id}

    @app.post("/rooms/{room}/publish")
    async def publish_metric(
        payload: MetricIn,
        room: str = Path(min_length=1, max_length=40),
    ) -> dict[str, int]:
        if hub.stopping:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "hub is shutting down")
        try:
            seq = await hub.publish(
                room,
                {
                    "route": payload.route,
                    "count": payload.count,
                    "error_count": payload.error_count,
                    "p95_ms": payload.p95_ms,
                },
            )
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
        return {"seq": seq}

    @app.websocket("/ws/metrics")
    async def metrics_socket(
        ws: WebSocket,
        room: str = Query(min_length=1, max_length=40),
        ticket: str = Query(min_length=10),
        after: int | None = Query(default=None, ge=0),
    ) -> None:
        if hub.stopping:
            await ws.close(code=1013, reason="server shutting down")
            return
        user_id = hub.tickets.consume(ticket)
        if user_id is None:
            await ws.close(code=4401, reason="invalid ticket")
            return

        await ws.accept()
        conn: Connection | None = None
        heartbeat_task: asyncio.Task[None] | None = None
        try:
            conn = hub.register(user_id, ws)
            room_obj = hub.get_room(room)
            history = await room_obj.subscribe(conn)
            # hello 与补发在 sender 启动前直接写出，避免并发写同一个 WebSocket
            await ws.send_json({"type": "hello", "room": room_obj.name, "seq": room_obj.seq})
            if after is not None:
                plan = replay_plan(history, after, room_obj.seq)
                if plan.action == "resync":
                    await ws.send_json({"type": "resync", "reason": plan.reason})
                else:
                    for item in plan.messages:
                        await ws.send_json(item)
            hub.start_sender(conn)
            heartbeat_task = asyncio.create_task(
                heartbeat_loop(
                    conn,
                    interval=heartbeat_interval,
                    timeout=heartbeat_timeout,
                    max_misses=heartbeat_max_misses,
                ),
                name=f"pulseboard-heartbeat-{conn.id}",
            )
            heartbeat_task.add_done_callback(hub._consume_task_result)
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
            # 取消与清理都必须是同步操作：断线/被取消的路径上不能再有 await 检查点
            if heartbeat_task is not None and not heartbeat_task.done():
                heartbeat_task.cancel()
            if conn is not None:
                hub.cleanup_nowait(conn)

    return app
