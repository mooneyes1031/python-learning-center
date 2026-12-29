"""QueuePilot Worker 验收：执行、失败迁移、幂等、心跳、日志与优雅停机。"""

from __future__ import annotations

import asyncio
import json
import time

import pytest

from queuepilot import PermanentError, QueueStore, RetryableError, RetryPolicy, Worker

from conftest import FakeClock, parse_ts


def test_worker_runs_handler_logs_json_and_records_duration(tmp_path) -> None:
    async def scenario() -> None:
        clock = FakeClock(1000.0)
        store = QueueStore(tmp_path / "queue.db")
        logs: list[str] = []

        async def handle(payload: dict) -> dict:
            clock.advance(2.0)
            return {"echo": payload["value"]}

        worker = Worker(
            store,
            {"echo": handle},
            worker_id="w1",
            clock=clock,
            heartbeat_interval=3600.0,
            log_sink=logs.append,
        )
        job_id = store.enqueue("echo", {"value": 42}, now=clock.now())
        assert await worker.run_once() == "succeeded"
        job = store.get_job(job_id)
        assert job["status"] == "succeeded"
        assert job["locked_by"] is None
        assert store.get_result(job_id) == {"echo": 42}

        assert await worker.run_once() == "idle"
        assert len(logs) == 1
        record = json.loads(logs[0])
        assert record["event"] == "job_finished"
        assert record["worker_id"] == "w1"
        assert record["job_id"] == job_id
        assert record["task"] == "echo"
        assert record["attempt"] == 1
        assert record["outcome"] == "succeeded"
        assert record["duration_ms"] == pytest.approx(2000.0)
        assert "error" not in record
        assert [e["type"] for e in store.events(job_id)] == ["enqueued", "claimed", "succeeded"]
        store.close()

    asyncio.run(scenario())


def test_worker_failure_classification_retry_backoff_and_dead_letter(tmp_path) -> None:
    async def scenario() -> None:
        clock = FakeClock(1000.0)
        store = QueueStore(tmp_path / "queue.db")
        logs: list[str] = []
        calls = {"flaky": 0}

        async def flaky(payload: dict) -> str:
            calls["flaky"] += 1
            if calls["flaky"] == 1:
                raise RetryableError("temporary outage")
            return "recovered"

        def boom(payload: dict) -> str:
            raise PermanentError("bad input")

        async def always_fail(payload: dict) -> str:
            raise RetryableError("still down")

        worker = Worker(
            store,
            {"flaky": flaky, "boom": boom, "always_fail": always_fail},
            worker_id="w1",
            clock=clock,
            policy=RetryPolicy(base_seconds=5.0, factor=2.0, cap_seconds=300.0, jitter=0.2),
            heartbeat_interval=3600.0,
            rand=lambda: 0.5,
            log_sink=logs.append,
        )

        # 可重试错误：第一次失败回到 queued 并按退避延迟 run_at；到点后第二次成功
        flaky_id = store.enqueue("flaky", {}, now=clock.now())
        assert await worker.run_once() == "retried"
        job = store.get_job(flaky_id)
        assert job["status"] == "queued"
        assert parse_ts(job["run_at"]) == pytest.approx(1005.0)
        assert "RetryableError: temporary outage" in job["last_error"]
        assert await worker.run_once() == "idle"
        clock.advance(5.0)
        assert await worker.run_once() == "succeeded"
        assert store.get_result(flaky_id) == "recovered"
        assert store.get_job(flaky_id)["attempts"] == 2

        # PermanentError：哪怕 max_attempts 还剩很多也直接 dead
        boom_id = store.enqueue("boom", {}, max_attempts=5, now=clock.now())
        assert await worker.run_once() == "dead"
        assert store.get_job(boom_id)["status"] == "dead"
        assert store.get_job(boom_id)["attempts"] == 1

        # 始终可重试错误：达到 max_attempts=2 进入 dead
        doomed_id = store.enqueue("always_fail", {}, max_attempts=2, now=clock.now())
        assert await worker.run_once() == "retried"
        assert store.get_job(doomed_id)["last_error"].startswith("RetryableError")
        clock.advance(5.0)
        assert await worker.run_once() == "dead"
        assert store.get_job(doomed_id)["status"] == "dead"

        # 未注册 handler 视为永久失败
        missing_id = store.enqueue("missing_task", {}, now=clock.now())
        assert await worker.run_once() == "dead"
        assert "PermanentError" in store.get_job(missing_id)["last_error"]

        records = [json.loads(line) for line in logs]
        assert [record["outcome"] for record in records] == [
            "retried",
            "succeeded",
            "dead",
            "retried",
            "dead",
            "dead",
        ]
        assert records[0]["error"] == "RetryableError: temporary outage"
        assert "error" not in records[1]
        assert records[2]["error"] == "PermanentError: bad input"
        assert all(record["event"] == "job_finished" for record in records)
        assert all(record["worker_id"] == "w1" for record in records)
        store.close()

    asyncio.run(scenario())


