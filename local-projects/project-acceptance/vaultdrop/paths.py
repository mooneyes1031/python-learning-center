"""路径穿越防护：所有用户输入参与拼路径的地方都必须经过 safe_join。"""

from __future__ import annotations

from pathlib import Path


def safe_join(root: Path | str, *parts: str) -> Path:
    """把 parts 拼到 root 下并 resolve 成绝对路径；逃出 root 一律抛 ValueError。

    同时覆盖绝对路径（joinpath 会丢弃 root）、`..` 回溯、字符串前缀绕过
    （/data/objects-evil 不是 /data/objects 的子路径）与指向外部的符号链接。
    """
    base = Path(root).resolve()
    candidate = base.joinpath(*parts).resolve()
    if not candidate.is_relative_to(base):
        raise ValueError("path escapes root")
    return candidate
