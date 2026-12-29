"""VaultDrop 基础件验收：safe_join、流式内容寻址存储与 HMAC 签名。"""

from __future__ import annotations

import hashlib
import io
from urllib.parse import parse_qs, urlsplit

import pytest

from vaultdrop import (
    CHUNK_SIZE,
    FileTooLarge,
    safe_join,
    sign,
    signed_download_path,
    store_stream,
    verify,
)


class CountingStream(io.BytesIO):
    def __init__(self, data: bytes) -> None:
        super().__init__(data)
        self.read_calls = 0
        self.bytes_read = 0

    def read(self, size: int = -1) -> bytes:
        chunk = super().read(size)
        self.read_calls += 1
        self.bytes_read += len(chunk)
        return chunk


def test_safe_join_accepts_nested_paths_and_rejects_escape(tmp_path) -> None:
    root = tmp_path / "objects"
    root.mkdir()
    assert safe_join(root, "ab", "cd") == (root / "ab" / "cd").resolve()
    assert safe_join(root, "a", "..", "b") == (root / "b").resolve()
    assert safe_join(root) == root.resolve()

    for bad in [
        "../secret",
        "a/../../secret",
        "..",
        "a/../../../etc/passwd",
        "/etc/passwd",
        "ab//../..//secret",
    ]:
        with pytest.raises(ValueError):
            safe_join(root, bad)

    # 前缀绕过：/data/objects-evil 不是 /data/objects 的子路径
    evil = tmp_path / "objects-evil"
    evil.mkdir()
    with pytest.raises(ValueError):
        safe_join(root, "..", "objects-evil", "x.txt")
    with pytest.raises(ValueError):
        safe_join(root, str(evil / "x.txt"))


def test_safe_join_blocks_symlink_escape_but_allows_internal_symlink(tmp_path) -> None:
    root = tmp_path / "objects"
    root.mkdir()
    outside = tmp_path / "outside"
    outside.mkdir()
    inside = root / "inside"
    inside.mkdir()

    try:
        (root / "link-out").symlink_to(outside, target_is_directory=True)
        (root / "link-in").symlink_to(inside, target_is_directory=True)
    except (OSError, NotImplementedError) as exc:  # Windows 未开启开发者模式时无创建符号链接权限
        pytest.skip(f"symlink not permitted on this machine: {exc}")

    with pytest.raises(ValueError):
        safe_join(root, "link-out", "file.txt")
    with pytest.raises(ValueError):
        safe_join(root, "link-out")
    assert safe_join(root, "link-in", "ok.txt") == (inside / "ok.txt").resolve()


def test_store_stream_writes_content_addressed_object_and_deduplicates(tmp_path) -> None:
    root = tmp_path / "data"
    data = b"hello-vaultdrop-" * 12_000  # 约 168 KB，跨多个 64 KiB 分块
    expected_sha = hashlib.sha256(data).hexdigest()

    stream = CountingStream(data)
    sha, size = store_stream(stream, root, max_bytes=len(data))
    assert sha == expected_sha
    assert size == len(data)
    assert stream.bytes_read == len(data)
    assert stream.read_calls == len(data) // CHUNK_SIZE + 2  # 3 个数据块 + 1 个空块收尾

    target = root / "objects" / sha[:2] / sha
    assert target.is_file()
    assert target.read_bytes() == data
    assert list((root / "tmp").iterdir()) == []

    # 相同内容第二次上传：返回同样的 sha/size，只保留一份物理对象，临时目录不残留
    again_sha, again_size = store_stream(io.BytesIO(data), root, max_bytes=10 * 1024 * 1024)
    assert (again_sha, again_size) == (sha, size)
    objects = [path for path in (root / "objects").rglob("*") if path.is_file()]
    assert objects == [target]
    assert list((root / "tmp").iterdir()) == []

    # 空内容也按内容寻址保存
    empty_sha, empty_size = store_stream(io.BytesIO(b""), root, max_bytes=0)
    assert empty_sha == hashlib.sha256(b"").hexdigest()
    assert empty_size == 0
    assert (root / "objects" / empty_sha[:2] / empty_sha).is_file()


def test_store_stream_rejects_oversized_upload_early_and_cleans_temp(tmp_path) -> None:
    root = tmp_path / "data"
    stream = CountingStream(b"x" * 500_000)
    with pytest.raises(FileTooLarge):
        store_stream(stream, root, max_bytes=100)
    # 只读到第一个 64 KiB 分块就发现超限，不会读完整个流
    assert stream.read_calls == 1
    assert stream.bytes_read == CHUNK_SIZE < 500_000
    assert list((root / "tmp").iterdir()) == []
    objects_dir = root / "objects"
    assert not objects_dir.exists() or list(objects_dir.rglob("*")) == []

    # 恰好等于上限允许；空流在 max_bytes=0 时允许，但任何字节都超限
    assert store_stream(io.BytesIO(b"a" * 100), root, max_bytes=100)[1] == 100
    with pytest.raises(FileTooLarge):
        store_stream(io.BytesIO(b"a"), root, max_bytes=0)
    for bad in (-1, True, "10", 1.5):
        with pytest.raises(ValueError):
            store_stream(io.BytesIO(b""), root, max_bytes=bad)  # type: ignore[arg-type]
    assert list((root / "tmp").iterdir()) == []


def test_signing_round_trip_tamper_expiry_and_url_encoding() -> None:
    secret = "vault-secret-key"
    now = 1_800_000_000
    path = signed_download_path(secret, "file-1", "alice", ttl=300, now=now)
    assert path.startswith("/files/file-1/content?")

    parsed = urlsplit(path)
    query = parse_qs(parsed.query)
    assert query["owner"] == ["alice"]
    expires = int(query["expires"][0])
    sig = query["sig"][0]
    assert expires == now + 300
    assert len(sig) == 64
    assert sig == sign(secret, "file-1", "alice", expires)

    assert verify(secret, "file-1", "alice", expires, sig, now=now) is True
    assert verify(secret, "file-1", "alice", expires, sig, now=expires) is True
    assert verify(secret, "file-1", "alice", expires, sig, now=expires + 1) is False

    # 任何字段变化或换密钥都不能通过
    assert verify("another-secret", "file-1", "alice", expires, sig, now=now) is False
    assert verify(secret, "file-2", "alice", expires, sig, now=now) is False
    assert verify(secret, "file-1", "bob", expires, sig, now=now) is False
    assert verify(secret, "file-1", "alice", expires + 1, sig, now=now) is False
    tampered = sig[:-1] + ("0" if sig[-1] != "0" else "1")
    assert verify(secret, "file-1", "alice", expires, tampered, now=now) is False
    assert verify(secret, "file-1", "alice", expires, "deadbeef", now=now) is False
    assert verify(secret, "file-1", "alice", expires, "", now=now) is False

    # owner 含特殊字符时 URL 编码后可还原，且签名绑定原始 owner
    owner = "alice@example.com /团队"
    special_path = signed_download_path(secret, "f-2", owner, ttl=60, now=now)
    special_query = parse_qs(urlsplit(special_path).query)
    assert special_query["owner"] == [owner]
    assert (
        verify(
            secret,
            "f-2",
            owner,
            int(special_query["expires"][0]),
            special_query["sig"][0],
            now=now,
        )
        is True
    )

    for bad_ttl in (0, -1, True, 1.5, "300"):
        with pytest.raises(ValueError):
            signed_download_path(secret, "f", "alice", ttl=bad_ttl, now=now)  # type: ignore[arg-type]
