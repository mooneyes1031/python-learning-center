"""VaultDrop 服务与 API 验收：去重引用计数、404/403 语义、签名过期与文件名清洗。"""

from __future__ import annotations

import hashlib
import io
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi.testclient import TestClient

from vaultdrop import FileTooLarge, VaultService, clean_filename, create_app, sign

START = 1_800_000_000.0


def make_service(tmp_path: Path, **kwargs) -> tuple[VaultService, dict[str, float]]:
    clock = {"now": START}
    service = VaultService(
        tmp_path / "data",
        "vault-secret",
        now_fn=lambda: clock["now"],
        **kwargs,
    )
    return service, clock


def object_files(service: VaultService) -> list[Path]:
    return [path for path in (service.root / "objects").rglob("*") if path.is_file()]


def test_upload_dedupes_blob_and_refcount_tracks_logical_files(tmp_path) -> None:
    service, _ = make_service(tmp_path, max_bytes=1024)
    content = b"same-bytes-shared-by-two-owners"

    first = service.upload("alice", "report.txt", io.BytesIO(content), "text/plain")
    second = service.upload("bob", "dir/sub/report-copy.txt", io.BytesIO(content), "text/plain")
    other = service.upload("bob", "other.bin", io.BytesIO(b"different"), "application/octet-stream")

    assert first["sha256"] == second["sha256"] == hashlib.sha256(content).hexdigest()
    assert first["filename"] == "report.txt"
    assert second["filename"] == "report-copy.txt"
    assert first["size"] == second["size"] == len(content)
    assert first["id"] != second["id"]
    assert len(object_files(service)) == 2
    shared = service.blob_info(first["sha256"])
    assert shared is not None
    assert shared["ref_count"] == 2
    assert shared["object_exists"] is True
    assert shared["size"] == len(content)
    assert service.blob_info(other["sha256"])["ref_count"] == 1

    # 文件名只保留 basename，目录部分永不进入存储路径
    assert clean_filename("../../etc/passwd") == "passwd"
    assert clean_filename("C:\\Users\\me\\notes\\todo.md") == "todo.md"
    assert clean_filename("  报告 2026.pdf  ") == "报告 2026.pdf"
    for bad in ["", "   ", ".", "..", "../", "a" * 121, "bad\x00name.txt", "line\nbreak.txt"]:
        with pytest.raises(ValueError):
            clean_filename(bad)
    with pytest.raises(ValueError):
        service.upload("alice", "../..", io.BytesIO(b"x"))
    with pytest.raises(ValueError):
        service.upload("   ", "ok.txt", io.BytesIO(b"x"))

    # 超过大小上限：抛 FileTooLarge，临时目录不残留，文件与引用计数不变
    with pytest.raises(FileTooLarge):
        service.upload("alice", "big.bin", io.BytesIO(b"x" * 1025))
    assert list((service.root / "tmp").iterdir()) == []
    assert len(object_files(service)) == 2
    assert service.blob_info(hashlib.sha256(b"x" * 1025).hexdigest()) is None


