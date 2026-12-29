"""PulseBoard FastAPI 验收：票据/发布接口、WebSocket 握手、补发与 resync。"""

from __future__ import annotations

import time

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from pulseboard import create_app, verify_ticket

SECRET = "test-secret"
PAYLOAD = {"route": "/pay", "count": 3, "error_count": 1, "p95_ms": 12.5}


def issue(client: TestClient, user_id: str = "alice") -> str:
    response = client.post("/tickets", headers={"X-User-Id": user_id})
    assert response.status_code == 200
    return response.json()["ticket"]


def test_ticket_and_publish_endpoints_validate_input() -> None:
    app = create_app(secret=SECRET)
    with TestClient(app) as client:
        assert client.post("/tickets").status_code == 422
        assert client.post("/tickets", headers={"X-User-Id": "   "}).status_code == 422
        assert client.post("/tickets", headers={"X-User-Id": "bad:id"}).status_code == 422
        assert client.post("/tickets", headers={"X-User-Id": "x" * 65}).status_code == 422

        got = client.post("/tickets", headers={"X-User-Id": " alice "})
        assert got.status_code == 200
        body = got.json()
        assert body["user_id"] == "alice"
        assert body["expires_in"] == 30
        assert verify_ticket(SECRET, body["ticket"]) == "alice"

        bad_payloads = [
            {"route": "/pay", "count": -1, "error_count": 0, "p95_ms": 0},
            {"route": "/pay", "count": 1, "error_count": -1, "p95_ms": 0},
            {"route": "/pay", "count": 1, "error_count": 0, "p95_ms": -0.5},
            {"route": "", "count": 1, "error_count": 0, "p95_ms": 0},
            {"count": 1, "error_count": 0, "p95_ms": 0},
        ]
        for payload in bad_payloads:
            assert client.post("/rooms/payments/publish", json=payload).status_code == 422

        assert client.post("/rooms/" + "x" * 41 + "/publish", json=PAYLOAD).status_code == 422
        assert client.post("/rooms/payments/publish", json=PAYLOAD).json() == {"seq": 1}
        assert client.post("/rooms/payments/publish", json=PAYLOAD).json() == {"seq": 2}

        room = app.state.hub.get_room("payments")
        assert room.seq == 2
        assert [m["seq"] for m in room.history] == [1, 2]
        assert room.history[0]["route"] == "/pay"
        assert room.subscriber_count() == 0

        # ttl 可配置：create_app(ticket_ttl=60) 的票据有效期为 60 秒
    app2 = create_app(secret=SECRET, ticket_ttl=60)
    with TestClient(app2) as client:
        assert client.post("/tickets", headers={"X-User-Id": "bob"}).json()["expires_in"] == 60


def test_ws_rejects_reused_expired_and_invalid_tickets_with_4401() -> None:
    app = create_app(secret=SECRET)
    with TestClient(app) as client:
        ticket = issue(client)
        with client.websocket_connect(f"/ws/metrics?room=payments&ticket={ticket}") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "payments", "seq": 0}

        # 一次性票据：第二次握手被 4401 拒绝
        with pytest.raises(WebSocketDisconnect) as exc_info:
            with client.websocket_connect(f"/ws/metrics?room=payments&ticket={ticket}"):
                pass
        assert exc_info.value.code == 4401

        # 过期票据：用签发接口的 now 参数构造一张已过期但签名正确的票据
        expired = app.state.hub.tickets.issue("alice", now=int(time.time()) - 100)
        with pytest.raises(WebSocketDisconnect) as exc_info:
            with client.websocket_connect(f"/ws/metrics?room=payments&ticket={expired}"):
                pass
        assert exc_info.value.code == 4401

        # 篡改签名、未知票据、换密钥签发的票据
        tampered = ticket[:-1] + ("0" if ticket[-1] != "0" else "1")
        with TestClient(create_app(secret="another-secret")) as other_client:
            foreign = issue(other_client, "mallory")
        for bad_ticket in (tampered, "not-a-valid-ticket", "x" * 20, foreign):
            with pytest.raises(WebSocketDisconnect) as exc_info:
                with client.websocket_connect(f"/ws/metrics?room=payments&ticket={bad_ticket}"):
                    pass
            assert exc_info.value.code == 4401

        # 被拒的握手不会留下连接或订阅
        hub = app.state.hub
        assert hub.connections == {}
        assert hub.get_room("payments").subscriber_count() == 0


