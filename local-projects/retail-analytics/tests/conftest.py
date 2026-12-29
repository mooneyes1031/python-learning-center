from __future__ import annotations

from pathlib import Path

import pytest

from retail_analytics.cleaning import read_orders_raw, read_products

PROJECT_ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="session")
def project_root() -> Path:
    return PROJECT_ROOT


@pytest.fixture(scope="session")
def data_dir(project_root: Path) -> Path:
    return project_root / "data"


@pytest.fixture(scope="session")
def sample_products(data_dir: Path):
    return read_products(data_dir / "products.csv")


@pytest.fixture(scope="session")
def sample_raw_orders(data_dir: Path):
    return read_orders_raw(data_dir / "orders.csv")
