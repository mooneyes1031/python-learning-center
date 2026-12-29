"""QueuePilot 存储层验收：原子抢占、租约、重试/死信、幂等结果与统计。"""

from __future__ import annotations

import sqlite3
import threading
from concurrent.futures import ThreadPoolExecutor

import pytest

from queuepilot import QueueStore, RetryPolicy

from conftest import FakeClock, format_ts, parse_ts


def test_retry_policy_backoff_cap_and_jitter_bounds() -> None:
    policy = RetryPolicy(base_seconds=5.0, factor=2.0, cap_seconds=300.0, jitter=0.2)

    # rand=0.5 正好落在抖动区间中点，等于原始退避值
    assert policy.delay_for(1, 0.5) == pytest.approx(5.0)
    assert policy.delay_for(2, 0.5) == pytest.approx(10.0)
    assert policy.delay_for(3, 0.5) == pytest.approx(20.0)
    assert policy.delay_for(4, 0.5) == pytest.approx(40.0)

    # 上限封顶后不再增长，抖动仍然围绕 cap 上下浮动
    assert policy.delay_for(10, 0.5) == pytest.approx(300.0)
    assert policy.delay_for(10, 0.0) == pytest.approx(240.0)
    assert policy.delay_for(10, 1.0) == pytest.approx(360.0)
    assert policy.delay_for(1, 0.0) == pytest.approx(4.0)
    assert policy.delay_for(1, 1.0) == pytest.approx(6.0)

    for bad_attempts in (0, -1, True, 1.5, "1"):
        with pytest.raises(ValueError):
            policy.delay_for(bad_attempts, 0.5)  # type: ignore[arg-type]
    for bad_rand in (-0.01, 1.01, float("nan")):
        with pytest.raises(ValueError):
            policy.delay_for(1, bad_rand)
    with pytest.raises(ValueError):
        RetryPolicy(jitter=1.5)
    with pytest.raises(ValueError):
        RetryPolicy(base_seconds=0)


def test_claim_is_atomic_across_workers(tmp_path) -> None:
    db_path = tmp_path / "queue.db"
    setup = QueueStore(db_path)
    job_id = setup.enqueue("send_receipt", {"order_id": 7}, now=1000.0)
    setup.close()

    barrier = threading.Barrier(2)

    def claim(worker_id: str):
        store = QueueStore(db_path)
        try:
            barrier.wait(timeout=2)
            return store.claim_next(worker_id, now=1000.0, lease_seconds=30)
        finally:
            store.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = [
            pool.submit(claim, "worker-a"),
            pool.submit(claim, "worker-b"),
        ]
        claimed = [future.result(timeout=5) for future in results]

    winners = [row for row in claimed if row is not None]
    assert len(winners) == 1
    assert winners[0]["id"] == job_id
    assert winners[0]["attempts"] == 1
    assert winners[0]["payload"] == {"order_id": 7}

    check = QueueStore(db_path)
    try:
        job = check.get_job(job_id)
        assert job["status"] == "running"
        assert job["attempts"] == 1
        claimed_events = [e for e in check.events(job_id) if e["type"] == "claimed"]
        assert len(claimed_events) == 1
    finally:
        check.close()


