import type { Project } from '@/types/content'

export const vaultDropProject: Project = {
  slug: 'vaultdrop',
  title: 'VaultDrop：文件上传、去重与访问控制服务',
  subtitle: '从流式接收、路径穿越防护到内容寻址与签名下载：把文件服务的安全边界写进代码',
  level: '实战',
  duration: '5–7 小时',
  stack: ['Python 3.12+', 'FastAPI', 'Pydantic v2', 'sqlite3', 'pytest', 'Docker'],
  runnable: {
    status: 'spec',
    label: '规范驱动 · 8 个步骤',
    detail:
      '练习场里的 safe-join、validate-signup、parse-pagination、inspect-value 已经覆盖了路径穿越防护、边界校验与分页参数；再按下面的步骤在本地实现服务，每一步都有可执行的验收口径。验收测试包与最小参考实现位于 local-projects/project-acceptance/（vaultdrop/ 与 tests/test_vaultdrop_*.py，共 9 条用例），可运行 python -m pytest -q 用同一套测试验收自己的实现；Docker 镜像构建未在本机实测。',
  },
  summary:
    '实现一个多租户文件服务：上传时边接收边计算 SHA-256 与大小上限，内容寻址落盘并去重；下载永远不直接拼接客户端文件名，而是通过对象 ID 查到存储键，再用带过期时间的 HMAC 签名 URL 授权访问。重点不是“能传文件”，而是路径、大小、类型、归属和过期时间每一条边界都能被测试证明。',
  outcomes: [
    '能用 Path.resolve() + is_relative_to() 把用户提供的路径关在根目录内，并拒绝符号链接逃逸',
    '能用流式分块接收上传，在超过大小上限时立刻中断，而不是先读完整个文件再判断',
    '能按内容哈希（SHA-256）存储对象，实现秒传、去重与引用计数，并解释删除时的竞态',
    '能用 HMAC 签名 URL 实现有时效的只读下载，且比较签名时使用恒定时间比较',
    '能把元数据放在 SQLite、把文件内容放在存储目录，两者通过事务与补偿逻辑保持一致',
    '能用 pytest 覆盖路径穿越、超限上传、越权下载、过期签名与重复秒传',
  ],
  architecture: [
    '应用工厂 create_app(data_dir, secret_key)：元数据库与对象目录都在 data_dir 下，测试用 tmp_path 注入隔离环境',
    '路由层只负责 HTTP 协议：UploadFile 接收字节流，StreamingResponse 分块回传下载，不把整文件读进内存',
    '存储层 BlobStore 负责内容寻址：对象路径为 data_dir/objects/<sha256[:2]>/<sha256>，文件名从不来自用户输入',
    '元数据层 SQLite 保存 files(id, owner_id, filename, sha256, size, content_type, created_at) 与 blobs(sha256, size, ref_count)',
    '权限层：文件归属 owner_id；下载必须先通过签名 URL 验证，或由已认证的属主直接请求，不能凭猜 ID 访问',
    '可观测性：结构化日志记录 file_id、owner_id、size、sha256 前缀与耗时，绝不记录签名密钥或完整下载令牌',
  ],
  dataModel: [
    {
      name: 'files',
      kind: 'table',
      example: 'id, owner_id, filename, sha256, size, content_type, created_at, deleted_at',
      purpose: '逻辑文件记录：归属某个 owner，文件名仅用于展示与 Content-Disposition，不参与存储路径',
    },
    {
      name: 'blobs',
      kind: 'table',
      example: 'sha256 PRIMARY KEY, size, ref_count, created_at',
      purpose: '物理对象引用计数；与 files 在同一事务里增减，ref_count 归零并复核后删除磁盘对象，保留 ref_count=0 的 blobs 行',
    },
    {
      name: 'uploads',
      kind: 'table',
      example: 'id, owner_id, filename, declared_size, received_size, temp_path, status',
      purpose: '进行中的上传（可选）：超限或中止时据此清理临时分块文件',
    },
    {
      name: 'data_dir/objects',
      kind: 'directory',
      example: 'objects/9f/9f86d081...  (文件内容，按 sha256 前两位分桶)',
      purpose: '内容寻址存储；目录分片避免单目录文件过多，写入先落临时文件再 os.replace 原子改名',
    },
  ],
  steps: [
    {
      title: '1. 先写安全的路径解析函数',
      text:
        '所有“把用户给的名字拼到目录里”的地方都必须经过同一个函数：`safe_join(root, *parts)`。先 `resolve()` 成绝对路径，再用 `is_relative_to(root.resolve())` 判断是否仍在根目录内；遇到绝对路径、`..` 或指向根目录外的符号链接一律抛 `ValueError`。不要用字符串 `startswith` 判断，因为 `/data/objects-evil` 会骗过 `/data/objects` 的前缀检查。',
      code: {
        lang: 'python',
        title: 'app/paths.py',
        code: `from pathlib import Path

def safe_join(root: Path, *parts: str) -> Path:
    base = root.resolve()
    candidate = base.joinpath(*parts).resolve()
    if not candidate.is_relative_to(base):
        raise ValueError("path escapes root")
    return candidate`,
      },
    },
    {
      title: '2. 内容寻址落盘：边流式写入边算哈希',
      text:
        '上传先写进 `data_dir/tmp/` 下的临时文件，每读一块就更新 `hashlib.sha256()` 并累加大小；一旦超过上限立即停止读取、删除临时文件并返回 413，绝不把整个请求体攒在内存里。`max_bytes` 必须是非负整数（非 bool），`0` 只允许空文件；恰好等于上限允许，超过才抛 `FileTooLarge`。写完后用 `os.replace` 原子移动到 `objects/<sha[:2]>/<sha>`；目标已存在说明内容重复，直接删除临时文件即可，这就是“秒传/去重”的基础。',
      code: {
        lang: 'python',
        title: 'app/blobs.py',
        code: `import hashlib
import os
import secrets
from pathlib import Path

CHUNK_SIZE = 64 * 1024

class FileTooLarge(Exception):
    pass

def store_stream(stream, root: Path, max_bytes: int) -> tuple[str, int]:
    if isinstance(max_bytes, bool) or not isinstance(max_bytes, int) or max_bytes < 0:
        raise ValueError("max_bytes must be a non-negative integer")
    tmp_dir = root / "tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    tmp_path = tmp_dir / f"up-{secrets.token_hex(8)}"
    digest = hashlib.sha256()
    size = 0
    try:
        with tmp_path.open("wb") as out:
            while chunk := stream.read(CHUNK_SIZE):
                size += len(chunk)
                if size > max_bytes:
                    raise FileTooLarge(f"limit is {max_bytes} bytes")
                digest.update(chunk)
                out.write(chunk)
        sha = digest.hexdigest()
        target = root / "objects" / sha[:2] / sha
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists():
            tmp_path.unlink(missing_ok=True)
        else:
            os.replace(tmp_path, target)
        return sha, size
    except BaseException:
        tmp_path.unlink(missing_ok=True)
        raise`,
      },
    },
    {
      title: '3. 元数据表与引用计数',
      text:
        '文件内容按哈希只存一份，但同一个哈希可能被多个 owner 的不同文件记录引用，所以 `blobs.ref_count` 必须与 `files` 的增删在同一事务里更新。删除文件时先把 `deleted_at` 写上并递减引用计数，提交成功后再删磁盘对象；如果先删文件再改数据库，事务失败就会留下悬空引用。引用归零后只删除磁盘对象，保留 `ref_count=0` 的 `blobs` 行作为审计记录（也能避免删除与并发上传争抢同一主键）；再次上传相同内容时 `ON CONFLICT ... ref_count + 1` 会把它从 0 增回 1，磁盘对象随 `os.replace` 重建。',
      code: {
        lang: 'sql',
        title: 'app/schema.sql',
        code: `PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS blobs (
  sha256 TEXT PRIMARY KEY,
  size INTEGER NOT NULL CHECK (size >= 0),
  ref_count INTEGER NOT NULL DEFAULT 0 CHECK (ref_count >= 0),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  sha256 TEXT NOT NULL REFERENCES blobs(sha256),
  size INTEGER NOT NULL CHECK (size >= 0),
  content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  created_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS files_owner_idx ON files (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS files_sha_idx ON files (sha256);`,
      },
    },
    {
      title: '4. 上传接口：流式接收 + 上限 + 归属绑定',
      text:
        '用依赖 `get_owner` 从 `X-Owner-Id`（演示用）拿到调用者，去首尾空白后为空返回 422；用 `UploadFile.file` 拿到同步字节流交给 `store_stream`，在线程池里执行以免阻塞事件循环。`FileTooLarge` 映射成 413。文件名统一走 `clean_filename`：同时处理 `/` 与 Windows 的 `\\` 后取 basename，去首尾空白，拒绝空名、`.`、`..`、长度超过 120 与控制字符并返回 422；否则在 Linux 上 `..\\\\evil.txt` 不会被 `Path.name` 拆开，而带 `\\x00` 或换行的名字会落进 SQLite 与响应头。`content_type` 去空白后为空时回落为 `application/octet-stream`。',
      code: {
        lang: 'python',
        title: 'app/routes_files.py',
        code: `from fastapi import APIRouter, Depends, File, Header, HTTPException, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from .blobs import FileTooLarge, store_stream
from .db import get_db, new_id, now_iso

router = APIRouter()
MAX_BYTES = 20 * 1024 * 1024

def get_owner(x_owner_id: str = Header(alias="X-Owner-Id", min_length=1)) -> str:
    owner = x_owner_id.strip()
    if not owner:
        raise HTTPException(422, "invalid owner")
    return owner

def clean_filename(name: str) -> str:
    """只取 basename（同时处理 / 与 \\），并拒绝空名、.、..、超长与控制字符。"""
    if not isinstance(name, str):
        raise ValueError("invalid filename")
    normalized = name.replace("\\\\", "/")
    cleaned = normalized.rsplit("/", 1)[-1].strip()
    if (
        not cleaned
        or cleaned in {".", ".."}
        or len(cleaned) > 120
        or any(ord(ch) < 32 or ord(ch) == 127 for ch in cleaned)
    ):
        raise ValueError("invalid filename")
    return cleaned

@router.post("/files", status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = File(...),
    owner_id: str = Depends(get_owner),
    db=Depends(get_db),
):
    try:
        clean_name = clean_filename(file.filename or "")
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    content_type = (file.content_type or "").strip() or "application/octet-stream"
    try:
        sha, size = await run_in_threadpool(store_stream, file.file, db.blob_root, MAX_BYTES)
    except FileTooLarge:
        raise HTTPException(413, "file too large")
    file_id = new_id()
    with db.transaction():
        db.execute(
            "INSERT INTO blobs (sha256, size, ref_count, created_at) VALUES (?, ?, 1, ?) "
            "ON CONFLICT(sha256) DO UPDATE SET ref_count = ref_count + 1",
            (sha, size, now_iso()),
        )
        db.execute(
            "INSERT INTO files (id, owner_id, filename, sha256, size, content_type, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            (file_id, owner_id, clean_name, sha, size, content_type, now_iso()),
        )
    return {"id": file_id, "filename": clean_name, "size": size, "sha256": sha, "content_type": content_type}`,
      },
    },
    {
      title: '5. 签名 URL：把下载权限做成会过期的事实',
      text:
        '下载链接带上 `expires` 与 `sig`：`sig = HMAC-SHA256(secret, f"{file_id}:{owner_id}:{expires}")` 的十六进制摘要。验证时先检查过期时间，再用 `hmac.compare_digest` 比较签名，避免普通 `==` 的短路比较泄露时序信息；`expires == now` 仍然有效，只有严格小于 `now` 才算过期，`expires` 不是整数（含 `bool`）或 `sig` 不是字符串一律返回 `False`。签名里绑定 `owner_id`，这样把链接里的文件 ID 换成别人的也验不过。`signed_download_path(secret, file_id, owner_id, ttl=300, *, now=None)` 会校验 `ttl` 是正整数（非 `bool`），并允许注入 `now` 以便测试固定过期时间。API 层 `POST /files/{file_id}/signed-url` 用 `ttl: int = Query(default=300, gt=0, le=604800)` 限制有效期上限（7 天），文件不存在或非本人返回 404。',
      code: {
        lang: 'python',
        title: 'app/signing.py',
        code: `import hashlib
import hmac
import time
from urllib.parse import urlencode

def sign(secret: str, file_id: str, owner_id: str, expires: int) -> str:
    message = f"{file_id}:{owner_id}:{expires}".encode()
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()

def signed_download_path(
    secret: str, file_id: str, owner_id: str, ttl: int = 300, *, now: int | None = None
) -> str:
    if isinstance(ttl, bool) or not isinstance(ttl, int) or ttl <= 0:
        raise ValueError("ttl must be a positive integer")
    expires = (int(time.time()) if now is None else now) + ttl
    query = urlencode(
        {"owner": owner_id, "expires": expires, "sig": sign(secret, file_id, owner_id, expires)}
    )
    return f"/files/{file_id}/content?{query}"

def verify(
    secret: str, file_id: str, owner_id: str, expires: int, sig: str, *, now: int | None = None
) -> bool:
    if isinstance(expires, bool) or not isinstance(expires, int) or not isinstance(sig, str):
        return False
    current = int(time.time()) if now is None else now
    if expires < current:          # 严格小于才算过期；expires == current 仍有效
        return False
    expected = sign(secret, file_id, owner_id, expires)
    return hmac.compare_digest(expected, sig)`,
      },
    },
    {
      title: '6. 流式下载：不猜路径、不整文件读入内存',
      text:
        '下载路由先用 `file_id` 查 `files`（且 `deleted_at IS NULL`），不存在、已删除或 `owner` 不匹配直接 404，不泄露资源是否存在；再用签名校验授权，签名错误或过期返回 403；签名通过后按 `sha256` 拼出磁盘对象路径，若对象文件缺失同样返回 404（元数据与磁盘不一致时不要 500 或返回空文件）。随后按 64 KiB 分块 `yield` 文件内容，设置 `Content-Length`、`X-Content-Type-Options: nosniff` 与 `Content-Disposition: attachment; filename="<file_id>.bin"`（不暴露用户原始文件名）。`sig` 只要求非空（`min_length=1`），长度或内容不对的签名交给 `verify` 判 403 而不是在参数校验阶段变 422；缺参数仍是 422。不要把 `filename` 直接拼进路径，也不要用 `FileResponse` 前先 `read()` 整个对象。',
      code: {
        lang: 'python',
        title: 'app/routes_download.py',
        code: `from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from .signing import verify

router = APIRouter()

def iter_file(path, chunk_size: int = 64 * 1024):
    with path.open("rb") as handle:
        while chunk := handle.read(chunk_size):
            yield chunk

@router.get("/files/{file_id}/content")
def download_file(
    file_id: str,
    owner: str = Query(min_length=1),
    expires: int = Query(gt=0),
    sig: str = Query(min_length=1),
    db=Depends(get_db),
):
    row = db.execute(
        "SELECT f.id, f.filename, f.sha256, f.size, f.owner_id, f.content_type "
        "FROM files f WHERE f.id = ? AND f.deleted_at IS NULL",
        (file_id,),
    ).fetchone()
    if row is None or row["owner_id"] != owner:
        raise HTTPException(404, "file not found")
    if not verify(db.secret, file_id, owner, expires, sig):
        raise HTTPException(403, "invalid or expired signature")
    path = db.blob_root / "objects" / row["sha256"][:2] / row["sha256"]
    if not path.is_file():
        raise HTTPException(404, "file not found")   # 元数据在但磁盘对象缺失
    headers = {
        "Content-Length": str(row["size"]),
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": f'attachment; filename="{row["id"]}.bin"',
    }
    return StreamingResponse(iter_file(path), media_type=row["content_type"], headers=headers)`,
      },
    },
    {
      title: '7. 删除与去重竞态',
      text:
        '删除文件要在 `BEGIN IMMEDIATE` 事务里把 `deleted_at` 置为当前时间、把对应 blob 的 `ref_count - 1`，并返回递减后的计数。只有计数为 0 才继续清理：提交后再查一次该 sha 是否被并发上传重新引用（`ref_count > 0`），仍为 0 才删除磁盘对象并返回 `True`；否则返回 `False` 表示对象仍被引用（或已被并发上传抢先重建）、本次只删了逻辑文件。注意只删磁盘对象，`blobs` 行保留为 `ref_count=0` 作为审计记录（`blob_info` 仍可查到 `ref_count=0, object_exists=False`），再次上传相同内容时 `ref_count` 从 0 增回 1，磁盘对象由 `store_stream` 按内容哈希重建。找不到、非本人或已删除的文件抛 `LookupError`。测试时用两个文件指向同一内容，删除一个后另一个仍可下载并返回 `False`，再删第二个后对象目录里不再有该文件并返回 `True`。',
      code: {
        lang: 'python',
        title: 'app/services_delete.py',
        code: `def delete_file(db, file_id: str, owner_id: str) -> bool:
    db.execute("BEGIN IMMEDIATE")
    try:
        row = db.execute(
            "SELECT sha256 FROM files WHERE id = ? AND owner_id = ? AND deleted_at IS NULL",
            (file_id, owner_id),
        ).fetchone()
        if row is None:
            raise LookupError("file not found")
        db.execute("UPDATE files SET deleted_at = ? WHERE id = ?", (now_iso(), file_id))
        db.execute("UPDATE blobs SET ref_count = ref_count - 1 WHERE sha256 = ?", (row["sha256"],))
        remaining = db.execute(
            "SELECT ref_count FROM blobs WHERE sha256 = ?", (row["sha256"],)
        ).fetchone()["ref_count"]
        db.commit()
    except BaseException:
        db.rollback()
        raise
    if remaining > 0:
        return False
    # 提交后再确认一次，避免与并发上传的引用计数更新竞争。
    still = db.execute("SELECT ref_count FROM blobs WHERE sha256 = ?", (row["sha256"],)).fetchone()
    if still is None or still["ref_count"] > 0:
        return False
    target = db.blob_root / "objects" / row["sha256"][:2] / row["sha256"]
    target.unlink(missing_ok=True)      # 只删磁盘对象，保留 ref_count=0 的 blobs 行
    return True`,
      },
    },
    {
      title: '8. 安全测试、限额与容器交付',
      text:
        '安全属性必须由测试证明：`safe_join` 拒绝 `../`、绝对路径与逃逸符号链接；超大上传返回 413 且 `tmp/` 不残留；同内容上传两次只占一份磁盘；下载签名过期或篡改返回 403；他人文件 ID 返回 404 而不是 403（不泄露存在性）。镜像使用非 root 用户，把 `data/` 挂成卷，上传大小与并发在反向代理层也设同样上限。',
      code: {
        lang: 'python',
        title: 'tests/test_security.py',
        code: `import pytest
from app.paths import safe_join

def test_safe_join_blocks_escape(tmp_path):
    root = tmp_path / "objects"
    root.mkdir()
    assert safe_join(root, "ab", "cd") == (root / "ab" / "cd").resolve()
    for bad in ["../secret", "a/../../secret", "/etc/passwd"]:
        with pytest.raises(ValueError):
            safe_join(root, bad)

def test_safe_join_blocks_symlink_escape(tmp_path):
    root = tmp_path / "objects"
    outside = tmp_path / "outside"
    root.mkdir()
    outside.mkdir()
    (root / "link").symlink_to(outside, target_is_directory=True)
    with pytest.raises(ValueError):
        safe_join(root, "link", "file.txt")`,
      },
    },
  ],
  checklist: [
    '所有由用户输入参与的路径都经过 safe_join，绝对路径、.. 与逃逸符号链接均被拒绝并有测试',
    '上传边读边算 SHA-256，超过大小上限立即中止并返回 413，tmp 目录不残留半截文件',
    '对象按内容哈希存储且目录按前两位分片，写入通过临时文件 + os.replace 原子完成',
    '相同内容只占一份磁盘；删除一个引用后其他文件仍可下载，引用归零后对象被清理',
    '签名 URL 绑定 file_id、owner_id 与过期时间，验证使用 hmac.compare_digest',
    '下载按块流式返回，不整文件读入内存，Content-Disposition 不使用未清洗的文件名',
    '访问他人文件返回 404，不泄露资源是否存在；签名错误或过期返回 403',
    '容器以非 root 运行，数据目录持久化为卷，日志不包含密钥与完整签名',
  ],
  pitfalls: [
    '用 root / filename 直接拼路径，以为把 ".." 替换掉就安全，结果漏掉绝对路径或 URL 编码后的变体',
    '用 startswith 做目录前缀校验，/data/objects-evil 绕过了 /data/objects 的判断',
    '先把整个 UploadFile 读进内存或临时文件再检查大小，大文件直接打满内存与磁盘',
    '签名用普通 == 比较，或在 URL 里只签名 file_id 不绑定 owner 与过期时间',
    '把用户原始文件名当存储路径，导致不同目录同名覆盖、编码问题甚至路径注入',
    '先删磁盘对象再更新数据库，事务失败后元数据指向不存在的文件',
  ],
  extensions: [
    '把元数据迁移到 PostgreSQL，把对象存储换成 S3 兼容接口并比较本地与远端的一致性模型',
    '增加分片上传（multipart）与断点续传：分片临时文件、合并校验与超时清理',
    '加入内容类型白名单与病毒扫描钩子（如 ClamAV），扫描完成前文件处于 pending 状态',
    '支持图片缩略图生成与 Range 请求（206 Partial Content），并限制并发转码数',
    '用 k6 或 locust 压测大文件上传/下载，记录 P95、内存占用与临时目录峰值',
  ],
}
