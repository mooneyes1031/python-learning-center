"""PulseBoard Connection 验收：有界队列、慢消费者关闭、收尾顺序与心跳状态机。"""

from __future__ import annotations

import asyncio

import pytest

from pulseboard import Connection, HeartbeatTracker, heartbeat_loop


class FakeWS:
    def __init__(self) -> None:
        self.sent: list[dict] = []
        self.close_calls: list[tuple[int, str]] = []

    async def send_json(self, message: dict) -> None:
        self.sent.append(message)

    async def close(self, code: int = 1000, reason: str = "") -> None:
        self.close_calls.append((code, reason))


def test_offer_drops_oldest_when_queue_full_and_sender_drains_in_order() -> None:
    async def scenario() -> None:
        ws = FakeWS()
        conn = Connection("c1", "u1", ws, max_queue_size=2, max_dropped=5)
        for seq in range(1, 5):
            assert conn.offer({"seq": seq}) is True

        # 1 被丢弃；2 入队后 3、4 依次挤掉最旧，最终留下 3、4（保留最新）
        assert conn.dropped == 2
        assert conn.closed is False
        assert conn.close_code is None
        assert conn.queue.qsize() == 2

        sender_task = asyncio.create_task(conn.sender())
        await asyncio.wait_for(conn.queue.join(), timeout=1.0)
        assert ws.sent == [{"seq": 3}, {"seq": 4}]
        assert ws.close_calls == []

        conn.request_close(1000, "done", {"type": "bye"})
        await asyncio.wait_for(sender_task, timeout=1.0)
        assert ws.sent == [{"seq": 3}, {"seq": 4}, {"type": "bye"}]
        assert ws.close_calls == [(1000, "done")]

    asyncio.run(scenario())


def test_slow_consumer_closes_after_dropped_threshold() -> None:
    async def scenario() -> None:
        ws = FakeWS()
        conn = Connection("c1", "u1", ws, max_queue_size=2, max_dropped=2)
        for seq in range(1, 6):
            conn.offer({"seq": seq})

        # 第 3、4、5 次 offer 各丢弃一次；dropped=3 > max_dropped=2 触发关闭
        assert conn.dropped == 3
        assert conn.closed is True
        assert (conn.close_code, conn.close_reason) == (1008, "slow_consumer")
        assert conn.closed_event.is_set()
        assert conn.finish_message == {"type": "closed", "reason": "slow_consumer"}
        assert conn.offer({"seq": 6}) is False

        # sender 丢弃积压队列，只发送 closed 通知并关闭 WebSocket
        await asyncio.wait_for(conn.sender(), timeout=1.0)
        assert ws.sent == [{"type": "closed", "reason": "slow_consumer"}]
        assert ws.close_calls == [(1008, "slow_consumer")]
        # 被丢弃的消息也调用了 task_done，queue.join() 不会永久阻塞
        await asyncio.wait_for(conn.queue.join(), timeout=1.0)

    asyncio.run(scenario())


def test_request_close_flushes_queue_before_shutdown_notice_and_is_idempotent() -> None:
    async def scenario() -> None:
        ws = FakeWS()
        conn = Connection("c1", "u1", ws, max_queue_size=8)
        for seq in range(1, 4):
            conn.offer({"seq": seq})

        conn.request_close(1001, "server_shutdown", {"type": "shutdown"})
        conn.request_close(1008, "ignored", {"type": "ignored"})  # 保留第一次关闭信息

        await asyncio.wait_for(conn.sender(), timeout=1.0)
        assert ws.sent == [{"seq": 1}, {"seq": 2}, {"seq": 3}, {"type": "shutdown"}]
        assert ws.close_calls == [(1001, "server_shutdown")]
        assert (conn.close_code, conn.close_reason) == (1001, "server_shutdown")

    asyncio.run(scenario())


