from __future__ import annotations

import json
import logging
import os
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .db import Database
from .routes import router
from .services import DomainError

logger = logging.getLogger("ledger_flow")


def _configure_logging() -> None:
    level_name = os.getenv("LEDGER_LOG_LEVEL", "INFO").upper()
    level = getattr(logging, level_name, logging.INFO)
    logger.setLevel(level)
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(message)s"))
        logger.addHandler(handler)
        logger.propagate = False


def _error_body(request: Request, code: str, message: str, details: object | None = None) -> dict:
    error: dict[str, object] = {
        "code": code,
        "message": message,
        "request_id": getattr(request.state, "request_id", None),
    }
    if details is not None:
        error["details"] = details
    return {"error": error}


def create_app(database_path: str | None = None) -> FastAPI:
    """应用工厂：测试传临时数据库路径，生产入口只负责读取配置并启动服务。"""

    _configure_logging()
    resolved_path = database_path or os.getenv("LEDGER_DATABASE_PATH", "ledger-flow.db")
    db = Database(resolved_path)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        db.migrate()
        yield

    app = FastAPI(
        title="LedgerFlow",
        version="1.0.0",
        description="复式记账、幂等写入与对账 API（教学项目）",
        lifespan=lifespan,
    )
    app.state.db = db

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:16]
        request.state.request_id = request_id
        started = time.perf_counter()
        response = await call_next(request)
        duration_ms = round((time.perf_counter() - started) * 1000, 2)
        response.headers["X-Request-ID"] = request_id
        logger.info(
            json.dumps(
                {
                    "event": "request",
                    "request_id": request_id,
                    "method": request.method,
                    "path": request.url.path,
                    "status": response.status_code,
                    "duration_ms": duration_ms,
                },
                ensure_ascii=False,
                separators=(",", ":"),
            )
        )
        return response

    @app.exception_handler(DomainError)
    async def domain_error_handler(request: Request, exc: DomainError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status,
            content=_error_body(request, exc.code, exc.message),
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
        details = [
            {"loc": list(error.get("loc", [])), "msg": error.get("msg", ""), "type": error.get("type", "")}
            for error in exc.errors()
        ]
        return JSONResponse(
            status_code=422,
            content=_error_body(request, "validation_error", "请求参数校验失败", details),
        )

    @app.exception_handler(Exception)
    async def unexpected_error_handler(request: Request, exc: Exception) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        logger.exception(
            json.dumps(
                {"event": "unhandled_error", "request_id": request_id, "error": type(exc).__name__},
                ensure_ascii=False,
            )
        )
        return JSONResponse(
            status_code=500,
            content=_error_body(request, "internal_error", "服务内部错误，请稍后重试"),
        )

    @app.get("/healthz")
    def healthz() -> dict:
        return {"status": "ok"}

    @app.get("/readyz")
    def readyz(request: Request):
        try:
            request.app.state.db.check_writable()
        except Exception:
            return JSONResponse(
                status_code=503,
                content={"status": "not_ready", "database": "unavailable"},
            )
        return {"status": "ready", "database": "ok"}

    app.include_router(router, prefix="/api")
    return app


app = create_app()
