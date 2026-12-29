"""用 matplotlib 的非交互后端生成可复现图表。

图表标签使用英文，避免在没有中文字体的服务器或容器里出现方块字；
中文结论与指标解释放在 report.md 中。输出固定为 PNG，便于直接嵌入报告。
"""

from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import pandas as pd  # noqa: E402

BLUE = "#2f6da8"
ORANGE = "#b4532a"
INK = "#1f2933"
GRID = "#d9dee5"

CATEGORY_LABELS = {
    "数码": "Electronics",
    "家居": "Home",
    "运动": "Sports",
    "服饰": "Apparel",
}


def _style_axis(ax: plt.Axes) -> None:
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.spines["left"].set_color(GRID)
    ax.spines["bottom"].set_color(GRID)
    ax.tick_params(colors=INK, labelsize=9)
    ax.yaxis.grid(True, color=GRID, linewidth=0.8, alpha=0.8)
    ax.set_axisbelow(True)


def plot_weekly_revenue(weekly: pd.DataFrame, output_path: Path) -> Path:
    """柱状图展示每周净收入，折线展示 4 周滚动平均。"""
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if weekly.empty:
        raise ValueError("周度数据为空，无法生成图表")

    weeks = weekly["week_start"].dt.strftime("%m-%d").tolist()
    revenue = (weekly["net_revenue_cents"].astype(float) / 100.0).tolist()
    rolling = (weekly["rolling_4w_revenue_cents"].astype(float) / 100.0).tolist()
    positions = list(range(len(weeks)))

    fig, ax = plt.subplots(figsize=(9.2, 4.2))
    bars = ax.bar(positions, revenue, color=BLUE, width=0.62, label="Weekly net revenue")
    ax.plot(
        positions,
        rolling,
        color=ORANGE,
        marker="o",
        markersize=4,
        linewidth=2,
        label="4-week rolling average",
    )
    ax.set_title("RetailPulse · Weekly Net Revenue (CNY)", loc="left", color=INK, fontsize=12, pad=12)
    ax.set_ylabel("Net revenue (CNY)", color=INK, fontsize=10)
    ax.set_xticks(positions)
    ax.set_xticklabels(weeks, rotation=0)
    ax.set_xlabel("Week starting (MM-DD)", color=INK, fontsize=10)
    _style_axis(ax)
    ax.legend(frameon=False, fontsize=9, loc="upper left")
    max_value = max(revenue + rolling) if revenue else 0.0
    ax.set_ylim(0, max_value * 1.18 if max_value > 0 else 1)
    for bar, value in zip(bars, revenue, strict=True):
        ax.text(
            bar.get_x() + bar.get_width() / 2,
            bar.get_height(),
            f"{value:,.0f}",
            ha="center",
            va="bottom",
            fontsize=7.5,
            color=INK,
        )
    fig.tight_layout()
    fig.savefig(output_path, dpi=150, bbox_inches="tight", metadata={"Software": "retail-analytics"})
    plt.close(fig)
    return output_path


def plot_category_revenue(categories: pd.DataFrame, output_path: Path) -> Path:
    """横向条形图展示各品类净收入，从高到低排列。"""
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if categories.empty:
        raise ValueError("品类数据为空，无法生成图表")

    ordered = categories.sort_values("net_revenue_cents", ascending=True, kind="mergesort")
    labels = [CATEGORY_LABELS.get(str(name), str(name)) for name in ordered["category"]]
    revenue = (ordered["net_revenue_cents"].astype(float) / 100.0).tolist()

    fig, ax = plt.subplots(figsize=(8.4, 3.6))
    bars = ax.barh(labels, revenue, color=BLUE, height=0.56)
    ax.set_title("RetailPulse · Net Revenue by Category (CNY)", loc="left", color=INK, fontsize=12, pad=12)
    ax.set_xlabel("Net revenue (CNY)", color=INK, fontsize=10)
    _style_axis(ax)
    ax.yaxis.grid(False)
    ax.xaxis.grid(True, color=GRID, linewidth=0.8, alpha=0.8)
    max_value = max(revenue) if revenue else 0.0
    ax.set_xlim(0, max_value * 1.18 if max_value > 0 else 1)
    for bar, value in zip(bars, revenue, strict=True):
        ax.text(
            bar.get_width(),
            bar.get_y() + bar.get_height() / 2,
            f" {value:,.0f}",
            va="center",
            ha="left",
            fontsize=9,
            color=INK,
        )
    fig.tight_layout()
    fig.savefig(output_path, dpi=150, bbox_inches="tight", metadata={"Software": "retail-analytics"})
    plt.close(fig)
    return output_path
