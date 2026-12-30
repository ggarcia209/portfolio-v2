#!/usr/bin/env python3
"""Check hero text contrast over the masked background photograph.

Usage:
    python3 docs/design/scripts/check-hero-image.py

Reads docs/sample-img.jpg, models the CSS crop (background-size: cover,
background-position: center 70%) for a desktop and a mobile viewport, applies
the hero scrim from design-tokens.json, and measures the hero text colours
against the photograph in the text band.

Criterion: contrast measured at the 99th percentile of the text band must clear
WCAG AA (4.5:1 for the small testimonial copy, which is the tightest text on the
hero). The absolute brightest pixel is reported for context.

Exits non-zero if any column misses the target.
"""

import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TOKENS = ROOT / "design-tokens.json"
IMAGE = ROOT.parent / "sample-img.jpg"

BACKGROUND_POSITION_Y = 0.70
TEXT_BAND = (0.30, 0.80)          # vertical slice of the hero the copy occupies
COLUMNS = [("left", 0.00, 0.46), ("right", 0.54, 1.00)]
VIEWPORTS = [
    # name, width, height, scrim token (one overlay at every width)
    ("desktop 1440x820", 1440, 820, "hero-scrim"),
    ("tablet 820x600", 820, 600, "hero-scrim"),
    ("mobile 390x780", 390, 780, "hero-scrim"),
]
AA_TEXT = 4.5


def channel(value: float) -> float:
    srgb = value / 255
    return srgb / 12.92 if srgb <= 0.03928 else ((srgb + 0.055) / 1.055) ** 2.4


def luminance(rgb) -> float:
    return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2])


def contrast(first: float, second: float) -> float:
    high, low = max(first, second), min(first, second)
    return (high + 0.05) / (low + 0.05)


def resolve(tokens, path: str) -> str:
    node = tokens
    for key in path.split("."):
        node = node[key]
    value = node["$value"]
    if isinstance(value, str) and value.startswith("{"):
        return resolve(tokens, value[1:-1])
    return value


def alpha_of(hex_colour: str) -> float:
    value = hex_colour.lstrip("#")
    return int(value[6:8], 16) / 255 if len(value) == 8 else 1.0


def rgb_of(hex_colour: str):
    value = hex_colour.lstrip("#")
    return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4))


def crop_window(image_w, image_h, view_w, view_h):
    scale = max(view_w / image_w, view_h / image_h)
    visible_w, visible_h = view_w / scale, view_h / scale
    offset_x = (image_w - visible_w) / 2
    offset_y = (image_h - visible_h) * BACKGROUND_POSITION_Y
    return offset_x / image_w, offset_y / image_h, visible_w / image_w, visible_h / image_h


def main() -> int:
    tokens = json.loads(TOKENS.read_text())
    image = Image.open(IMAGE).convert("RGB")
    image_w, image_h = image.size
    image.thumbnail((420, 280))

    hero_foreground = luminance(rgb_of(resolve(tokens, "semantic.color.hero-foreground")))
    hero_muted = luminance(rgb_of(resolve(tokens, "semantic.color.hero-muted-foreground")))

    failures = 0
    print(f"| Viewport | Scrim | Column | p50 | p90 | p99 | max | Result |")
    print("| --- | --- | --- | --- | --- | --- | --- | --- |")

    for label, view_w, view_h, scrim_token in VIEWPORTS:
        scrim_hex = resolve(tokens, f"semantic.color.{scrim_token}")
        alpha = alpha_of(scrim_hex)

        fx, fy, fw, fh = crop_window(image_w, image_h, view_w, view_h)
        x0, x1 = int(image.width * fx), int(image.width * (fx + fw))
        y0, y1 = int(image.height * fy), int(image.height * (fy + fh))
        ys0 = y0 + int((y1 - y0) * TEXT_BAND[0])
        ys1 = y0 + int((y1 - y0) * TEXT_BAND[1])

        for column, c0, c1 in COLUMNS:
            xs0 = x0 + int((x1 - x0) * c0)
            xs1 = x0 + int((x1 - x0) * c1)
            samples = sorted(
                luminance(tuple(channel_value * (1 - alpha) for channel_value in image.getpixel((x, y))))
                for y in range(ys0, ys1)
                for x in range(xs0, xs1)
            )
            count = len(samples)
            p50, p90, p99, worst = (
                samples[count // 2],
                samples[int(count * 0.90)],
                samples[int(count * 0.99)],
                samples[-1],
            )
            # the muted token is the lighter of the two, so it is the tightest
            ratio = contrast(hero_muted, p99)
            passed = ratio >= AA_TEXT
            if not passed:
                failures += 1
            print(
                f"| {label} | {alpha * 100:.0f}% black | {column} | "
                f"{contrast(hero_muted, p50):.2f}:1 | {contrast(hero_muted, p90):.2f}:1 | "
                f"{ratio:.2f}:1 | {contrast(hero_foreground, worst):.2f}:1 | "
                f"{'pass' if passed else 'FAIL'} |"
            )

    if failures:
        print(f"\n{failures} hero column(s) below {AA_TEXT}:1 at the 99th percentile.")
        return 1
    print(f"\nHero text clears WCAG AA ({AA_TEXT}:1) over the photograph at the 99th percentile.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