def test_sender_waits_for_new_messages_and_propagates_cancellation() -> None:
    async def scenario() -> None:
        ws = FakeWS()
        conn = Connection("c1", "u1", ws)
        sender_task = asyncio.create_task(conn.sender())
        await asyncio.sleep(0)

        conn.offer({"seq": 1})
        await asyncio.wait_for(conn.queue.join(), timeout=1.0)
        assert ws.sent == [{"seq": 1}]

        sender_task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await sender_task
        assert ws.close_calls == []
        assert conn.queue.empty()

    asyncio.run(scenario())


def test_heartbeat_tracker_requires_consecutive_timeouts_and_valid_pong_resets() -> None:
    tracker = HeartbeatTracker(timeout=10.0, max_misses=2)
    # 没有发出 ping 时调用 record_timeout 不累计 miss
    assert tracker.record_timeout() is False
    assert tracker.misses == 0

    tracker.ping_sent()
    assert tracker.pong_received() is True  # 合法 pong
    assert tracker.pong_received() is False  # 不在等待时的迟到 pong 无效
    assert tracker.misses == 0

    # 连续两次超时才应关闭
    tracker.ping_sent()
    assert tracker.record_timeout() is False
    assert tracker.misses == 1
    tracker.ping_sent()
    assert tracker.record_timeout() is True
    assert tracker.misses == 2

    # 合法 pong 清零连续 miss，之后需要重新累计两次
    tracker.ping_sent()
    assert tracker.pong_received() is True
    assert tracker.misses == 0
    tracker.ping_sent()
    assert tracker.record_timeout() is False
    assert tracker.misses == 1

    # 超时后的迟到 pong 不算“正在等待”，不能清零 miss
    assert tracker.pong_received() is False
    assert tracker.misses == 1

    with pytest.raises(ValueError):
        HeartbeatTracker(timeout=0)
    with pytest.raises(ValueError):
        HeartbeatTracker(max_misses=0)


def test_heartbeat_loop_keeps_connection_alive_with_pongs_off_queue() -> None:
    class AutoPongConnection(Connection):
        def __init__(self, *args, **kwargs) -> None:
            super().__init__(*args, **kwargs)
            self.pings: list[dict] = []

        async def send_control(self, message: dict) -> None:
            self.pings.append(message)
            await super().send_control(message)
            if message.get("type") == "ping":
                self.pong_event.set()

    async def scenario() -> None:
        ws = FakeWS()
        conn = AutoPongConnection("c1", "u1", ws)
        hb = asyncio.create_task(
            heartbeat_loop(
                conn,
                interval=0.01,
                timeout=0.05,
                max_misses=2,
                wall_clock=lambda: 123.0,
            )
        )
        deadline = asyncio.get_running_loop().time() + 2.0
        while len(conn.pings) < 2 and asyncio.get_running_loop().time() < deadline:
            await asyncio.sleep(0.005)

        assert len(conn.pings) >= 2
        assert conn.closed is False
        assert all(ping == {"type": "ping", "ts": 123.0} for ping in conn.pings)
        # 心跳走控制面，不进入指标队列
        assert conn.queue.qsize() == 0
        assert [m for m in ws.sent if m.get("type") != "ping"] == []

        conn.request_close(1000, "bye", None)
        await asyncio.wait_for(hb, timeout=1.0)

    asyncio.run(scenario())


def test_heartbeat_loop_closes_after_consecutive_missed_pongs() -> None:
    async def scenario() -> None:
        ws = FakeWS()
        conn = Connection("c1", "u1", ws)
        hb = asyncio.create_task(
            heartbeat_loop(conn, interval=0.005, timeout=0.01, max_misses=2)
        )
        await asyncio.wait_for(hb, timeout=2.0)

        assert conn.closed is True
        assert (conn.close_code, conn.close_reason) == (1001, "heartbeat_timeout")
        assert conn.finish_message == {"type": "closed", "reason": "heartbeat_timeout"}
        assert len([m for m in ws.sent if m.get("type") == "ping"]) == 2

        await asyncio.wait_for(conn.sender(), timeout=1.0)
        assert ws.sent[-1] == {"type": "closed", "reason": "heartbeat_timeout"}
        assert ws.close_calls == [(1001, "heartbeat_timeout")]

    asyncio.run(scenario())
