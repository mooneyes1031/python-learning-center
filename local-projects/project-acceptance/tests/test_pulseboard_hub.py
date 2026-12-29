"""PulseBoard Hub 验收：房间锁与扇出、游标补发、慢消费者隔离与优雅停机。"""

from __future__ import annotations

import asyncio
from collections import deque

import pytest

from pulseboard import Connection, MetricHub, Room, replay_plan


class FakeWS:
    def __init__(self) -> None:
        self.sent: list[dict] = []
        self.close_calls: list[tuple[int, str]] = []

    async def send_json(self, message: dict) -> None:
        self.sent.append(message)

    async def close(self, code: int = 1000, reason: str = "") -> None:
        self.close_calls.append((code, reason))


class BlockingWS:
    def __init__(self) -> None:
        self.sent: list[dict] = []
        self.close_calls: list[tuple[int, str]] = []
        self.started = asyncio.Event()

    async def send_json(self, message: dict) -> None:
        self.started.set()
        await asyncio.Event().wait()  # 永远卡住，模拟网络阻塞的慢客户端

    async def close(self, code: int = 1000, reason: str = "") -> None:
        self.close_calls.append((code, reason))


def test_room_publish_fans_out_monotonic_seq_and_history_is_copied() -> None:
    async def scenario() -> None:
        room = Room("payments", history_limit=3)
        c1 = Connection("c1", "u1", FakeWS(), max_queue_size=10)
        c2 = Connection("c2", "u2", FakeWS(), max_queue_size=10)
        assert await room.subscribe(c1) == []
        assert await room.subscribe(c2) == []
        assert c1.rooms == {"payments"}

        seqs = [await room.publish({"route": "/pay", "count": n}) for n in (1, 2, 3, 4)]
        assert seqs == [1, 2, 3, 4]
        assert room.seq == 4
        assert room.subscriber_count() == 2
        # 环形缓冲只保留最近 3 条
        assert [m["seq"] for m in room.history] == [2, 3, 4]
        assert room.history[-1] == {
            "route": "/pay",
            "count": 4,
            "type": "metric",
            "room": "payments",
            "seq": 4,
        }
        assert c1.queue.qsize() == c2.queue.qsize() == 4

        # subscribe 返回历史副本，修改它不影响房间缓冲
        history = await room.subscribe(Connection("c3", "u3", FakeWS(), max_queue_size=10))
        assert [m["seq"] for m in history] == [2, 3, 4]
        history.append({"seq": 999})
        history[0]["seq"] = 777
        assert [m["seq"] for m in room.history] == [2, 3, 4]

        await room.unsubscribe(c1)
        assert c1.rooms == set()
        assert room.subscriber_count() == 2
        await room.publish({"route": "/pay", "count": 5})
        assert c1.queue.qsize() == 4  # 退订后不再收到
        assert c2.queue.qsize() == 5

    asyncio.run(scenario())


def test_replay_plan_boundaries_resync_and_empty_history() -> None:
    history = [{"seq": i, "type": "metric"} for i in (5, 6, 7)]

    # after == current：空补发
    plan = replay_plan(history, 7, 7)
    assert (plan.action, plan.messages, plan.reason) == ("replay", (), None)

    # after > current：游标超前 → resync cursor_ahead
    plan = replay_plan(history, 8, 7)
    assert (plan.action, plan.reason, plan.messages) == ("resync", "cursor_ahead", ())

    # 刚好在历史覆盖边界：history[0].seq - 1 = 4
    plan = replay_plan(history, 4, 7)
    assert plan.action == "replay"
    assert [m["seq"] for m in plan.messages] == [5, 6, 7]
    assert [m["seq"] for m in replay_plan(history, 5, 7).messages] == [6, 7]
    assert [m["seq"] for m in replay_plan(history, 6, 7).messages] == [7]

    # after=3 < 4：缺少 seq=4，必须 resync cursor_too_old
    plan = replay_plan(history, 3, 7)
    assert (plan.action, plan.reason, plan.messages) == ("resync", "cursor_too_old", ())

    # 历史为空
    assert (replay_plan([], 0, 0).action, replay_plan([], 0, 0).messages) == ("replay", ())
    plan = replay_plan([], 0, 3)
    assert (plan.action, plan.reason) == ("resync", "cursor_too_old")
    plan = replay_plan([], 1, 0)
    assert (plan.action, plan.reason) == ("resync", "cursor_ahead")
    plan = replay_plan([], -1, 0)
    assert (plan.action, plan.reason) == ("resync", "cursor_too_old")

    # 从 seq=1 开始的新房间：after=0 可完整补发；deque 也可直接传入
    fresh = deque([{"seq": 1}, {"seq": 2}], maxlen=2)
    plan = replay_plan(fresh, 0, 2)
    assert [m["seq"] for m in plan.messages] == [1, 2]
    # 返回的是副本，修改补发计划不会污染房间历史
    plan.messages[0]["seq"] = 999
    assert fresh[0]["seq"] == 1