def test_claim_respects_due_time_queue_order_and_batch_order(tmp_path) -> None:
    store = QueueStore(tmp_path / "queue.db")
    try:
        immediate = store.enqueue("immediate", run_at=1000.0, now=1000.0)
        early_b = store.enqueue("early_b", run_at=1005.0, now=1000.0)
        early_a = store.enqueue("early_a", run_at=1005.0, now=1000.0)
        other_queue = store.enqueue("other", queue="emails", now=1000.0)
        future = store.enqueue("future", queue="later", run_at=2000.0, now=1000.0)

        # 所有任务都未到点时不抢占
        assert store.claim_next("w1", now=999.0) is None

        # 到点的先执行；同一 run_at 按 id 升序；不同队列互不影响
        first = store.claim_next("w1", now=1000.0)
        assert first["id"] == immediate
        assert first["task"] == "immediate"
        assert store.claim_next("w1", now=1004.0) is None

        second = store.claim_next("w1", now=1005.0)
        third = store.claim_next("w2", now=1005.0)
        assert second["id"] == early_b
        assert third["id"] == early_a
        assert [second["task"], third["task"]] == ["early_b", "early_a"]

        email_job = store.claim_next("w1", queue="emails", now=1000.0)
        assert email_job["id"] == other_queue

        # 默认队列里 remaining 的只有租约未到期的 running；later 队列的 future 还没到点
        assert store.claim_next("w4", now=1010.0) is None
        assert store.claim_next("w5", queue="later", now=1999.0) is None
        assert store.claim_next("w6", queue="later", now=2000.0)["id"] == future
        with pytest.raises(ValueError):
            store.enqueue("", now=1000.0)
        with pytest.raises(ValueError):
            store.enqueue("task", max_attempts=0, now=1000.0)
    finally:
        store.close()


def test_expired_lease_is_reclaimed_and_old_worker_loses_write_access(tmp_path) -> None:
    store = QueueStore(tmp_path / "queue.db")
    try:
        job_id = store.enqueue("charge", {"amount_cents": 1200}, now=1000.0)
        claimed = store.claim_next("worker-a", now=1000.0, lease_seconds=30)
        assert claimed["id"] == job_id
        assert parse_ts(claimed["lease_expires_at"]) == pytest.approx(1030.0)

        # 租约未到期，另一个 worker 抢不到
        assert store.claim_next("worker-b", now=1029.0, lease_seconds=30) is None

        # 租约到期（lease_expires_at <= now）后可以被接管，attempts 递增
        reclaimed = store.claim_next("worker-b", now=1030.0, lease_seconds=30)
        assert reclaimed["id"] == job_id
        assert reclaimed["attempts"] == 2
        assert reclaimed["worker_id"] == "worker-b"

        # 老 worker 续期、完成、失败都失败，不能覆盖新持有者的结果
        assert store.renew_lease(job_id, "worker-a", now=1031.0, lease_seconds=30) is False
        assert store.complete(job_id, "worker-a", "stale", now=1031.0) is False
        assert (
            store.fail(
                job_id,
                "worker-a",
                RuntimeError("stale"),
                retryable=True,
                policy=RetryPolicy(),
                now=1031.0,
            )
            is None
        )
        assert store.renew_lease(job_id, "worker-b", now=1031.0, lease_seconds=30) is True
        assert store.complete(job_id, "worker-b", {"ok": True}, now=1032.0) is True
        assert store.get_result(job_id) == {"ok": True}
        assert store.get_job(job_id)["status"] == "succeeded"

        event_types = [event["type"] for event in store.events(job_id)]
        assert event_types[:2] == ["enqueued", "claimed"]
        assert "lease_expired" in event_types
        assert event_types.count("claimed") == 2
        lease_event = next(e for e in store.events(job_id) if e["type"] == "lease_expired")
        assert lease_event["attempt"] == 2
        assert lease_event["worker_id"] is None
    finally:
        store.close()


def test_renew_lease_only_holder_and_extends_expiry(tmp_path) -> None:
    store = QueueStore(tmp_path / "queue.db")
    try:
        job_id = store.enqueue("work", now=1000.0)
        store.claim_next("w1", now=1000.0, lease_seconds=30)
        assert store.renew_lease(job_id, "w2", now=1010.0, lease_seconds=30) is False
        assert store.renew_lease(job_id, "w1", now=1010.0, lease_seconds=30) is True
        assert parse_ts(store.get_job(job_id)["lease_expires_at"]) == pytest.approx(1040.0)
        assert store.release_lease(job_id, "w2", now=1011.0) is False
        assert store.release_lease(job_id, "w1", now=1011.0) is True
        job = store.get_job(job_id)
        assert (job["status"], job["locked_by"], job["lease_expires_at"]) == ("queued", None, None)
        assert job["attempts"] == 1
        assert store.renew_lease(job_id, "w1", now=1012.0, lease_seconds=30) is False
        # 释放回 queued 后可立刻被重新抢占
        assert store.claim_next("w2", now=1012.0, lease_seconds=30)["attempts"] == 2
        with pytest.raises(ValueError):
            store.claim_next("w1", now=1012.0, lease_seconds=0)
    finally:
        store.close()


