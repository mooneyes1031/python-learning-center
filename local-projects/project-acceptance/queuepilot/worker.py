"""asyncio Worker：抢占、租约心跳、重试/死信迁移、结构化日志与优雅停机。"""

from __future__ import annotations

import asyncio
import inspect
import json
import logging
import random
import time
from typing import Any, Callable

from .retry import PermanentError, RetryPolicy
from .store import QueueStore

logger = logging.getLogger("queuepilot.worker")
if not logger.handlers:
    logger.addHandler(logging.NullHandler())


class SystemClock:
    def now(self) -> float:
        return time.time()


class Worker:
    """单个 worker 槽位：一次处理一个任务，可多个 Worker 指向同一个数据库文件。"""

    def __init__(
        self,
        store: QueueStore,
        handlers: dict[str, Callable[[dict[str, Any]], Any]],
        *,
        worker_id: str,
        queue: str = "default",
        clock: Any = None,
        policy: RetryPolicy | None = None,
        lease_seconds: float = 30.0,
        heartbeat_interval: float | None = None,
        poll_interval: float = 0.05,
        rand: Callable[[], float] = random.random,
        log_sink: Callable[[str], None] | None = None,
    ) -> None:
        if lease_seconds <= 0:
            raise ValueError("lease_seconds must be positive")
        if heartbeat_interval is not None and heartbeat_interval <= 0:
            raise ValueError("heartbeat_interval must be positive")
        self.store = store
        self.handlers = dict(handlers)
        self.worker_id = worker_id
        self.queue = queue
        self.clock = clock or SystemClock()
        self.policy = policy or RetryPolicy()
        self.lease_seconds = float(lease_seconds)
        self.heartbeat_interval = float(
            heartbeat_interval if heartbeat_interval is not None else lease_seconds / 3
        )
        self.poll_interval = poll_interval
        self.rand = rand
        self.log_sink = log_sink or logger.info
        self.stopping = asyncio.Event()
        self._loop_task: asyncio.Task[None] | None = None
        self._current_job: dict[str, Any] | None = None

    # ------------------------------------------------------------------ 结构化日志
    def _emit(self, **fields: Any) -> None:
        record = {"event": "job_finished", "worker_id": self.worker_id}
        record.update(fields)
        self.log_sink(json.dumps(record, ensure_ascii=False, sort_keys=True))

    # ------------------------------------------------------------------ 执行一个任务
    async def _invoke(self, task: str, payload: dict[str, Any]) -> Any:
        handler = self.handlers.get(task)
        if handler is None:
            raise PermanentError(f"no handler registered for task {task!r}")
        result = handler(payload)
        if inspect.isawaitable(result):
            result = await result
        return result

    async def _heartbeat(self, job_id: int, stop: asyncio.Event) -> None:
        """每隔 heartbeat_interval 续期一次；续期失败（租约被接管）时返回。"""
        while True:
            try:
                await asyncio.wait_for(stop.wait(), timeout=self.heartbeat_interval)
                return
            except TimeoutError:
                pass
            ok = self.store.renew_lease(
                job_id,
                self.worker_id,
                now=self.clock.now(),
                lease_seconds=self.lease_seconds,
            )
            if not ok:
                return

    async def run_once(self) -> str:
        """抢占并执行一个任务；没有可执行任务时返回 'idle'。"""
        job = self.store.claim_next(
            self.worker_id,
            self.queue,
            now=self.clock.now(),
            lease_seconds=self.lease_seconds,
        )
        if job is None:
            return "idle"

        started = self.clock.now()
        job_task = asyncio.create_task(self._invoke(job["task"], job["payload"]))
        beat_stop = asyncio.Event()
        beat_task = asyncio.create_task(self._heartbeat(job["id"], beat_stop))
        self._current_job = job
        outcome = "lease_lost"
        error_text: str | None = None
        try:
            done, _ = await asyncio.wait(
                {job_task, beat_task}, return_when=asyncio.FIRST_COMPLETED
            )
            if job_task in done and not job_task.cancelled():
                exc = job_task.exception()
                if exc is None:
                    ok = self.store.complete(
                        job["id"], self.worker_id, job_task.result(), now=self.clock.now()
                    )
                    outcome = "succeeded" if ok else "lease_lost"
                else:
                    error_text = f"{type(exc).__name__}: {exc}"
                    retryable = not isinstance(exc, PermanentError)
                    state = self.store.fail(
                        job["id"],
                        self.worker_id,
                        exc,
                        retryable=retryable,
                        policy=self.policy,
                        now=self.clock.now(),
                        rand=self.rand(),
                    )
                    if state == "queued":
                        outcome = "retried"
                    elif state == "dead":
                        outcome = "dead"
                    else:
                        outcome = "lease_lost"
            else:
                # 心跳续期失败（租约已被别的 worker 接管）：立刻停止执行，不写结果。
                job_task.cancel()
                await asyncio.gather(job_task, return_exceptions=True)
                outcome = "lease_lost"
        finally:
            if not job_task.done():
                job_task.cancel()
                await asyncio.gather(job_task, return_exceptions=True)
            beat_stop.set()
            beat_task.cancel()
            await asyncio.gather(beat_task, return_exceptions=True)
            self._current_job = None

        duration_ms = round((self.clock.now() - started) * 1000, 3)
        fields: dict[str, Any] = {
            "job_id": job["id"],
            "task": job["task"],
            "attempt": job["attempts"],
            "duration_ms": duration_ms,
            "outcome": outcome,
        }
        if error_text is not None:
            fields["error"] = error_text
        self._emit(**fields)
        return outcome

    # ------------------------------------------------------------------ 主循环与优雅停机
    async def run_forever(self) -> None:
        while not self.stopping.is_set():
            outcome = await self.run_once()
            if outcome == "idle" and not self.stopping.is_set():
                try:
                    await asyncio.wait_for(self.stopping.wait(), timeout=self.poll_interval)
                except TimeoutError:
                    pass

    def start(self) -> asyncio.Task[None]:
        if self._loop_task is None or self._loop_task.done():
            self.stopping = asyncio.Event()
            self._loop_task = asyncio.create_task(self.run_forever())
        return self._loop_task

    async def shutdown(self, grace: float = 0.5) -> bool:
        """停止抢占；宽限期内没跑完的任务取消执行并主动释放租约。

        返回 True 表示确实释放了一个未完成任务，False 表示循环在宽限期内自行结束。
        """
        if grace < 0:
            raise ValueError("grace must be >= 0")
        self.stopping.set()
        loop = self._loop_task
        if loop is None:
            return False
        try:
            await asyncio.wait_for(asyncio.shield(loop), timeout=grace)
            return False
        except TimeoutError:
            job = self._current_job
            loop.cancel()
            await asyncio.gather(loop, return_exceptions=True)
            if job is None:
                return False
            released = self.store.release_lease(
                job["id"], self.worker_id, now=self.clock.now()
            )
            if released:
                self._emit(
                    job_id=job["id"],
                    task=job["task"],
                    attempt=job["attempts"],
                    duration_ms=0.0,
                    outcome="released",
                )
            return released