def test_ws_pushes_metrics_and_replays_missed_windows_by_cursor() -> None:
    app = create_app(secret=SECRET)
    with TestClient(app) as client:
        for _ in range(3):
            assert client.post("/rooms/payments/publish", json=PAYLOAD).status_code == 200

        # 不带上 after：只收 hello 与后续实时消息
        t1 = issue(client, "alice")
        with client.websocket_connect(f"/ws/metrics?room=payments&ticket={t1}") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "payments", "seq": 3}
            assert client.post("/rooms/payments/publish", json={**PAYLOAD, "count": 4}).json() == {"seq": 4}
            live = ws.receive_json()
            assert live == {
                "route": "/pay",
                "count": 4,
                "error_count": 1,
                "p95_ms": 12.5,
                "type": "metric",
                "room": "payments",
                "seq": 4,
            }

        # after=1：先 hello，再按顺序补发 2、3、4；之后实时推送 5
        t2 = issue(client, "bob")
        with client.websocket_connect(f"/ws/metrics?room=payments&ticket={t2}&after=1") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "payments", "seq": 4}
            assert [ws.receive_json()["seq"] for _ in range(3)] == [2, 3, 4]
            assert client.post("/rooms/payments/publish", json={**PAYLOAD, "count": 5}).json() == {"seq": 5}
            live = ws.receive_json()
            assert (live["seq"], live["count"]) == (5, 5)

            # 客户端回 pong 保持连接，随后继续收到实时消息
            ws.send_json({"type": "pong"})
            assert client.post("/rooms/payments/publish", json={**PAYLOAD, "count": 6}).json() == {"seq": 6}
            assert ws.receive_json()["seq"] == 6

        # after == 当前 seq：无补发，下一条就是新消息
        t3 = issue(client, "carol")
        with client.websocket_connect(f"/ws/metrics?room=payments&ticket={t3}&after=6") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "payments", "seq": 6}
            assert client.post("/rooms/payments/publish", json={**PAYLOAD, "count": 7}).json() == {"seq": 7}
            assert ws.receive_json()["seq"] == 7

        assert app.state.hub.connections == {}


def test_ws_resyncs_for_too_old_and_ahead_cursors() -> None:
    app = create_app(secret=SECRET, history_limit=2)
    with TestClient(app) as client:
        for _ in range(4):
            client.post("/rooms/payments/publish", json=PAYLOAD)
        # 环形缓冲只保留最近 2 条：seq 3、4

        # after=1 < history[0].seq - 1 = 2 → 超出生效窗口，resync cursor_too_old
        t1 = issue(client, "alice")
        with client.websocket_connect(f"/ws/metrics?room=payments&ticket={t1}&after=1") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "payments", "seq": 4}
            assert ws.receive_json() == {"type": "resync", "reason": "cursor_too_old"}
            # resync 后连接保持，可继续收实时消息
            assert client.post("/rooms/payments/publish", json={**PAYLOAD, "count": 9}).json() == {"seq": 5}
            live = ws.receive_json()
            assert (live["seq"], live["count"]) == (5, 9)

        # after=2 < history[0].seq - 1 = 3 → 仍然落后于缓冲，resync cursor_too_old
        t1b = issue(client, "erin")
        with client.websocket_connect(f"/ws/metrics?room=payments&ticket={t1b}&after=2") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "payments", "seq": 5}
            assert ws.receive_json() == {"type": "resync", "reason": "cursor_too_old"}

        # 边界：after=3 == history[0].seq - 1（缓冲为 4、5），仍可完整补发 4、5
        t2 = issue(client, "bob")
        with client.websocket_connect(f"/ws/metrics?room=payments&ticket={t2}&after=3") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "payments", "seq": 5}
            assert [ws.receive_json()["seq"] for _ in range(2)] == [4, 5]

        # 游标超前 → resync cursor_ahead
        t3 = issue(client, "carol")
        with client.websocket_connect(f"/ws/metrics?room=payments&ticket={t3}&after=99") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "payments", "seq": 5}
            assert ws.receive_json() == {"type": "resync", "reason": "cursor_ahead"}

        # 空房间 after=0：等同于 after == current，无需补发也不 resync
        t4 = issue(client, "dave")
        with client.websocket_connect(f"/ws/metrics?room=empty&ticket={t4}&after=0") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "empty", "seq": 0}
            assert client.post("/rooms/empty/publish", json=PAYLOAD).json() == {"seq": 1}
            assert ws.receive_json()["seq"] == 1