def test_publish_releases_lock_before_offer_and_survives_offer_errors() -> None:
    async def scenario() -> None:
        room = Room("payments")
        observed: list[bool] = []

        class ProbeConnection(Connection):
            def offer(self, message: dict) -> bool:
                observed.append(room.lock.locked())
                return super().offer(message)

        probe = ProbeConnection("c1", "u1", FakeWS(), max_queue_size=4)
        await room.subscribe(probe)
        await room.publish({"route": "/pay", "count": 1})
        assert observed == [False]  # offer 扇出时锁已释放

        class BoomConnection(Connection):
            def offer(self, message: dict) -> bool:
                raise RuntimeError("boom")

        room.subscribers["boom"] = BoomConnection("boom", "u2", FakeWS())
        with pytest.raises(RuntimeError):
            await room.publish({"route": "/pay", "count": 2})
        assert room.lock.locked() is False
        assert room.seq == 2

        # 移除异常订阅者后锁状态正常，可继续发布
        room.subscribers.pop("boom")
        assert await room.publish({"route": "/pay", "count": 3}) == 3

    asyncio.run(scenario())


def test_room_handles_concurrent_publish_and_subscription_churn() -> None:
    async def scenario() -> None:
        room = Room("payments", history_limit=1000)
        conns = [
            Connection(f"c{i}", f"u{i}", FakeWS(), max_queue_size=10_000) for i in range(5)
        ]
        for conn in conns:
            await room.subscribe(conn)

        async def churn() -> None:
            for i in range(30):
                extra = Connection(f"x{i}", "ux", FakeWS(), max_queue_size=1000)
                await room.subscribe(extra)
                await asyncio.sleep(0)
                await room.unsubscribe(extra)

        async def publish_many() -> None:
            for _ in range(50):
                await room.publish({"route": "/pay", "count": 1})
                await asyncio.sleep(0)

        await asyncio.gather(publish_many(), churn())

        assert [m["seq"] for m in room.history] == list(range(1, 51))
        assert room.subscriber_count() == 5
        for conn in conns:
            seqs = []
            while not conn.queue.empty():
                message = conn.queue.get_nowait()
                conn.queue.task_done()
                seqs.append(message["seq"])
            assert seqs == list(range(1, 51))

    asyncio.run(scenario())


def test_hub_publish_cleanup_and_stopping() -> None:
    async def scenario() -> None:
        hub = MetricHub(secret="s", history_limit=10, queue_size=4, max_dropped=2)
        ws = FakeWS()
        conn = hub.register("u1", ws)
        room = hub.get_room("payments")
        await room.subscribe(conn)
        assert await hub.publish("payments", {"route": "/pay", "count": 1}) == 1
        assert await hub.publish("payments", {"route": "/pay", "count": 2}) == 2

        task = hub.start_sender(conn)
        await asyncio.wait_for(conn.queue.join(), timeout=1.0)
        assert [m["seq"] for m in ws.sent] == [1, 2]

        await hub.cleanup(conn)
        assert conn.id not in hub.connections
        assert room.subscriber_count() == 0
        assert conn.rooms == set()
        assert task.done()
        assert ws.close_calls == []  # 客户端已断开时不重复关闭

        hub.stopping = True
        with pytest.raises(RuntimeError):
            await hub.publish("payments", {"route": "/pay", "count": 3})

        with pytest.raises(ValueError):
            hub.get_room("")
        with pytest.raises(ValueError):
            hub.get_room("x" * 41)
        with pytest.raises(ValueError):
            MetricHub(history_limit=-1)

    asyncio.run(scenario())