def test_worker_discards_result_when_lease_was_taken_over_mid_flight(tmp_path) -> None:
    async def scenario() -> None:
        clock = FakeClock(1000.0)
        store = QueueStore(tmp_path / "queue.db")
        logs: list[str] = []
        holder: dict[str, int] = {}

        async def slow(payload: dict) -> str:
            clock.advance(31.0)  # 模拟 handler 卡住超过 30 秒租约
            stolen = store.claim_next("w2", now=clock.now(), lease_seconds=30)
            assert stolen is not None and stolen["id"] == holder["id"]
            assert store.complete(holder["id"], "w2", "from-w2", now=clock.now()) is True
            return "from-w1"

        worker = Worker(
            store,
            {"slow": slow},
            worker_id="w1",
            clock=clock,
            heartbeat_interval=3600.0,
            log_sink=logs.append,
        )
        job_id = store.enqueue("slow", {}, now=clock.now())
        holder["id"] = job_id

        assert await worker.run_once() == "lease_lost"
        # w2 写入的结果保持不变，w1 不能覆盖
        assert store.get_result(job_id) == "from-w2"
        job = store.get_job(job_id)
        assert job["status"] == "succeeded"
        assert job["attempts"] == 2
        record = json.loads(logs[-1])
        assert record["outcome"] == "lease_lost"
        assert record["attempt"] == 1
        store.close()

    asyncio.run(scenario())


def test_worker_heartbeat_extends_lease_while_handler_runs(tmp_path) -> None:
    async def scenario() -> None:
        store = QueueStore(tmp_path / "queue.db")
        renewals: list[bool] = []
        original_renew = store.renew_lease

        def spy(job_id, worker_id, *, now=None, lease_seconds=30.0):
            ok = original_renew(job_id, worker_id, now=now, lease_seconds=lease_seconds)
            renewals.append(ok)
            return ok

        store.renew_lease = spy  # type: ignore[method-assign]
        started = asyncio.Event()
        release = asyncio.Event()

        async def wait_handler(payload: dict) -> str:
            started.set()
            await release.wait()
            return "done"

        worker = Worker(
            store,
            {"wait": wait_handler},
            worker_id="w1",
            lease_seconds=10.0,
            heartbeat_interval=0.01,
        )
        job_id = store.enqueue("wait", {}, now=time.time())
        task = asyncio.create_task(worker.run_once())
        await asyncio.wait_for(started.wait(), timeout=1.0)
        initial_expiry = store.get_job(job_id)["lease_expires_at"]
        await asyncio.sleep(0.06)
        assert len(renewals) >= 2
        assert all(renewals)
        assert store.get_job(job_id)["lease_expires_at"] > initial_expiry
        release.set()
        assert await asyncio.wait_for(task, timeout=1.0) == "succeeded"
        assert store.get_result(job_id) == "done"
        store.close()

    asyncio.run(scenario())


