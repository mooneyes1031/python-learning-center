from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest

from retail_analytics.cli import main
from retail_analytics.pipeline import failure_dir_for, run_pipeline


@pytest.fixture()
def data_copy(tmp_path: Path, project_root: Path) -> Path:
    target = tmp_path / "data"
    shutil.copytree(project_root / "data", target)
    return target


def test_pipeline_writes_all_artifacts_and_passes_checks(tmp_path: Path, data_copy: Path) -> None:
    out_dir = tmp_path / "reports"
    result = run_pipeline(data_dir=data_copy, out_dir=out_dir, top_n=5)

    assert result["kpis"]["valid_orders"] == 103
    assert result["kpis"]["net_revenue_cents"] == 3348705
    assert result["cleaning"]["rejected_rows"] == 10
    assert result["cleaning"]["duplicate_rows_removed"] == 1
    assert result["verification"]["matched"] is True
    assert all(result["checks"].values())

    for relative in result["outputs"]:
        path = out_dir / relative
        assert path.is_file(), relative
        assert path.stat().st_size > 0, relative

    quality = json.loads((out_dir / "quality_report.json").read_text(encoding="utf-8"))
    assert quality["all_passed"] is True
    assert quality["lineage"]["orders_file"] == "orders.csv"
    assert len(quality["lineage"]["orders_sha256"]) == 64

    kpis = json.loads((out_dir / "kpi_summary.json").read_text(encoding="utf-8"))
    assert kpis["net_revenue_cents"] == 3348705
    assert kpis["refund_rate"] == 0.1106

    report = (out_dir / "report.md").read_text(encoding="utf-8")
    assert "# RetailPulse 零售经营分析报告" in report
    assert "¥33,487.05" in report
    assert "figures/weekly_revenue.png" in report
    assert "DuckDB" in report

    for figure in ("weekly_revenue.png", "category_revenue.png"):
        payload = (out_dir / "figures" / figure).read_bytes()
        assert payload[:8] == b"\x89PNG\r\n\x1a\n"

    rejected = (out_dir / "rejected_orders.csv").read_text(encoding="utf-8")
    assert "source_row" in rejected.splitlines()[0]
    assert "reason" in rejected.splitlines()[0]


def test_pipeline_is_deterministic_across_runs(tmp_path: Path, data_copy: Path) -> None:
    first = tmp_path / "run-a"
    second = tmp_path / "run-b"
    run_pipeline(data_dir=data_copy, out_dir=first)
    run_pipeline(data_dir=data_copy, out_dir=second)

    comparable = [
        "clean_orders.csv",
        "rejected_orders.csv",
        "weekly_trend.csv",
        "category_performance.csv",
        "region_channel.csv",
        "top_products.csv",
        "kpi_summary.json",
        "quality_report.json",
        "duckdb_verification.json",
        "report.md",
        "figures/weekly_revenue.png",
        "figures/category_revenue.png",
    ]
    for relative in comparable:
        assert (first / relative).read_bytes() == (second / relative).read_bytes(), relative


