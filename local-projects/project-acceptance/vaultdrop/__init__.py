"""VaultDrop 参考实现：安全路径、内容寻址去重、签名 URL 与元数据引用计数。

按 `src/data/projects/vaultDrop.ts` 的规范实现最小可验收版本。
"""

from .api import create_app
from .blobs import CHUNK_SIZE, FileTooLarge, store_stream
from .paths import safe_join
from .service import VaultService, clean_filename
from .signing import sign, signed_download_path, verify

__all__ = [
    "CHUNK_SIZE",
    "FileTooLarge",
    "VaultService",
    "clean_filename",
    "create_app",
    "safe_join",
    "sign",
    "signed_download_path",
    "store_stream",
    "verify",
]
