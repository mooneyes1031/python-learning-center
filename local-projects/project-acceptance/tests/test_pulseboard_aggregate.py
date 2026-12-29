"""PulseBoard 聚合验收：滑动窗口淘汰、p95 索引口径、有界样本与不可变窗口。"""

from __future__ import annotations

from dataclasses import FrozenInstanceError

import pytest

from pulseboard import MetricWindow, RouteWindow


def test_route_window_counts_errors_and_p95_index() -> None:
    window = RouteWindow(max_duration_seconds=60.0, max_samples=512)
    empty = window.snapshot("/pay", 100.0)
    assert empty == MetricWindow(route="/pay", count=0, error_count=0, p95_ms=0.0)
    assert empty.seq == 0 and empty.room == "" and empty.window_start == 0.0

    for i in range(1, 101):
        window.record(100.0 + i * 0.1, failed=(i % 10 == 0), duration_ms=float(i))
    snap = window.snapshot("/pay", 111.0)
    assert snap.route == "/pay"
    assert snap.count == 100
    assert snap.error_count == 10
    # 100 个样本升序 1..100，下标 int(100 * 0.95) = 95 → 第 96 个值
    assert snap.p95_ms == 96.0

    # 元数据字段（seq/room/window_start）可由调用方带入
    decorated = window.snapshot("/pay", 111.0, seq=7, room="payments", window_start=100.0)
    assert (decorated.seq, decorated.room, decorated.window_start) == (7, "payments", 100.0)
    assert (decorated.count, decorated.error_count, decorated.p95_ms) == (100, 10, 96.0)


def test_route_window_eviction_boundary_and_live_p95() -> None:
    window = RouteWindow(max_duration_seconds=60.0, max_samples=10)
    window.record(0.0, False, 1000.0)
    window.record(60.0, True, 20.0)

    # now=60：cutoff=0，t=0 的事件恰好等于截止时间仍保留
    snap = window.snapshot("/x", 60.0)
    assert (snap.count, snap.error_count, snap.p95_ms) == (2, 1, 1000.0)  # [20, 1000] 下标 1

    # 超过 cutoff 后 t=0 的事件被淘汰，p95 只统计仍在窗口内的样本
    snap = window.snapshot("/x", 60.001)
    assert (snap.count, snap.error_count, snap.p95_ms) == (1, 1, 20.0)

    window.record(61.0, False, 30.0)
    assert window.snapshot("/x", 120.0).count == 2  # cutoff=60：60 与 61 都保留
    assert window.snapshot("/x", 120.5).count == 1  # cutoff=60.5：淘汰 t=60
    gone = window.snapshot("/x", 250.0)
    assert (gone.count, gone.error_count, gone.p95_ms) == (0, 0, 0.0)


def test_route_window_p95_is_bounded_to_most_recent_samples() -> None:
    window = RouteWindow(max_duration_seconds=3600.0, max_samples=100)
    for i in range(1, 201):
        window.record(float(i), False, float(i))
    snap = window.snapshot("/search", 200.0)
    assert snap.count == 200  # 计数统计整个时间窗口
    # p95 只使用最近 100 个耗时 101..200，第 96 个（下标 95）是 196
    assert snap.p95_ms == 196.0

    window2 = RouteWindow(max_duration_seconds=60.0, max_samples=20)
    for value in (50.0, 10.0, 40.0, 20.0, 30.0):
        window2.record(1.0, False, value)
    # 升序 [10,20,30,40,50]，下标 int(5 * 0.95) = 4 → 50
    assert window2.snapshot("/small", 1.0).p95_ms == 50.0

    with pytest.raises(FrozenInstanceError):
        snap.count = 1  # type: ignore[misc]
    with pytest.raises(ValueError):
        RouteWindow(max_duration_seconds=0)
    with pytest.raises(ValueError):
        RouteWindow(max_samples=0)
    with pytest.raises(ValueError):
        window.record(1.0, False, -1.0)