def test_worker_heartbeat_detects_lost_lease_and_cancels_handler(tmp_path) -> None:
    async def scenario() -> None:
        store = QueueStore(tmp_path / "queue.db")
        logs: list[str] = []
        stolen = asyncio.Event()
        cancelled = False

        async def hanging(payload: dict) -> str:
            nonlocal cancelled
            other = store.claim_next("w2", now=time.time() + 100.0, lease_seconds=50.0)
            assert other is not None
            stolen.set()
            try:
                await asyncio.sleep(10)
            except asyncio.CancelledError:
                cancelled = True
                raise
            return "never"

        worker = Worker(
            store,
            {"hang": hanging},
            worker_id="w1",
            lease_seconds=10.0,
            heartbeat_interval=0.01,
            log_sink=logs.append,
        )
        job_id = store.enqueue("hang", {}, now=time.time())
        outcome = await asyncio.wait_for(worker.run_once(), timeout=2.0)
        assert stolen.is_set()
        assert cancelled is True
        assert outcome == "lease_lost"
        job = store.get_job(job_id)
        assert job["status"] == "running"
        assert job["locked_by"] == "w2"
        assert store.get_result(job_id) is None
        record = json.loads(logs[-1])
        assert record["outcome"] == "lease_lost"
        assert record["job_id"] == job_id
        store.close()

    asyncio.run(scenario())


def test_worker_graceful_shutdown_drains_within_grace_and_releases_stuck_job(tmp_path) -> None:
    async def scenario() -> None:
        store = QueueStore(tmp_path / "queue.db")

        # 场景一：宽限期内正常完成 -> 不释放租约，任务成功，循环退出
        started = asyncio.Event()
        release = asyncio.Event()

        async def quick(payload: dict) -> str:
            started.set()
            await release.wait()
            return "finished"

        worker = Worker(store, {"quick": quick}, worker_id="w1", poll_interval=0.01)
        job_id = store.enqueue("quick", {}, now=time.time())
        loop_task = worker.start()
        await asyncio.wait_for(started.wait(), timeout=1.0)
        release.set()
        released = await worker.shutdown(grace=1.0)
        assert released is False
        assert loop_task.done()
        assert store.get_job(job_id)["status"] == "succeeded"
        assert store.get_result(job_id) == "finished"

        # 场景二：handler 卡住超过宽限期 -> 取消执行、释放租约，且不再抢占新任务
        stuck_started = asyncio.Event()

        async def stuck(payload: dict) -> str:
            stuck_started.set()
            await asyncio.sleep(60)
            return "never"

        worker2 = Worker(store, {"stuck": stuck}, worker_id="w2", poll_interval=0.01)
        stuck_id = store.enqueue("stuck", {}, now=time.time())
        waiting_id = store.enqueue("waiting", {}, now=time.time())
        loop2 = worker2.start()
        await asyncio.wait_for(stuck_started.wait(), timeout=1.0)
        await asyncio.sleep(0.02)  # 给循环一点时间进入等待，确认停机后不会继续抢 waiting

        began = time.monotonic()
        released = await asyncio.wait_for(worker2.shutdown(grace=0.05), timeout=2.0)
        elapsed = time.monotonic() - began
        assert released is True
        assert elapsed < 1.0
        assert loop2.done()
        job = store.get_job(stuck_id)
        assert job["status"] == "queued"
        assert job["locked_by"] is None
        assert job["lease_expires_at"] is None
        assert job["attempts"] == 1
        waiting = store.get_job(waiting_id)
        assert waiting["status"] == "queued"
        assert waiting["attempts"] == 0
        assert [event["type"] for event in store.events(stuck_id)][-1] == "released"

        # 释放后别的 worker 可以立刻接管（不必等租约自然过期）
        takeover = store.claim_next("w3", now=time.time(), lease_seconds=30)
        assert takeover is not None
        assert takeover["id"] == stuck_id
        assert takeover["attempts"] == 2
        store.close()

    asyncio.run(scenario())
