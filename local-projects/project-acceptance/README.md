# 规范驱动项目验收测试包（QueuePilot / VaultDrop / PulseBoard）

这里把课程里三个“规范驱动”项目落成了**可本机执行的 pytest 验收测试**，并附上三份**最小参考实现**：

| 项目 | 规范来源 | 参考实现 | 验收用例 |
| --- | --- | --- | --- |
| QueuePilot（可恢复任务队列） | `src/data/projects/jobQueue.ts` | `queuepilot/` | 16 条（`tests/test_queuepilot_store.py` 10 + `tests/test_queuepilot_worker.py` 6） |
| VaultDrop（文件保险库） | `src/data/projects/vaultDrop.ts` | `vaultdrop/` | 9 条（`tests/test_vaultdrop_core.py` 5 + `tests/test_vaultdrop_service.py` 4） |
| PulseBoard（实时指标看板） | `src/data/projects/pulseBoard.ts` | `pulseboard/` | 30 条（`test_pulseboard_tickets/aggregate/connection/hub/api.py` 共 5 个文件） |

共 55 条用例。本机（Windows、Python 3.14）实测 **54 passed + 1 skipped**：跳过的是 `safe_join` 的符号链接逃逸用例——未开启 Windows 开发者模式的机器没有创建符号链接的权限，测试自动 skip 并给出原因；Linux/macOS 或开启开发者模式后 55 条全部通过。其余 54 条在 Windows 上全部真实执行。

> 参考实现是最小可验收版本（单进程、SQLite 文件库、内存票据/房间表），不是生产级成品；它同时承担“题解可参考”的角色——先自己写，卡住时对照实现和测试定位契约。

## 运行方式

要求 Python 3.11+。测试依赖只有 `fastapi`、`httpx`（TestClient）、`python-multipart`（`UploadFile`）与 `pytest`：

```powershell
# Windows PowerShell
cd local-projects\project-acceptance
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-lock.txt
.\.venv\Scripts\python.exe -m pytest -q
```

```bash
# macOS / Linux
cd local-projects/project-acceptance
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-lock.txt
python -m pytest -q
```

- `requirements-lock.txt` 是固定版本的完整依赖闭包（已在全新 venv 中按这份文件安装并跑通全部用例）；`requirements.txt` 是只写下限的宽松版本。
- `pyproject.toml` 里配置了 `testpaths = ["tests"]`、`pythonpath = ["."]`、`addopts = "-q -p no:cacheprovider"`，因此在当前目录直接 `python -m pytest` 即可，不产生 `.pytest_cache`。
- 异步逻辑统一用 `asyncio.run(...)` 驱动，不需要 `pytest-asyncio`/`anyio` 插件；FastAPI 路由全部通过 `TestClient` 在进程内测试，不启动 uvicorn、不占端口。
- 时间相关逻辑全部注入 `FakeClock` 或使用毫秒级超时，没有几十秒的真实 `sleep`；只需几秒即可跑完整套。

## 用同一套测试验收你自己的实现

三个包刻意使用不同的顶层包名（`queuepilot`、`vaultdrop`、`pulseboard`），而不是规范示例里的 `app`——这样它们能共存于同一个 pytest 会话，不会出现 `app.tickets` / `app.hub` 互相覆盖。

最简单的替换方式：

1. 复制或新建一个工作目录，只保留 `tests/`、`pyproject.toml` 与依赖文件。
2. 按下面列出的公开接口实现你自己的 `queuepilot/`、`vaultdrop/`、`pulseboard/` 包。
3. 运行 `python -m pytest -q`。测试只依赖下面列出的模块路径、接口与属性（例如 `conn.queue`、`conn.closed_event`、`room.lock`、`room.subscribers`、`hub.connections`、`hub.tickets`、`hub.stopping`），不调用参考实现的私有辅助函数。

也可以把 `tests/` 拷进你自己的项目，改 `pyproject.toml` 的 `pythonpath` 指向你的源码根目录（测试用 `from queuepilot import ...` 这类绝对导入）。

## 三个项目的验收契约

### QueuePilot：`queuepilot/`

