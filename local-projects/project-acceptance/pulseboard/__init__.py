"""PulseBoard 参考实现：一次性票据、滑动窗口聚合、有界队列背压与 WebSocket 扇出。

按 `src/data/projects/pulseBoard.ts` 的规范实现最小可验收版本，
配套 `tests/test_pulseboard_*.py` 逐条验收。
"""

from .aggregate import MetricWindow, RouteWindow
from .connection import Connection, HeartbeatTracker, heartbeat_loop
from .hub import MetricHub, ReplayPlan, Room, replay_plan
from .main import create_app
from .tickets import TicketStore, issue_ticket, verify_ticket

__all__ = [
    "Connection",
    "HeartbeatTracker",
    "MetricHub",
    "MetricWindow",
    "ReplayPlan",
    "Room",
    "RouteWindow",
    "TicketStore",
    "create_app",
    "heartbeat_loop",
    "issue_ticket",
    "replay_plan",
    "verify_ticket",
]