def test_ws_resyncs_when_history_buffer_is_disabled() -> None:
    app = create_app(secret=SECRET, history_limit=0)
    with TestClient(app) as client:
        for _ in range(2):
            client.post("/rooms/payments/publish", json=PAYLOAD)

        # 历史为空且 after=1 < current=2 → resync cursor_too_old
        t1 = issue(client, "alice")
        with client.websocket_connect(f"/ws/metrics?room=payments&ticket={t1}&after=1") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "payments", "seq": 2}
            assert ws.receive_json() == {"type": "resync", "reason": "cursor_too_old"}

        # after == current 时空历史不算落后，直接进入实时推送
        t2 = issue(client, "bob")
        with client.websocket_connect(f"/ws/metrics?room=payments&ticket={t2}&after=2") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "payments", "seq": 2}
            assert client.post("/rooms/payments/publish", json=PAYLOAD).json() == {"seq": 3}
            assert ws.receive_json()["seq"] == 3


def test_ws_heartbeat_pings_and_closes_unresponsive_client_after_misses() -> None:
    app = create_app(
        secret=SECRET,
        heartbeat_interval=0.01,
        heartbeat_timeout=0.01,
        heartbeat_max_misses=2,
    )
    with TestClient(app) as client:
        ticket = issue(client, "alice")
        with client.websocket_connect(f"/ws/metrics?room=payments&ticket={ticket}") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "payments", "seq": 0}
            pings = [ws.receive_json(), ws.receive_json()]
            assert [m["type"] for m in pings] == ["ping", "ping"]
            assert all(isinstance(m["ts"], float) for m in pings)
            assert ws.receive_json() == {"type": "closed", "reason": "heartbeat_timeout"}
            with pytest.raises(WebSocketDisconnect) as exc_info:
                ws.receive_json()
            assert exc_info.value.code == 1001


def test_ws_heartbeat_pong_keeps_connection_alive() -> None:
    app = create_app(
        secret=SECRET,
        heartbeat_interval=0.01,
        heartbeat_timeout=0.05,
        heartbeat_max_misses=2,
    )
    with TestClient(app) as client:
        ticket = issue(client, "alice")
        with client.websocket_connect(f"/ws/metrics?room=payments&ticket={ticket}") as ws:
            assert ws.receive_json() == {"type": "hello", "room": "payments", "seq": 0}
            for _ in range(3):
                message = ws.receive_json()
                while message["type"] != "ping":
                    message = ws.receive_json()
                ws.send_json({"type": "pong"})

            # 连续回应 pong 后连接仍存活，指标照常推送
            assert client.post("/rooms/payments/publish", json=PAYLOAD).json() == {"seq": 1}
            while True:
                message = ws.receive_json()
                if message["type"] == "metric":
                    assert message["seq"] == 1
                    break
                ws.send_json({"type": "pong"})
            hub = app.state.hub
            assert len(hub.connections) == 1
            conn = next(iter(hub.connections.values()))
            assert conn.closed is False


def test_stopping_hub_rejects_publish_with_503_and_new_ws_with_1013() -> None:
    app = create_app(secret=SECRET)
    with TestClient(app) as client:
        ticket = issue(client)
        app.state.hub.stopping = True

        response = client.post("/rooms/payments/publish", json=PAYLOAD)
        assert response.status_code == 503

        with pytest.raises(WebSocketDisconnect) as exc_info:
            with client.websocket_connect(f"/ws/metrics?room=payments&ticket={ticket}"):
                pass
        assert exc_info.value.code == 1013

        # 停机检查在票据消费之前：票据没有被作废
        assert app.state.hub.tickets.consume(ticket) == "alice"
        assert app.state.hub.connections == {}