规范要求：SQLite 持久化任务队列、`BEGIN IMMEDIATE` 原子抢占、租约 + 心跳、可重试/永久失败分类、死信、幂等结果与结构化日志。

公开接口（`from queuepilot import ...`）：

- `RetryPolicy(base_seconds=5.0, factor=2.0, cap_seconds=300.0, jitter=0.2)`：`delay_for(attempts, rand)`，`attempts` 从 1 起；`raw = min(base * factor ** (attempts - 1), cap)`，结果在 `[raw * (1 - jitter), raw * (1 + jitter)]` 内按 `rand ∈ [0, 1]` 线性插值。非法参数抛 `ValueError`。
- `RetryableError` / `PermanentError`：处理器抛出 `PermanentError`（或未注册 handler）直接进死信；其他异常按可重试处理。
- `QueueStore(db_path)`：每个实例一条独立连接（`isolation_level=None`、WAL、`busy_timeout=5000`、外键开启）。
  - `enqueue(task, payload=None, *, queue='default', max_attempts=5, run_at=None, now=None) -> int`
  - `get_job(job_id)` / `get_result(job_id)` / `events(job_id=None)` / `stats(*, now=None)`（`counts` 含 `queued/running/succeeded/dead`，`oldest_queued_seconds` 无排队任务时为 `None`）
  - `claim_next(worker_id, queue='default', *, now=None, lease_seconds=30.0) -> dict | None`：按 `run_at, id` 取到点的 `queued` 任务或租约已过期的 `running` 任务，`attempts += 1`；返回 dict 含 `id, queue, task, payload, attempts, max_attempts, worker_id, lease_expires_at`（SQL 列名是 `locked_by`，返回前归一化为 `worker_id`）。
  - `renew_lease(job_id, worker_id, *, now=None, lease_seconds=30.0) -> bool`、`release_lease(job_id, worker_id, *, now=None) -> bool`
  - `record_result(job_id, value, *, now=None) -> bool`（`job_id` 主键冲突不覆盖）、`complete(job_id, worker_id, value=None, *, now=None) -> bool`
  - `fail(job_id, worker_id, error, *, retryable, policy, now=None, rand=0.5) -> 'queued' | 'dead' | None`
  - 时间口径：所有 `now` / `run_at` 参数都是 epoch 秒（float，`None` 取当前时间）；写库时转成 UTC 定宽字符串（`YYYY-MM-DDTHH:MM:SS.ffffffZ`）以支持 SQLite 字符串比较，返回的 job dict 里 `run_at`、`lease_expires_at` 保留该字符串。
  - 事件类型：`enqueued`、`claimed`、`lease_expired`、`retried`、`succeeded`、`dead`、`released`。
- `Worker(store, handlers, *, worker_id, queue='default', clock=None, policy=None, lease_seconds=30.0, heartbeat_interval=None, poll_interval=0.05, rand=..., log_sink=None)`：
  - `await run_once() -> 'idle' | 'succeeded' | 'retried' | 'dead' | 'lease_lost'`；`start()` / `run_forever()` / `await shutdown(grace=0.5) -> bool`。
  - handler 可为同步或异步函数；心跳按 `lease_seconds / 3` 的间隔续期，续期失败（租约被接管）立即取消 handler 并返回 `lease_lost`，不写结果。
  - 每次执行输出一行 JSON 日志：`event='job_finished'`、`worker_id`、`job_id`、`task`、`attempt`、`duration_ms`、`outcome`，失败时附 `error`；停机释放未完成任务时 `outcome='released'`。
  - 优雅停机：`shutdown(grace)` 等宽限期内当前任务自然结束（返回 `False`）；超时则取消执行、把任务退回 `queued` 并清空租约、记录 `released` 事件与日志（返回 `True`）。

验收覆盖：退避/上限/抖动边界与参数校验；双线程 barrier 原子抢占；按队列、`run_at`、id 排序；租约过期接管与老持有者失去写权限；续期/释放权限；结果幂等不覆盖；可重试失败按退避重试到 `max_attempts` 进入 `dead`；永久失败直接 `dead`；数据库 `CHECK` 约束；统计口径；worker 成功/失败分类/租约被抢/心跳续期/心跳丢失取消/宽限期停机两场景。