def test_pipeline_falls_back_to_filewise_publish_when_directory_rename_is_blocked(
    tmp_path: Path, data_copy: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    import retail_analytics.pipeline as pipeline

    out_dir = tmp_path / "reports"
    out_dir.mkdir()
    (out_dir / "stale.txt").write_text("旧产物", encoding="utf-8")
    (out_dir / "figures").mkdir()
    (out_dir / "figures" / "stale.png").write_bytes(b"old")

    def blocked(source: Path, target: Path) -> None:
        raise PermissionError("目录被文件监听器占用")

    monkeypatch.setattr(pipeline, "_rename_path", blocked)
    result = run_pipeline(data_dir=data_copy, out_dir=out_dir)
    assert not (out_dir / "stale.txt").exists()
    assert not (out_dir / "figures" / "stale.png").exists()
    for relative in result["outputs"]:
        assert (out_dir / relative).is_file(), relative
    assert (out_dir / "report.md").read_text(encoding="utf-8").startswith("# RetailPulse")
    assert list(tmp_path.glob(".reports.staging-*")) == []


def test_pipeline_validates_inputs_and_top_n(tmp_path: Path, data_copy: Path) -> None:
    with pytest.raises(ValueError, match="top_n"):
        run_pipeline(data_dir=data_copy, out_dir=tmp_path / "out", top_n=0)
    with pytest.raises(FileNotFoundError, match="商品目录"):
        run_pipeline(data_dir=tmp_path / "missing", out_dir=tmp_path / "out")


def test_pipeline_supports_custom_top_n(tmp_path: Path, data_copy: Path) -> None:
    out_dir = tmp_path / "reports"
    run_pipeline(data_dir=data_copy, out_dir=out_dir, top_n=2)
    lines = (out_dir / "top_products.csv").read_text(encoding="utf-8").strip().splitlines()
    assert len(lines) == 3
    assert "Top 2" in (out_dir / "report.md").read_text(encoding="utf-8")


def test_cli_runs_and_reports_failures(
    tmp_path: Path,
    data_copy: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    out_dir = tmp_path / "cli-reports"
    code = main(["run", "--data-dir", str(data_copy), "--out-dir", str(out_dir)])
    assert code == 0
    captured = capsys.readouterr()
    assert "RetailPulse 零售经营分析完成" in captured.out
    assert "净收入 ¥33,487.05" in captured.out
    assert "DuckDB 复算：与 pandas 一致" in captured.out
    assert (out_dir / "report.md").is_file()

    bad_code = main(["run", "--data-dir", str(tmp_path / "nope"), "--out-dir", str(out_dir)])
    assert bad_code == 1
    assert "运行失败" in capsys.readouterr().err

    # 质量门禁失败时 CLI 返回 1，并把失败诊断目录写进错误信息；上次成功报告保持不变。
    import retail_analytics.pipeline as pipeline

    original = pipeline.region_channel_performance

    def tampered(enriched):
        frame = original(enriched)
        frame.loc[0, "net_revenue_cents"] = int(frame.loc[0, "net_revenue_cents"]) + 1
        return frame

    monkeypatch.setattr(pipeline, "region_channel_performance", tampered)
    gate_code = main(["run", "--data-dir", str(data_copy), "--out-dir", str(out_dir)])
    assert gate_code == 1
    err = capsys.readouterr().err
    assert "数据校验未通过" in err
    assert str(failure_dir_for(out_dir)) in err
    assert (out_dir / "report.md").is_file()
    assert (failure_dir_for(out_dir) / "quality_report.json").is_file()


def test_quality_gate_fails_when_revenue_does_not_reconcile(
    tmp_path: Path, data_copy: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    import retail_analytics.pipeline as pipeline

    original = pipeline.region_channel_performance

    def tampered(enriched):
        frame = original(enriched)
        frame.loc[0, "net_revenue_cents"] = int(frame.loc[0, "net_revenue_cents"]) + 1
        return frame

    out_dir = tmp_path / "tampered"
    run_pipeline(data_dir=data_copy, out_dir=out_dir)
    before = {
        relative: (out_dir / relative).read_bytes()
        for relative in (
            "report.md",
            "kpi_summary.json",
            "quality_report.json",
            "clean_orders.csv",
            "clean_orders.parquet",
            "figures/weekly_revenue.png",
            "figures/category_revenue.png",
        )
    }

    monkeypatch.setattr(pipeline, "region_channel_performance", tampered)
    with pytest.raises(RuntimeError, match="数据校验未通过") as excinfo:
        run_pipeline(data_dir=data_copy, out_dir=out_dir)

    failure_dir = failure_dir_for(out_dir)
    assert str(failure_dir) in str(excinfo.value)
    # 原子发布：上次成功产物逐字节保持不变，失败诊断隔离在单独的 -failed 目录。
    for relative, content in before.items():
        assert (out_dir / relative).read_bytes() == content, relative
    quality = json.loads((failure_dir / "quality_report.json").read_text(encoding="utf-8"))
    assert quality["all_passed"] is False
    assert quality["checks"]["region_channel_net_revenue_matches_kpi"] is False
    assert not (failure_dir / "report.md").exists()
    assert list(tmp_path.glob(".tampered.staging-*")) == []

    # 修复后重新运行成功：发布新产物并清理上次失败诊断目录。
    monkeypatch.setattr(pipeline, "region_channel_performance", original)
    run_pipeline(data_dir=data_copy, out_dir=out_dir)
    assert not failure_dir.exists()
    passed = json.loads((out_dir / "quality_report.json").read_text(encoding="utf-8"))
    assert passed["all_passed"] is True
