#!/usr/bin/env python3
"""Measure hero text contrast over the hero photograph.

Usage:
    python3 docs/design/scripts/check-hero-image.py [--stride N] [--write-docs]

Reads docs/sample-img.jpg - the photograph the mockups load as the hero
backdrop - models the CSS crop (background-size: cover, background-position:
center 70%) for three viewports, applies the hero scrim from
design-tokens.json, and measures both hero text tokens against the photograph
in the text band.

Sampling is at the image's own resolution with a stride (2 by default) and no
downscaling: averaging pixels before measuring would pull the bright tail of
the distribution toward the mean and report a contrast the browser never
renders.

Every row reports, for both hero tokens, contrast at the 99th percentile and at
the single brightest pixel of the band. The row passes only if the tightest of
those pairs clears WCAG AA (4.5:1). The quote panel is measured as well: the
panel background is composited over the scrimmed pixels and the muted token is
measured against it, which is what the testimonial copy actually sits on.

The WCAG constants come from docs/design/scripts/color.mjs, so this check and
check-contrast.mjs cannot drift apart on the formula.

The table below the "Measured contrast over the photograph" heading in
brand-guidelines.md is verified against this run; `--write-docs` refreshes it.

Exits non-zero if any column misses the target or the documented table is stale.
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TOKENS = ROOT / "design-tokens.json"
GUIDELINES = ROOT / "brand-guidelines.md"
COLOR = ROOT / "scripts" / "color.mjs"
IMAGE = ROOT.parent / "sample-img.jpg"
DOCS_HEADING = "#### Measured contrast over the photograph"

BACKGROUND_POSITION_Y = 0.70
TEXT_BAND = (0.30, 0.80)  # vertical slice of the hero the copy occupies
COLUMNS = [("left", 0.00, 0.46), ("right", 0.54, 1.00)]
VIEWPORTS = [
    # name, width, height
    ("desktop 1440x820", 1440, 820),
    ("tablet 820x600", 820, 600),
    ("mobile 390x780", 390, 780),
]
AA_TEXT = 4.5
DEFAULT_STRIDE = 2


def wcag_constants() -> dict[str, Any]:
    """Read the luminance constants from color.mjs - the single copy."""
    result = subprocess.run(
        ["node", str(COLOR), "--wcag-constants"],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        raise RuntimeError(
            "cannot read the WCAG constants from color.mjs; node is required for this check"
        )
    return json.loads(result.stdout)


WCAG = wcag_constants()


def channel(value: float) -> float:
    """Linearise one 8-bit sRGB channel."""
    srgb = value / 255
    if srgb <= WCAG["channelThreshold"]:
        return srgb / WCAG["linearSlope"]
    return ((srgb + WCAG["linearOffset"]) / WCAG["linearScale"]) ** WCAG["linearExponent"]


def luminance(rgb: tuple[float, float, float]) -> float:
    """Relative luminance of an sRGB triple."""
    red, green, blue = WCAG["weights"]
    return red * channel(rgb[0]) + green * channel(rgb[1]) + blue * channel(rgb[2])


def contrast(first: float, second: float) -> float:
    """Contrast ratio between two relative luminances."""
    high, low = max(first, second), min(first, second)
    return (high + 0.05) / (low + 0.05)


def resolve(tokens: dict[str, Any], path: str) -> str:
    """Resolve a token path, following `{primitive...}` references."""
    node: Any = tokens
    for key in path.split("."):
        node = node[key]
    value = node["$value"]
    if isinstance(value, str) and value.startswith("{"):
        return resolve(tokens, value[1:-1])
    return value


def alpha_of(hex_colour: str) -> float:
    """Alpha channel of `#RRGGBBAA`, or 1.0 for an opaque `#RRGGBB`."""
    value = hex_colour.lstrip("#")
    return int(value[6:8], 16) / 255 if len(value) == 8 else 1.0


def rgb_of(hex_colour: str) -> tuple[int, int, int]:
    """The `r, g, b` components of a hex colour."""
    value = hex_colour.lstrip("#")
    return (int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16))


def crop_window(
    image_w: int, image_h: int, view_w: int, view_h: int
) -> tuple[float, float, float, float]:
    """The visible slice of the image for a `cover`-cropped viewport."""
    scale = max(view_w / image_w, view_h / image_h)
    visible_w, visible_h = view_w / scale, view_h / scale
    offset_x = (image_w - visible_w) / 2
    offset_y = (image_h - visible_h) * BACKGROUND_POSITION_Y
    return offset_x / image_w, offset_y / image_h, visible_w / image_w, visible_h / image_h


def composite(
    pixel: tuple[int, int, int], layers: list[tuple[float, tuple[int, int, int]]]
) -> tuple[float, float, float]:
    """Composite overlay layers over a pixel, each as (alpha, colour)."""
    red, green, blue = float(pixel[0]), float(pixel[1]), float(pixel[2])
    for alpha, colour in layers:
        red = red * (1 - alpha) + colour[0] * alpha
        green = green * (1 - alpha) + colour[1] * alpha
        blue = blue * (1 - alpha) + colour[2] * alpha
    return (red, green, blue)


def band_luminances(
    image: "Image.Image",
    view_w: int,
    view_h: int,
    column: tuple[str, float, float],
    layers: list[tuple[float, tuple[int, int, int]]],
    stride: int,
) -> list[float]:
    """Sorted luminances of the text band under the given overlay layers."""
    image_w, image_h = image.size
    fx, fy, fw, fh = crop_window(image_w, image_h, view_w, view_h)
    x0, x1 = int(image_w * fx), int(image_w * (fx + fw))
    y0, y1 = int(image_h * fy), int(image_h * (fy + fh))
    ys0 = y0 + int((y1 - y0) * TEXT_BAND[0])
    ys1 = y0 + int((y1 - y0) * TEXT_BAND[1])
    _, c0, c1 = column
    xs0 = x0 + int((x1 - x0) * c0)
    xs1 = x0 + int((x1 - x0) * c1)
    pixels = image.load()
    values = [
        luminance(composite(pixels[x, y], layers))
        for y in range(ys0, ys1, stride)
        for x in range(xs0, xs1, stride)
    ]
    values.sort()
    return values


def percentile(values: list[float], fraction: float) -> float:
    """The luminance at `fraction` through the sorted band."""
    return values[min(len(values) - 1, int(len(values) * fraction))]


def markdown_table(header: list[str], rows: list[list[str]]) -> list[str]:
    """Render cells as the padded Markdown table Prettier produces."""
    widths = [max(3, len(header[i]), *(len(row[i]) for row in rows)) for i in range(len(header))]
    rule = ["-" * width for width in widths]
    lines = []
    for row in [header, rule, *rows]:
        cells = [f"{cell:<{widths[i]}}" for i, cell in enumerate(row)]
        lines.append("| " + " | ".join(cells) + " |")
    return lines


def sync_docs(table_lines: list[str], write: bool) -> int:
    """Verify, or refresh, the measured table in brand-guidelines.md."""
    line_list = GUIDELINES.read_text().splitlines()
    heading = next(
        (i for i, line in enumerate(line_list) if line.strip() == DOCS_HEADING), None
    )
    if heading is None:
        print(f"brand-guidelines.md has no {DOCS_HEADING!r} heading.", file=sys.stderr)
        return 1
    first = next((i for i, line in enumerate(line_list) if i > heading and line.startswith("|")), None)
    if first is None:
        print("brand-guidelines.md has no measured table under that heading.", file=sys.stderr)
        return 1
    last = next(
        (i for i, line in enumerate(line_list) if i >= first and not line.startswith("|")),
        len(line_list),
    )
    synced = line_list[:first] + table_lines + line_list[last:]
    if synced == line_list:
        return 0
    if write:
        GUIDELINES.write_text("\n".join(synced) + "\n")
        print("\nbrand-guidelines.md hero contrast table rewritten.")
        return 0
    print(
        "\nbrand-guidelines.md hero contrast table is stale: run this script with --write-docs.",
        file=sys.stderr,
    )
    return 1


def main(argv: list[str]) -> int:
    stride = DEFAULT_STRIDE
    if "--stride" in argv:
        stride = int(argv[argv.index("--stride") + 1])
    write_docs = "--write-docs" in argv

    tokens = json.loads(TOKENS.read_text())
    image = Image.open(IMAGE).convert("RGB")
    print(f"measuring {IMAGE.name}: {image.size[0]}x{image.size[1]}, stride {stride}")

    muted = luminance(rgb_of(resolve(tokens, "semantic.color.hero-muted-foreground")))
    foreground = luminance(rgb_of(resolve(tokens, "semantic.color.hero-foreground")))
    scrim_hex = resolve(tokens, "semantic.color.hero-scrim")
    panel_hex = resolve(tokens, "semantic.color.hero-quote-bg")
    scrim = (alpha_of(scrim_hex), rgb_of(scrim_hex))
    panel = (alpha_of(panel_hex), rgb_of(panel_hex))

    header = [
        "Viewport",
        "Scrim",
        "Column",
        "muted p50",
        "muted p99",
        "muted max",
        "fg max",
        "panel",
        "Result",
    ]
    rows: list[list[str]] = []
    failures = 0

    for label, view_w, view_h in VIEWPORTS:
        for column in COLUMNS:
            values = band_luminances(image, view_w, view_h, column, [scrim], stride)
            panel_values = band_luminances(image, view_w, view_h, column, [scrim, panel], stride)
            ratios = {
                "p50": contrast(muted, percentile(values, 0.50)),
                "p99": contrast(muted, percentile(values, 0.99)),
                "muted max": contrast(muted, values[-1]),
                "fg max": contrast(foreground, values[-1]),
                "panel": contrast(muted, panel_values[-1]),
            }
            tightest = min(ratios.values())
            passed = tightest >= AA_TEXT
            failures += 0 if passed else 1
            rows.append(
                [
                    label,
                    f"{scrim[0] * 100:.0f}% black",
                    column[0],
                    f"{ratios['p50']:.2f}:1",
                    f"{ratios['p99']:.2f}:1",
                    f"{ratios['muted max']:.2f}:1",
                    f"{ratios['fg max']:.2f}:1",
                    f"{ratios['panel']:.2f}:1",
                    "pass" if passed else "FAIL",
                ]
            )

    table_lines = markdown_table(header, rows)
    for line in table_lines:
        print(line)

    doc_problems = sync_docs(table_lines, write_docs)

    if failures:
        print(f"\n{failures} hero column(s) below {AA_TEXT}:1 on their tightest measured pair.")
        return 1
    print(
        f"\nHero text clears WCAG AA ({AA_TEXT}:1) against the brightest pixel of the text band, "
        "in both columns, at every viewport, including inside the quote panel."
    )
    return 1 if doc_problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