### VaultDrop：`vaultdrop/`

规范要求：路径穿越防护、流式上传按 SHA-256 内容寻址去重、SQLite 元数据引用计数、HMAC 签名短时下载 URL 与 FastAPI 接口。

公开接口（`from vaultdrop import ...`）：

- `safe_join(root, *parts) -> Path`：`resolve()` 后必须仍在 `root` 内；拒绝 `..`、绝对路径、字符串前缀绕过（`/data/objects-evil`）与指向外部的符号链接；逃逸抛 `ValueError`。
- `store_stream(stream, root, max_bytes) -> (sha256, size)`：64 KiB 分块边读边算哈希，写入 `root/tmp/up-*` 临时文件；超过 `max_bytes` 立刻抛 `FileTooLarge`、不读剩余流并删临时文件；目标 `root/objects/<sha[:2]>/<sha>` 已存在则删临时文件（去重），否则 `os.replace` 原子改名。`max_bytes` 允许为 0（仅允许空文件）。
- `sign(secret, file_id, owner_id, expires) -> str`（HMAC-SHA256 十六进制）、`verify(secret, file_id, owner_id, expires, sig, *, now=None) -> bool`（`expires < now` 才算过期，`expires == now` 仍有效；恒定时间比较）、`signed_download_path(secret, file_id, owner_id, ttl=300, *, now=None) -> str`，形如 `/files/<file_id>/content?owner=&expires=&sig=`。
- `clean_filename(name) -> str`：只取 basename（同时处理 `/` 与 `\`）、去首尾空白；空名、`.`、`..`、长度 > 120、含控制字符抛 `ValueError`。
- `VaultService(data_dir, secret_key, *, max_bytes=20*1024*1024, now_fn=None)`：每次操作新开 SQLite 连接，`BEGIN IMMEDIATE` 事务内更新 `blobs.ref_count` 与 `files`。
  - `upload(owner_id, filename, stream, content_type=None) -> dict`：先校验 owner（去空白后非空）/文件名，再落盘，再在事务内 upsert `blobs`（`ref_count + 1`）并插入 `files`；`content_type` 去空白后为空时回落为 `application/octet-stream`；返回 `id, owner_id, filename, sha256, size, content_type, created_at`。
  - `get_file(file_id)`、`blob_info(sha256)`（附 `object_exists`；对象清理后 `blobs` 行保留为 `ref_count=0`，`blob_info` 仍可查到）。
  - `create_signed_url(file_id, owner_id, *, ttl=300, now=None) -> str`：不存在或非本人抛 `FileNotFoundError`。
  - `resolve_download(file_id, owner, expires, sig, *, now=None) -> (record, blob_path)`：文件不存在/已删/不属于该 owner → `FileNotFoundError`（HTTP 404，不泄露存在性）；签名或时间错 → `PermissionError`（HTTP 403）；磁盘路径永远由 `sha256` 拼出，与用户文件名无关。
  - `delete_file(owner_id, file_id) -> bool`：逻辑删除并递减 `ref_count`；归零且提交后再确认一次，仍为 0 才删除磁盘对象并保留 `ref_count=0` 的 `blobs` 行（再次上传相同内容时从 0 增回 1 并重建对象），返回 `True` 表示清理了对象；找不到/非本人/已删抛 `LookupError`。
- `create_app(data_dir, secret_key, *, max_bytes=..., now_fn=None) -> FastAPI`：
  - `POST /files`（`X-Owner-Id` 必填，清洗为 422；multipart 字段名 `file`）→ 201 `{id, filename, size, sha256, content_type}`；超限 413；非法文件名/owner 422。
  - `POST /files/{file_id}/signed-url?ttl=300`（`X-Owner-Id`）→ 200 `{url, expires_in}`；非本人/不存在 404；缺 header 422。
  - `GET /files/{file_id}/content?owner=&expires=&sig=` → 200 流式响应（`Content-Length`、`X-Content-Type-Options: nosniff`、`Content-Disposition` 使用 `<file_id>.bin`，不暴露原始文件名）；不存在/非本人 404；签名错/过期 403；缺参数 422。

验收覆盖：路径穿越/前缀绕过/符号链接；流式分块与超限早停、`max_bytes` 参数校验、临时文件清理、内容寻址去重（含空文件与 0 上限）；`clean_filename` 双分隔符清洗、控制字符/超长拒绝与空白 owner 422；签名篡改/换密钥/换字段/过期边界/URL 编码与 `ttl` 校验；同名内容跨 owner 共享 blob；删除第一个引用保留对象、归零清理对象但保留 `ref_count=0` 的 `blobs` 行、再次上传从 0 增回 1、重复删除与删除后下载；`resolve_download` 的 404/403 语义；API 全流程状态码与响应头、`now_fn` 控制过期。

### PulseBoard：`pulseboard/`

规范要求：一次性 HMAC 连接票据、每连接有界发送队列与慢消费者背压、App 层 ping/pong 心跳、`asyncio.Lock` 只保护房间内存状态、游标补发历史与 `resync`、FastAPI lifespan 优雅停机。

公开接口（`from pulseboard import ...`）：

- `issue_ticket(secret, user_id, ttl=30, now=None) -> str`、`verify_ticket(secret, ticket, now=None) -> str | None`：格式 `user_id:expires:nonce:sig`（HMAC-SHA256）；`expires < now` 过期（`expires == now` 仍有效）；`user_id` 不能为空、含 `:`、含控制字符或超过 64 字符。`TicketStore(secret, ttl=30, *, now_fn=None)`：线程安全，`issue(user_id, *, now=None)`、`consume(ticket, *, now=None)` 在一次调用内完成校验 + 作废 nonce，同一票据并发消费只有一个成功；过期条目会自动清理（内部实现细节，不要求特定字段名）。
- `RouteWindow(max_duration_seconds=60.0, max_samples=512)`：`record(now, failed, duration_ms)`、`snapshot(route, now, *, seq=0, room='', window_start=0.0) -> MetricWindow`；`MetricWindow` 是不可变 dataclass（`route, count, error_count, p95_ms, seq, room, window_start`）。事件时间戳 `< now - max_duration` 才淘汰（恰好等于截止时间保留）；p95 只统计仍在时间窗口内、最多最近 `max_samples` 个耗时，升序下标 `min(len - 1, int(len * 0.95))`；空窗口 p95 为 `0.0`。
- `Connection(id, user_id, ws, *, max_queue_size=64, max_dropped=20)`：属性 `id, user_id, ws, rooms, queue, dropped, closed, close_code, close_reason, finish_message, closed_event, pong_event`：
  - `offer(message) -> bool`：同步非阻塞；已关闭返回 `False`；队列满时淘汰最旧一条（并 `task_done`），`dropped += 1` 后放入最新一条；`dropped > max_dropped` 时调用 `request_close(1008, 'slow_consumer', {'type': 'closed', 'reason': 'slow_consumer'}, flush=False)`。
  - `request_close(code, reason, finish_message=None, *, flush=True)`：幂等，只保留第一次关闭信息，并唤醒 sender。
  - `sender()`：唯一写业务消息的协程；正常出队发送；关闭时若 `flush=True` 先排空队列再发 `finish_message` 并 `ws.close(code, reason)`，若 `flush=False` 直接丢弃积压队列再发收尾消息并关闭。取消时向上抛 `CancelledError`。
  - `send_control(message)`：心跳等控制消息绕过有界队列，但与 sender 共用发送锁，避免并发写同一 WebSocket。
- `HeartbeatTracker(timeout=10.0, max_misses=2)`：校验 `timeout > 0`、`max_misses` 为正整数（非 `bool`）；`ping_sent()`、`pong_received() -> bool`（只有正在等待 pong 时有效，并清零连续 miss；迟到 pong 无效）、`record_timeout() -> bool`（累计 miss，达到 `max_misses` 返回 `True` 应关闭）。`heartbeat_loop(conn, *, interval=15.0, timeout=10.0, max_misses=2, clock=..., wall_clock=...)` 周期性调用 `conn.send_control({"type": "ping", "ts": wall_clock()})`，客户端回 `{"type": "pong"}` 时由接收循环设置 `conn.pong_event`；连续超时阈值后 `request_close(1001, 'heartbeat_timeout', {'type': 'closed', 'reason': 'heartbeat_timeout'})`，发送 ping 抛异常时 `request_close(1001, 'heartbeat_send_failed', None)` 并退出；`conn.closed` 置位时循环尽快退出。
- `Room(name, *, history_limit=300)`：属性 `name, seq, history, subscribers, lock`（`asyncio.Lock`）；`seq` 单调递增；`publish(window)` 在锁内递增 seq、追加 `{"type": "metric", "room": name, "seq": seq, **window}` 到环形历史并复制订阅者快照，**释放锁后**才逐个 `conn.offer(message)`；`subscribe(conn)` 返回历史副本；`unsubscribe(conn)`；`unsubscribe_nowait(conn)` 供断开路径同步清理。
- `replay_plan(history, after, current_seq) -> ReplayPlan(action, messages, reason)`：
  - `after > current_seq` → `resync/cursor_ahead`；`after == current_seq` → 空 `replay`；
  - 历史为空且 `after < current_seq` → `resync/cursor_too_old`；
  - `after < history[0]['seq'] - 1` → `resync/cursor_too_old`；
  - 否则 `replay` 所有 `seq > after` 的历史消息（副本）。
- `MetricHub(*, secret=None, history_limit=300, queue_size=64, max_dropped=20, ticket_ttl=30)`：`rooms`、`tickets`、`connections`、`stopping`；`get_room`、`register(user_id, ws)`、`start_sender(conn)`、`publish(room, window)`（`stopping` 时抛 `RuntimeError`）、`cleanup(conn)`、`cleanup_nowait(conn)`、`await shutdown(grace=0.5)`：设置 `stopping`，对所有连接 `request_close(1001, 'server_shutdown', {'type': 'shutdown'})`，等待 sender 至多 `grace`；超时未结束的取消并强制 `ws.close(1001, 'server_shutdown')`。
- `create_app(*, secret=None, history_limit=300, queue_size=64, max_dropped=20, ticket_ttl=30, shutdown_grace=0.5, heartbeat_interval=15.0, heartbeat_timeout=10.0, heartbeat_max_misses=2)`：
  - `POST /tickets`（`X-User-Id`，去首尾空白；不合法 422）→ `{ticket, expires_in, user_id}`。
  - `POST /rooms/{room}/publish`（room 长度 1–40；JSON `route` 非空、`count/error_count >= 0`、`p95_ms >= 0`，否则 422）→ `{seq}`；`hub.stopping` 时 503。
  - `WS /ws/metrics?room=&ticket=&after=`：`stopping` → accept 前 `close(1013, 'server shutting down')`；无效/过期/重放票据 → accept 前 `close(4401, 'invalid ticket')`；成功后 `accept` → 发 `{"type":"hello","room":...,"seq":...}` → 若带 `after`，按 `replay_plan` 先发补发的 metric 或 `{"type":"resync","reason":...}` → 启动 sender 与心跳任务 → 实时推送；客户端发 `{"type":"pong"}` 回应心跳。断开/取消时 endpoint 在同一轮事件循环里同步取消后台任务并退订、移除连接。
  - lifespan 退出时 `await hub.shutdown(grace=shutdown_grace)`。

验收覆盖：票据签名/过期边界/字段篡改/格式校验、线程池并发一次性消费；窗口计数、错误数、p95 下标、时间淘汰边界、近 N 个样本上限、不可变窗口；队列满丢最旧保留最新、慢消费者超阈值关闭且只收到 closed 通知、正常关闭先排空队列再发 shutdown、sender 等待/取消、心跳状态机与循环（正常 pong 存活、连续 miss 关闭）；房间扇出单调 seq、历史副本、锁在 offer 前释放、并发发布与订阅变更；`replay_plan` 全部分支；hub 发布/清理/停机（宽限期排空 vs 卡住强制关闭）、慢消费者隔离；API 校验、WebSocket 握手 4401/1013、直播推送、按游标补发、`resync`、空历史房间、`history_limit=0`、pong 保活、不回 pong 触发心跳关闭。

## 与规范示例的差异与边界（诚实标注）

- **PulseBoard 慢消费者阈值**：规范步骤 7 的示例现在显式传 `max_dropped=1` 并断言连续 `offer` 4 次后 `dropped == 2`、`closed is True`，与步骤 2 的文字“`dropped` 严格大于 `max_dropped`（默认 20）才关闭”一致；验收测试同样通过显式传入较小的 `max_dropped` 精确覆盖该边界，而不是依赖默认值。
- **PulseBoard 契约对齐**：规范示例已补齐 `Connection.pong_event` / `send_control` / 共享发送锁、`Room(history_limit=...)` / `subscriber_count` / `unsubscribe_nowait`、`ReplayPlan` 与 `replay_plan`、关键字参数化的 `heartbeat_loop`，以及 `hello → replay_plan → sender/心跳` 的 WebSocket 路由顺序；参考实现与测试断言保持一致。
- **TestClient 取消语义**：`TestClient` 关闭 WebSocket 时几乎立刻取消 endpoint 任务，因此 `pulseboard/main.py` 在断开/取消路径上使用同步清理（`cleanup_nowait`），不在 `finally` 里 `await`；真实 uvicorn 下同样成立且更干净。这是验收过程中发现的真实坑，已体现在参考实现里。
- **QueuePilot 心跳/时间**：租约、退避、窗口与心跳都不依赖真实长睡眠：store/worker 测试注入 `FakeClock`（`now()` 返回 epoch 秒、`advance(seconds)` 推进）或传入 `now=`，心跳循环用毫秒级间隔验证；验收测试自带时间字符串解析 helper，不依赖实现的私有属性或辅助函数；真实网络下长租约的时钟漂移不在本机验证范围。
- **VaultDrop 契约对齐**：规范示例与参考实现一致地校验 `max_bytes`（非负整数、非 `bool`）、`ttl`（正整数、非 `bool`）；`clean_filename` 同时处理 `/` 与 `\` 并拒绝控制字符；`signed_download_path` / `verify` 支持注入 `now` 且 `now` 为关键字参数；`delete_file` 只删磁盘对象、保留 `ref_count=0` 的 `blobs` 行，再次上传从 0 增回 1。
- **PulseBoard 多实例与持久化**：票据已用集合、房间、订阅表都在单进程内存中，服务重启即清空；多实例需要 Redis Pub/Sub 或 Streams，不在本验收包范围。
- **未在本机实测的边界**：本机没有 Docker 与 PostgreSQL，也没有真实 Redis/TLS 终止代理。因此以下内容**未实测**，只按规范做了接口级/单元级验收，前端相应项目保持“规范驱动”状态并明确标注：
  - 任何 Dockerfile / docker compose 构建与容器内运行；
  - PostgreSQL 版任务队列或 PostgreSQL 存储；
  - Redis 多实例房间扇出与分布式游标；
  - 真实 `wss://` / 反向代理 / 浏览器端长连接与 k6 1000 并发压测；
  - GitHub Actions 云端运行（本机用相同命令 + `requirements-lock.txt` 在全新 venv 验证）。
- **VaultDrop 存储**：对象存储是本地文件系统；`delete_file` 的“归零后确认再删”在单进程内可避免与并发上传竞争，但多进程同时上传/删除同一内容的极端竞态需要数据库行锁或对象存储版本化，不在本验收包范围。
- **版本差异**：`requirements-lock.txt` 固定了本机验证过的版本（Python 3.14、FastAPI 0.168.4、Starlette 1.11.2、Pydantic 2.14.4、pytest 9.2.0 等）。更新依赖后请先重跑 `python -m pytest -q` 再更新锁文件。

## 与根项目/CI 的关系

- 前端“项目”页面与三个项目的规范详情会提示本目录的验收测试包位置，并说明 Docker/PostgreSQL/多实例等未实测边界。
- 根 CI `.github/workflows/ci.yml` 新增 `project-acceptance` job：Python 3.12、安装 `local-projects/project-acceptance/requirements-lock.txt`，在 `local-projects/project-acceptance` 目录执行 `python -m pytest -q`。
- 本机等价验证：在全新 venv 中仅安装 `requirements-lock.txt` 后执行 `python -m pytest -q`，得到 54 passed + 1 skipped。