def test_complete_and_record_result_are_idempotent(tmp_path) -> None:
    store = QueueStore(tmp_path / "queue.db")
    try:
        job_id = store.enqueue("send_receipt", {"order_id": 7}, now=1000.0)
        store.claim_next("w1", now=1000.0, lease_seconds=30)

        assert store.record_result(job_id, "receipt-1", now=1001.0) is True
        # 重复写结果不会覆盖第一次的值
        assert store.record_result(job_id, "receipt-2", now=1002.0) is False
        assert store.get_result(job_id) == "receipt-1"

        assert store.complete(job_id, "w1", "receipt-3", now=1003.0) is True
        assert store.get_result(job_id) == "receipt-1"
        assert store.complete(job_id, "w1", "receipt-4", now=1004.0) is False
        assert store.get_result(job_id) == "receipt-1"
        job = store.get_job(job_id)
        assert job["status"] == "succeeded"
        assert job["locked_by"] is None

        # 幂等键与任务主键绑定：不同任务各自保存结果
        other = store.enqueue("send_receipt", now=1000.0)
        store.claim_next("w2", now=1005.0, lease_seconds=30)
        assert store.complete(other, "w2", {"receipt": "r-2"}, now=1006.0) is True
        assert store.get_result(other) == {"receipt": "r-2"}
        # 结果表有指向 jobs 的外键：不能给不存在的任务写结果
        with pytest.raises(sqlite3.IntegrityError):
            store.record_result(999_999, "orphan", now=1007.0)
    finally:
        store.close()


def test_retryable_failure_backoff_then_dead_after_max_attempts(tmp_path) -> None:
    clock = FakeClock(1000.0)
    policy = RetryPolicy(base_seconds=5.0, factor=2.0, cap_seconds=60.0, jitter=0.2)
    store = QueueStore(tmp_path / "queue.db")
    try:
        job_id = store.enqueue("flaky", {"n": 1}, max_attempts=3, now=clock.now())

        # 第一次失败：attempts=1，延迟 base=5 秒后重试
        store.claim_next("w1", now=clock.now(), lease_seconds=30)
        assert (
            store.fail(
                job_id,
                "w1",
                RuntimeError("boom-1"),
                retryable=True,
                policy=policy,
                now=clock.now(),
                rand=0.5,
            )
            == "queued"
        )
        job = store.get_job(job_id)
        assert job["status"] == "queued"
        assert job["locked_by"] is None
        assert parse_ts(job["run_at"]) == pytest.approx(clock.now() + 5.0)
        assert "RuntimeError: boom-1" in job["last_error"]
        assert store.claim_next("w2", now=clock.now() + 4.999, lease_seconds=30) is None

        # 第二次失败：attempts=2，延迟 base*factor=10 秒
        clock.advance(5.0)
        assert store.claim_next("w2", now=clock.now(), lease_seconds=30)["attempts"] == 2
        assert (
            store.fail(
                job_id,
                "w2",
                RuntimeError("boom-2"),
                retryable=True,
                policy=policy,
                now=clock.now(),
                rand=0.5,
            )
            == "queued"
        )
        assert parse_ts(store.get_job(job_id)["run_at"]) == pytest.approx(clock.now() + 10.0)

        # 第三次失败：attempts 达到 max_attempts=3，进入 dead 终态
        clock.advance(10.0)
        assert store.claim_next("w3", now=clock.now(), lease_seconds=30)["attempts"] == 3
        assert (
            store.fail(
                job_id,
                "w3",
                RuntimeError("boom-3"),
                retryable=True,
                policy=policy,
                now=clock.now(),
                rand=0.5,
            )
            == "dead"
        )
        job = store.get_job(job_id)
        assert job["status"] == "dead"
        assert "boom-3" in job["last_error"]
        clock.advance(10_000.0)
        assert store.claim_next("w4", now=clock.now(), lease_seconds=30) is None

        types = [event["type"] for event in store.events(job_id)]
        assert types.count("retried") == 2
        assert types.count("dead") == 1
        assert types[-1] == "dead"
        assert store.events(job_id)[-1]["attempt"] == 3
    finally:
        store.close()


