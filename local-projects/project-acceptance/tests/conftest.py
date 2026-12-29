"""三个规范驱动项目验收测试共用的最小工具。"""

from __future__ import annotations

from datetime import datetime, timezone


def format_ts(epoch: float) -> str:
    """把 epoch 秒格式化为契约约定的定宽 UTC 字符串（测试自带，不依赖被测实现）。"""
    return datetime.fromtimestamp(epoch, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def parse_ts(value: str) -> float:
    """解析契约约定的定宽 UTC 时间字符串为 epoch 秒。"""
    return (
        datetime.strptime(value, "%Y-%m-%dT%H:%M:%S.%fZ")
        .replace(tzinfo=timezone.utc)
        .timestamp()
    )


class FakeClock:
    """确定性时钟：测试里不真的等待几十秒，只推进这个对象的读数。"""

    def __init__(self, start: float = 1_800_000_000.0) -> None:
        self._now = float(start)

    def now(self) -> float:
        return self._now

    def advance(self, seconds: float) -> float:
        self._now += seconds
        return self._now
