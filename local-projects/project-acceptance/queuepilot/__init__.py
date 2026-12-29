"""QueuePilot 参考实现：可恢复的后台任务队列（标准库 sqlite3 + asyncio）。

这个包按 `src/data/projects/jobQueue.ts` 的规范实现最小可验收版本，
配套 `tests/test_queuepilot_store.py`、`test_queuepilot_worker.py` 逐条验收。
"""

from .retry import PermanentError, RetryableError, RetryPolicy
from .store import QueueStore, parse_ts
from .worker import SystemClock, Worker

__all__ = [
    "PermanentError",
    "QueueStore",
    "RetryableError",
    "RetryPolicy",
    "SystemClock",
    "Worker",
    "parse_ts",
]
