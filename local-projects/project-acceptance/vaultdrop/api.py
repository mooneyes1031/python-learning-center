"""VaultDrop FastAPI 应用工厂：上传、签名链接与流式下载。"""

from __future__ import annotations

from pathlib import Path
from typing import Callable, Iterator

from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse

from .blobs import FileTooLarge
from .service import VaultService

DOWNLOAD_CHUNK_SIZE = 64 * 1024


def iter_file(path: Path, chunk_size: int = DOWNLOAD_CHUNK_SIZE) -> Iterator[bytes]:
    with path.open("rb") as handle:
        while chunk := handle.read(chunk_size):
            yield chunk


def create_app(
    data_dir: Path | str,
    secret_key: str,
    *,
    max_bytes: int = 20 * 1024 * 1024,
    now_fn: Callable[[], float] | None = None,
) -> FastAPI:
    service = VaultService(data_dir, secret_key, max_bytes=max_bytes, now_fn=now_fn)
    app = FastAPI(title="VaultDrop")
    app.state.vault = service

    def get_owner(x_owner_id: str = Header(alias="X-Owner-Id", min_length=1)) -> str:
        owner = x_owner_id.strip()
        if not owner:
            raise HTTPException(422, "invalid owner")
        return owner

    @app.post("/files", status_code=201)
    async def upload_file(
        file: UploadFile = File(...),
        owner_id: str = Depends(get_owner),
    ) -> dict:
        try:
            record = await run_in_threadpool(
                service.upload,
                owner_id,
                file.filename or "",
                file.file,
                file.content_type,
            )
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
        except FileTooLarge as exc:
            raise HTTPException(413, "file too large") from exc
        return {
            "id": record["id"],
            "filename": record["filename"],
            "size": record["size"],
            "sha256": record["sha256"],
            "content_type": record["content_type"],
        }

    @app.post("/files/{file_id}/signed-url")
    def create_signed_url(
        file_id: str,
        owner_id: str = Depends(get_owner),
        ttl: int = Query(default=300, gt=0, le=604800),
    ) -> dict:
        try:
            url = service.create_signed_url(file_id, owner_id, ttl=ttl)
        except FileNotFoundError as exc:
            raise HTTPException(404, "file not found") from exc
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
        return {"url": url, "expires_in": ttl}

    @app.get("/files/{file_id}/content")
    def download_file(
        file_id: str,
        owner: str = Query(min_length=1),
        expires: int = Query(gt=0),
        sig: str = Query(min_length=1),
    ) -> StreamingResponse:
        try:
            record, path = service.resolve_download(file_id, owner, expires, sig)
        except FileNotFoundError as exc:
            raise HTTPException(404, "file not found") from exc
        except PermissionError as exc:
            raise HTTPException(403, "invalid or expired signature") from exc
        headers = {
            "Content-Length": str(record["size"]),
            "Content-Disposition": f'attachment; filename="{record["id"]}.bin"',
            "X-Content-Type-Options": "nosniff",
        }
        return StreamingResponse(
            iter_file(path),
            media_type=record["content_type"],
            headers=headers,
        )

    return app
