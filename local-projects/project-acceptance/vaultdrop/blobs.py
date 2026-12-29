"""内容寻址落盘：边流式写入边算 SHA-256，超限立即中止并清理临时文件。"""

from __future__ import annotations

import hashlib
import os
import secrets
from pathlib import Path
from typing import BinaryIO

CHUNK_SIZE = 64 * 1024


class FileTooLarge(Exception):
    """上传内容超过 max_bytes。"""


def store_stream(stream: BinaryIO, root: Path | str, max_bytes: int) -> tuple[str, int]:
    """把 stream 写到 root/objects/<sha[:2]>/<sha>，返回 (sha256, size)。

    - 先写 root/tmp/up-<随机> 临时文件，每读一块就更新哈希与大小；
    - 大小超过 max_bytes 时立刻抛 FileTooLarge，不再读取后续内容并删除临时文件；
    - 目标对象已存在（相同内容）时直接删除临时文件，实现去重/秒传；
    - 否则用 os.replace 原子改名到对象路径。
    """
    if isinstance(max_bytes, bool) or not isinstance(max_bytes, int) or max_bytes < 0:
        raise ValueError("max_bytes must be a non-negative integer")
    root_path = Path(root)
    tmp_dir = root_path / "tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    tmp_path = tmp_dir / f"up-{secrets.token_hex(8)}"
    digest = hashlib.sha256()
    size = 0
    try:
        with tmp_path.open("wb") as out:
            while True:
                chunk = stream.read(CHUNK_SIZE)
                if not chunk:
                    break
                size += len(chunk)
                if size > max_bytes:
                    raise FileTooLarge(f"limit is {max_bytes} bytes")
                digest.update(chunk)
                out.write(chunk)
        sha = digest.hexdigest()
        target = root_path / "objects" / sha[:2] / sha
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists():
            tmp_path.unlink(missing_ok=True)
        else:
            os.replace(tmp_path, target)
        return sha, size
    except BaseException:
        tmp_path.unlink(missing_ok=True)
        raise