def test_delete_file_keeps_shared_blob_until_last_reference_then_cleans_object(tmp_path) -> None:
    service, _ = make_service(tmp_path)
    content = b"shared-content"
    alice_file = service.upload("alice", "shared.txt", io.BytesIO(content))
    bob_file = service.upload("bob", "shared-copy.txt", io.BytesIO(content))
    bob_other = service.upload("bob", "other.txt", io.BytesIO(b"other-content"))
    sha = alice_file["sha256"]
    blob_path = service.root / "objects" / sha[:2] / sha

    # 所有者不匹配不能删除
    with pytest.raises(LookupError):
        service.delete_file("bob", alice_file["id"])
    assert service.get_file(alice_file["id"]) is not None

    # 删除第一个引用：逻辑文件不可见，引用计数减到 1，对象仍可被另一个文件下载
    assert service.delete_file("alice", alice_file["id"]) is False
    assert service.get_file(alice_file["id"]) is None
    info = service.blob_info(sha)
    assert info["ref_count"] == 1
    assert info["object_exists"] is True
    assert blob_path.read_bytes() == content
    bob_link = service.create_signed_url(bob_file["id"], "bob", ttl=60)
    query = parse_qs(urlsplit(bob_link).query)
    record, path = service.resolve_download(
        bob_file["id"], "bob", int(query["expires"][0]), query["sig"][0]
    )
    assert record["id"] == bob_file["id"]
    assert path == blob_path

    # 重复删除或通过下载链接访问已删文件都按不存在处理
    with pytest.raises(LookupError):
        service.delete_file("alice", alice_file["id"])
    with pytest.raises(FileNotFoundError):
        service.resolve_download(
            alice_file["id"], "alice", int(query["expires"][0]), query["sig"][0]
        )

    # 删除最后一个引用：引用归零、对象文件被清理，其他 blob 不受影响
    assert service.delete_file("bob", bob_file["id"]) is True
    info = service.blob_info(sha)
    assert info["ref_count"] == 0
    assert info["object_exists"] is False
    assert not blob_path.exists()
    assert service.get_file(bob_file["id"]) is None
    other_sha = bob_other["sha256"]
    assert service.blob_info(other_sha)["ref_count"] == 1
    assert (service.root / "objects" / other_sha[:2] / other_sha).is_file()
    assert blob_path.parent.exists()

    # 清理后重新上传相同内容：对象重建，引用计数从 0 回到 1
    again = service.upload("carol", "again.txt", io.BytesIO(content))
    assert again["sha256"] == sha
    assert service.blob_info(sha)["ref_count"] == 1
    assert blob_path.read_bytes() == content
    link = service.create_signed_url(again["id"], "carol", ttl=60)
    query = parse_qs(urlsplit(link).query)
    _, path = service.resolve_download(
        again["id"], "carol", int(query["expires"][0]), query["sig"][0]
    )
    assert path.read_bytes() == content


def test_resolve_download_enforces_404_for_other_owner_and_403_for_bad_signature(tmp_path) -> None:
    service, clock = make_service(tmp_path)
    content = b"top-secret-financials"
    record = service.upload("alice", "secret.txt", io.BytesIO(content), "text/plain")
    file_id = record["id"]

    url = service.create_signed_url(file_id, "alice", ttl=60)
    query = parse_qs(urlsplit(url).query)
    expires = int(query["expires"][0])
    sig = query["sig"][0]
    assert expires == int(START) + 60

    got, path = service.resolve_download(file_id, "alice", expires, sig)
    assert got["id"] == file_id
    assert path.name == record["sha256"]  # 存储路径由内容哈希决定，不含用户文件名
    assert "secret.txt" not in str(path)
    assert path.read_bytes() == content

    # 到期边界：expires == now 仍有效；再过一秒过期
    assert service.resolve_download(file_id, "alice", expires, sig, now=expires)[1] == path
    with pytest.raises(PermissionError):
        service.resolve_download(file_id, "alice", expires, sig, now=expires + 1)
    # 前台时钟推进同样会判定过期
    clock["now"] = START + 61
    with pytest.raises(PermissionError):
        service.resolve_download(file_id, "alice", expires, sig)
    clock["now"] = START

    # 签名篡改、换密钥、改过期时间都 403
    tampered = sig[:-1] + ("0" if sig[-1] != "0" else "1")
    with pytest.raises(PermissionError):
        service.resolve_download(file_id, "alice", expires, tampered)
    with pytest.raises(PermissionError):
        service.resolve_download(file_id, "alice", expires + 1, sig)
    with pytest.raises(PermissionError):
        service.resolve_download(file_id, "alice", expires, sign("wrong-secret", file_id, "alice", expires))

    # 他人文件：即使按自己的 owner 正确签了名，也按 404 处理，不泄露文件是否存在
    bob_sig = sign("vault-secret", file_id, "bob", expires)
    with pytest.raises(FileNotFoundError):
        service.resolve_download(file_id, "bob", expires, bob_sig)
    with pytest.raises(FileNotFoundError):
        service.resolve_download("missing-file-id", "alice", expires, sig)
    with pytest.raises(FileNotFoundError):
        service.create_signed_url(file_id, "bob")

    # 删除后即使签名仍有效也 404
    service.delete_file("alice", file_id)
    with pytest.raises(FileNotFoundError):
        service.resolve_download(file_id, "alice", expires, sig)