def test_hub_slow_consumer_closes_without_affecting_fast_consumer() -> None:
    async def scenario() -> None:
        hub = MetricHub(secret="s", queue_size=4, max_dropped=2)
        fast_ws, slow_ws = FakeWS(), FakeWS()
        fast = hub.register("u1", fast_ws)
        slow = hub.register("u2", slow_ws)
        room = hub.get_room("payments")
        await room.subscribe(fast)
        await room.subscribe(slow)
        hub.start_sender(fast)  # 快客户端正常消费；慢客户端不启动 sender 模拟卡住

        for i in range(1, 8):
            await hub.publish("payments", {"route": "/pay", "count": i})
            await asyncio.wait_for(fast.queue.join(), timeout=1.0)

        # 快客户端一条不落
        assert [m["count"] for m in fast_ws.sent] == [1, 2, 3, 4, 5, 6, 7]
        assert fast.closed is False and fast.dropped == 0
        # 慢客户端队列容量 4：第 5、6、7 条各触发一次丢弃，dropped=3 > 2 被关闭
        assert slow.dropped == 3
        assert slow.closed is True
        assert (slow.close_code, slow.close_reason) == (1008, "slow_consumer")
        assert slow.offer({"count": 8}) is False

        slow_task = hub.start_sender(slow)
        await asyncio.wait_for(slow_task, timeout=1.0)
        assert slow_ws.sent == [{"type": "closed", "reason": "slow_consumer"}]
        assert slow_ws.close_calls == [(1008, "slow_consumer")]
        await asyncio.wait_for(slow.queue.join(), timeout=1.0)
        assert fast.closed is False

    asyncio.run(scenario())


def test_hub_shutdown_flushes_queued_messages_within_grace() -> None:
    async def scenario() -> None:
        hub = MetricHub(secret="s")
        ws = FakeWS()
        conn = hub.register("u1", ws)
        await hub.get_room("payments").subscribe(conn)
        await hub.publish("payments", {"route": "/pay", "count": 1})
        await hub.publish("payments", {"route": "/pay", "count": 2})
        task = hub.start_sender(conn)

        # 没有 sender 的连接在停机时直接强制关闭
        orphan_ws = FakeWS()
        hub.register("u2", orphan_ws)

        await hub.shutdown(grace=1.0)
        assert hub.stopping is True
        assert task.done() and not task.cancelled()
        assert [m["type"] for m in ws.sent] == ["metric", "metric", "shutdown"]
        assert [m["seq"] for m in ws.sent[:2]] == [1, 2]
        assert ws.close_calls == [(1001, "server_shutdown")]
        assert orphan_ws.close_calls == [(1001, "server_shutdown")]

        with pytest.raises(RuntimeError):
            await hub.publish("payments", {"route": "/pay", "count": 3})
        with pytest.raises(ValueError):
            await hub.shutdown(grace=-1)

    asyncio.run(scenario())


def test_hub_shutdown_force_closes_sender_stuck_past_grace() -> None:
    async def scenario() -> None:
        hub = MetricHub(secret="s")
        ws = BlockingWS()
        conn = hub.register("u1", ws)
        await hub.get_room("payments").subscribe(conn)
        await hub.publish("payments", {"route": "/pay", "count": 1})
        task = hub.start_sender(conn)
        await asyncio.wait_for(ws.started.wait(), timeout=1.0)

        loop = asyncio.get_running_loop()
        began = loop.time()
        await hub.shutdown(grace=0.05)
        elapsed = loop.time() - began

        assert elapsed < 1.0
        assert task.done()
        assert ws.close_calls == [(1001, "server_shutdown")]
        assert hub.stopping is True

    asyncio.run(scenario())
