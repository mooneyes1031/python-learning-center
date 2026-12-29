"""纯函数滑动窗口聚合：按时间淘汰事件、有界样本计算 p95。"""

from __future__ import annotations

from collections import deque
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
    """单个 route 的滑动窗口。

    - 事件时间戳早于 `now - max_duration_seconds` 时被淘汰（恰好等于截止时间仍保留）；
    - p95 只统计仍在时间窗口内、且不超过最近 `max_samples` 个耗时样本；
    - 空窗口的 p95 为 0.0；所有计算不依赖事件循环，可以直接单测。
    """

    def __init__(self, max_duration_seconds: float = 60.0, max_samples: int = 512) -> None:
        if isinstance(max_duration_seconds, bool) or max_duration_seconds <= 0:
            raise ValueError("max_duration_seconds must be positive")
        if isinstance(max_samples, bool) or not isinstance(max_samples, int) or max_samples < 1:
            raise ValueError("max_samples must be a positive integer")
        self.max_duration = float(max_duration_seconds)
        self.max_samples = max_samples
        self.events: deque[tuple[float, bool, float]] = deque()

    def __len__(self) -> int:
        return len(self.events)

    def record(self, now: float, failed: bool, duration_ms: float) -> None:
        if duration_ms < 0:
            raise ValueError("duration_ms must be non-negative")
        self.events.append((float(now), bool(failed), float(duration_ms)))
        self._evict(float(now))

    def _evict(self, now: float) -> None:
        cutoff = now - self.max_duration
        while self.events and self.events[0][0] < cutoff:
            self.events.popleft()

    def snapshot(
        self,
        route: str,
        now: float,
        *,
        seq: int = 0,
        room: str = "",
        window_start: float = 0.0,
    ) -> MetricWindow:
        self._evict(float(now))
        count = len(self.events)
        error_count = sum(1 for _, failed, _ in self.events if failed)
        if count == 0:
            p95 = 0.0
        else:
            recent = list(self.events)[-self.max_samples :]
            ordered = sorted(duration_ms for _, _, duration_ms in recent)
            index = min(len(ordered) - 1, int(len(ordered) * 0.95))
            p95 = ordered[index]
        return MetricWindow(
            route=route,
            count=count,
            error_count=error_count,
            p95_ms=p95,
            seq=seq,
            room=room,
            window_start=window_start,
        )