def test_permanent_failure_goes_straight_to_dead(tmp_path) -> None:
    store = QueueStore(tmp_path / "queue.db")
    try:
        job_id = store.enqueue("validate", {"x": -1}, max_attempts=5, now=1000.0)
        store.claim_next("w1", now=1000.0, lease_seconds=30)
        state = store.fail(
            job_id,
            "w1",
            ValueError("x must be positive"),
            retryable=False,
            policy=RetryPolicy(),
            now=1001.0,
        )
        assert state == "dead"
        job = store.get_job(job_id)
        assert job["status"] == "dead"
        assert job["attempts"] == 1
        assert "ValueError: x must be positive" in job["last_error"]
        assert [e["type"] for e in store.events(job_id)][-1] == "dead"
    finally:
        store.close()


def test_status_check_constraint_is_enforced_by_database(tmp_path) -> None:
    db_path = tmp_path / "queue.db"
    store = QueueStore(db_path)
    try:
        job_id = store.enqueue("work", now=1000.0)
    finally:
        store.close()
    # 用独立的 sqlite3 连接直接写库，只依赖表结构与 CHECK 约束，不访问实现私有属性
    raw = sqlite3.connect(db_path)
    try:
        with pytest.raises(sqlite3.IntegrityError):
            raw.execute("UPDATE jobs SET status = 'paused' WHERE id = ?", (job_id,))
        now_s = format_ts(1000.0)
        with pytest.raises(sqlite3.IntegrityError):
            raw.execute(
                "INSERT INTO jobs (queue, task, payload, status, attempts, max_attempts, "
                "run_at, created_at, updated_at) VALUES ('default', 'bad', '{}', 'queued', 0, 0, ?, ?, ?)",
                (now_s, now_s, now_s),
            )
    finally:
        raw.close()


def test_stats_reports_status_counts_and_oldest_queued_wait(tmp_path) -> None:
    store = QueueStore(tmp_path / "queue.db")
    try:
        old = store.enqueue("old", now=1000.0)
        newer = store.enqueue("newer", max_attempts=1, now=1010.0)
        waiting = store.enqueue("waiting", now=1020.0)

        # 1020 抢占 old 并完成；随后抢占 newer 并让它永久失败进入 dead
        assert store.claim_next("w1", now=1020.0, lease_seconds=30)["id"] == old
        assert store.complete(old, "w1", "ok", now=1021.0) is True
        assert store.claim_next("w2", now=1021.0, lease_seconds=30)["id"] == newer
        assert (
            store.fail(
                newer,
                "w2",
                RuntimeError("poison"),
                retryable=True,
                policy=RetryPolicy(),
                now=1022.0,
            )
            == "dead"
        )

        stats = store.stats(now=1030.0)
        assert stats["counts"] == {"queued": 1, "running": 0, "succeeded": 1, "dead": 1}
        assert stats["oldest_queued_seconds"] == pytest.approx(10.0)
        assert store.get_job(waiting)["status"] == "queued"

        # 抢占最后一个 queued 后，没有排队任务等待时间
        assert store.claim_next("w1", now=1030.0, lease_seconds=30)["id"] == waiting
        stats = store.stats(now=1031.0)
        assert stats["counts"] == {"queued": 0, "running": 1, "succeeded": 1, "dead": 1}
        assert stats["oldest_queued_seconds"] is None
        assert store.claim_next("w5", now=1031.0, lease_seconds=30) is None
    finally:
        store.close()