def test_api_upload_dedup_signed_download_and_status_codes(tmp_path) -> None:
    data_dir = tmp_path / "api-data"
    clock = {"now": START}
    app = create_app(data_dir, "api-secret", max_bytes=8, now_fn=lambda: clock["now"])
    client = TestClient(app)

    # 缺少或空白 X-Owner-Id 都是 422
    assert client.post("/files", files={"file": ("a.txt", b"hello", "text/plain")}).status_code == 422
    assert (
        client.post(
            "/files",
            headers={"X-Owner-Id": "   "},
            files={"file": ("a.txt", b"hello", "text/plain")},
        ).status_code
        == 422
    )

    # 上传：文件名清洗为 basename；返回 201 与元数据
    response = client.post(
        "/files",
        headers={"X-Owner-Id": "alice"},
        files={"file": ("../../evil/hello.txt", b"hello", "text/plain")},
    )
    assert response.status_code == 201
    uploaded = response.json()
    assert uploaded["filename"] == "hello.txt"
    assert uploaded["size"] == 5
    assert uploaded["sha256"] == hashlib.sha256(b"hello").hexdigest()
    assert uploaded["content_type"] == "text/plain"
    file_id = uploaded["id"]

    # 超限上传 413，临时目录不残留
    too_big = client.post(
        "/files",
        headers={"X-Owner-Id": "alice"},
        files={"file": ("big.bin", b"123456789", "application/octet-stream")},
    )
    assert too_big.status_code == 413
    assert list((data_dir / "tmp").iterdir()) == []

    # 非法文件名 422
    for bad_name in ["..", "a" * 121]:
        bad = client.post(
            "/files",
            headers={"X-Owner-Id": "alice"},
            files={"file": (bad_name, b"hello", "text/plain")},
        )
        assert bad.status_code == 422, bad_name

    # 不同 owner 上传相同内容：201 且共享同一物理对象
    bob_upload = client.post(
        "/files",
        headers={"X-Owner-Id": "bob"},
        files={"file": ("copy.txt", b"hello", "text/plain")},
    )
    assert bob_upload.status_code == 201
    assert bob_upload.json()["sha256"] == uploaded["sha256"]
    objects = [p for p in (data_dir / "objects").rglob("*") if p.is_file()]
    assert len(objects) == 1

    # 生成签名链接：缺 header 422，他人文件 404
    assert client.post(f"/files/{file_id}/signed-url").status_code == 422
    assert (
        client.post(f"/files/{file_id}/signed-url", headers={"X-Owner-Id": "bob"}).status_code
        == 404
    )
    link_response = client.post(
        f"/files/{file_id}/signed-url",
        headers={"X-Owner-Id": "alice"},
        params={"ttl": 60},
    )
    assert link_response.status_code == 200
    url = link_response.json()["url"]
    assert url.startswith(f"/files/{file_id}/content?")
    query = parse_qs(urlsplit(url).query)
    expires = query["expires"][0]
    sig = query["sig"][0]

    # 正常下载：内容、长度、安全响应头正确，不暴露用户文件名
    download = client.get(url)
    assert download.status_code == 200
    assert download.content == b"hello"
    assert download.headers["content-length"] == "5"
    assert download.headers["content-type"].startswith("text/plain")
    assert download.headers["x-content-type-options"] == "nosniff"
    assert ".bin" in download.headers["content-disposition"]
    assert "hello.txt" not in download.headers["content-disposition"]

    # 篡改签名或过期时间 -> 403
    tampered_sig = sig[:-1] + ("0" if sig[-1] != "0" else "1")
    assert client.get(url.replace(f"sig={sig}", f"sig={tampered_sig}")).status_code == 403
    assert (
        client.get(url.replace(f"expires={expires}", f"expires={int(expires) + 1}")).status_code
        == 403
    )
    # 把 owner 换成 bob（签名不是给 bob 的）-> 404（不泄露文件存在性）
    assert client.get(url.replace("owner=alice", "owner=bob")).status_code == 404

    # 到期边界：now == expires 仍可下载；晚一秒 403
    clock["now"] = START + 60
    assert client.get(url).status_code == 200
    clock["now"] = START + 61
    assert client.get(url).status_code == 403
    clock["now"] = START

    # 删除 alice 的文件后原签名链接 404（bob 的副本仍引用同一对象，所以不清理磁盘）
    assert app.state.vault.delete_file("alice", file_id) is False
    assert app.state.vault.get_file(file_id) is None
    assert client.get(url).status_code == 404
    assert client.get(f"/files/{file_id}/content").status_code == 422
    # 删除 bob 的最后一个引用后磁盘对象被清理
    assert app.state.vault.delete_file("bob", bob_upload.json()["id"]) is True
    assert objects  # 上传阶段的对象路径已不再存在
    assert not any(p.is_file() for p in (data_dir / "objects").rglob("*"))
