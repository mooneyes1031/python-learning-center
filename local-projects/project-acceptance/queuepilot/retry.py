"""失败分类与指数退避策略。"""

from __future__ import annotations

from dataclasses import dataclass


class RetryableError(Exception):
    """可重试错误：网络抖动、依赖暂时不可用等，稍后重试可能成功。"""


class PermanentError(Exception):
    """永久失败：参数错误、资源不存在等，重试没有意义。"""


@dataclass(frozen=True)
class RetryPolicy:
    base_seconds: float = 5.0
    factor: float = 2.0
    cap_seconds: float = 300.0
    jitter: float = 0.2

    def __post_init__(self) -> None:
        if self.base_seconds <= 0:
            raise ValueError("base_seconds must be positive")
        if self.factor < 1:
            raise ValueError("factor must be >= 1")
        if self.cap_seconds <= 0:
            raise ValueError("cap_seconds must be positive")
        if not 0.0 <= self.jitter <= 1.0:
            raise ValueError("jitter must be between 0 and 1")

    def delay_for(self, attempts: int, rand: float) -> float:
        """计算第 `attempts` 次失败后的等待秒数（attempts 从 1 开始）。

        raw = min(base * factor ** (attempts - 1), cap)，再在
        [raw * (1 - jitter), raw * (1 + jitter)] 内按 rand ∈ [0, 1] 线性插值。
        """
        if isinstance(attempts, bool) or not isinstance(attempts, int) or attempts < 1:
            raise ValueError("attempts must be an integer >= 1")
        if isinstance(rand, bool) or not isinstance(rand, (int, float)) or not 0.0 <= rand <= 1.0:
            raise ValueError("rand must be between 0 and 1")
        raw = min(self.base_seconds * self.factor ** (attempts - 1), self.cap_seconds)
        spread = raw * self.jitter
        return raw - spread + rand * spread * 2
