FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    LEDGER_DATABASE_PATH=/data/ledger-flow.db

WORKDIR /app

# 先安装依赖，利用 Docker 层缓存：只有 requirements.txt 变化才重装。
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# 只复制运行与迁移所需文件，不带 tests、.venv、本地数据库或报告。
# alembic.ini 与 alembic/ 供容器内执行 `python -m ledger_flow migrate` 使用。
COPY ledger_flow ./ledger_flow
COPY alembic.ini ./
COPY alembic ./alembic

RUN useradd --system --uid 10001 --create-home ledger \
    && mkdir -p /data \
    && chown -R ledger:ledger /data /app
USER ledger

EXPOSE 8000
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/readyz', timeout=2)"

# exec 形式启动：PID 1 直接收到 SIGTERM，uvicorn 才能优雅关闭。
CMD ["uvicorn", "ledger_flow.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
