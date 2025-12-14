#!/usr/bin/env python3
from __future__ import annotations

import binascii
import math
import os
import struct
import zlib
from pathlib import Path


def clamp(value: float, low: float, high: float) -> float:
    return low if value < low else high if value > high else value


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    if edge0 == edge1:
        return 0.0
    t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def write_png(path: Path, width: int, height: int, pixels: bytes, *, has_alpha: bool) -> None:
    bpp = 4 if has_alpha else 3
    expected = width * height * bpp
    if len(pixels) != expected:
        raise ValueError(f"Pixel buffer length mismatch: got {len(pixels)}, expected {expected}")

    # PNG signature
    out = bytearray(b"\x89PNG\r\n\x1a\n")

    def add_chunk(chunk_type: bytes, data: bytes) -> None:
        out.extend(struct.pack(">I", len(data)))
        out.extend(chunk_type)
        out.extend(data)
        crc = binascii.crc32(chunk_type)
        crc = binascii.crc32(data, crc)
        out.extend(struct.pack(">I", crc & 0xFFFFFFFF))

    color_type = 6 if has_alpha else 2
    ihdr = struct.pack(">IIBBBBB", width, height, 8, color_type, 0, 0, 0)
    add_chunk(b"IHDR", ihdr)

    # Raw image: each row preceded by filter type 0
    row_bytes = width * bpp
    raw = bytearray((row_bytes + 1) * height)
    src = 0
    dst = 0
    for _ in range(height):
        raw[dst] = 0
        dst += 1
        raw[dst : dst + row_bytes] = pixels[src : src + row_bytes]
        src += row_bytes
        dst += row_bytes

    compressed = zlib.compress(bytes(raw), level=9)
    add_chunk(b"IDAT", compressed)
    add_chunk(b"IEND", b"")

    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(out)


def sd_segment(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    abx = bx - ax
    aby = by - ay
    apx = px - ax
    apy = py - ay
    denom = abx * abx + aby * aby
    if denom <= 0.0:
        dx = apx
        dy = apy
        return math.hypot(dx, dy)
    t = (apx * abx + apy * aby) / denom
    t = clamp(t, 0.0, 1.0)
    cx = ax + abx * t
    cy = ay + aby * t
    return math.hypot(px - cx, py - cy)


def alpha_stroke(dist: float, width: float, aa: float) -> float:
    half = width * 0.5
    return 1.0 - smoothstep(half - aa, half + aa, dist)


def alpha_fill(signed_dist: float, aa: float) -> float:
    return 1.0 - smoothstep(-aa, aa, signed_dist)


def alpha_arc(
    px: float,
    py: float,
    cx: float,
    cy: float,
    radius: float,
    width: float,
    angle_min: float,
    angle_max: float,
    aa: float,
) -> float:
    qx = px - cx
    qy = py - cy
    angle = math.atan2(qy, qx)
    if angle < angle_min or angle > angle_max:
        return 0.0
    ring_dist = abs(math.hypot(qx, qy) - radius)
    return alpha_stroke(ring_dist, width, aa)


def symbol_components(px: float, py: float, *, scale: float, aa: float, stroke_boost: float) -> tuple[float, float]:
    # Scale: smaller symbol => divide coordinates by scale (< 1.0).
    px /= scale
    py /= scale

    road_w = 0.085 * stroke_boost
    ai_w = 0.040 * stroke_boost
    dot_r = 0.070 * stroke_boost

    # Road: two gentle curves via polyline segments.
    # Coordinates live in [-1, 1].
    l0 = (-0.30, 0.50)
    l1 = (-0.18, 0.12)
    l2 = (-0.07, -0.18)
    r0 = (0.30, 0.50)
    r1 = (0.18, 0.12)
    r2 = (0.07, -0.18)

    dl = min(
        sd_segment(px, py, l0[0], l0[1], l1[0], l1[1]),
        sd_segment(px, py, l1[0], l1[1], l2[0], l2[1]),
    )
    dr = min(
        sd_segment(px, py, r0[0], r0[1], r1[0], r1[1]),
        sd_segment(px, py, r1[0], r1[1], r2[0], r2[1]),
    )
    road_alpha = max(alpha_stroke(dl, road_w, aa), alpha_stroke(dr, road_w, aa))

    # AI node + radar arcs.
    cx, cy = 0.0, -0.30
    dot_alpha = alpha_fill(math.hypot(px - cx, py - cy) - dot_r, aa)

    a_min = -5.0 * math.pi / 6.0
    a_max = -1.0 * math.pi / 6.0
    arc1 = alpha_arc(px, py, cx, cy, 0.16, ai_w, a_min, a_max, aa)
    arc2 = alpha_arc(px, py, cx, cy, 0.24, ai_w, a_min, a_max, aa)
    ai_alpha = max(dot_alpha, arc1, arc2)

    return road_alpha, ai_alpha


def render_background(width: int, height: int) -> bytearray:
    top = (0x0B, 0x3D, 0x91)
    bottom = (0x00, 0xB4, 0xD8)
    pixels = bytearray(width * height * 3)
    idx = 0

    inv_w = 1.0 / max(1, width - 1)
    inv_h = 1.0 / max(1, height - 1)
    for y in range(height):
        t = y * inv_h
        base_r = lerp(top[0], bottom[0], t)
        base_g = lerp(top[1], bottom[1], t)
        base_b = lerp(top[2], bottom[2], t)
        for x in range(width):
            nx = (x * inv_w - 0.5) * 2.0
            ny = (y * inv_h - 0.5) * 2.0
            r2 = nx * nx + ny * ny
            vignette = 1.0 - 0.14 * r2

            hx = (x * inv_w - 0.23)
            hy = (y * inv_h - 0.20)
            highlight = math.exp(-((hx * hx + hy * hy) / 0.020))

            rr = clamp(base_r * vignette + 255.0 * 0.07 * highlight, 0.0, 255.0)
            gg = clamp(base_g * vignette + 255.0 * 0.07 * highlight, 0.0, 255.0)
            bb = clamp(base_b * vignette + 255.0 * 0.07 * highlight, 0.0, 255.0)

            pixels[idx] = int(rr + 0.5)
            pixels[idx + 1] = int(gg + 0.5)
            pixels[idx + 2] = int(bb + 0.5)
            idx += 3
    return pixels


def render_icon_rgb(size: int, *, scale: float) -> bytes:
    bg = render_background(size, size)
    pixels = bytearray(size * size * 3)

    inv = 1.0 / size
    aa = (2.0 / size) * 1.35
    stroke_boost = 1.30 if size <= 64 else 1.15 if size <= 128 else 1.0

    idx = 0
    for y in range(size):
        py = ((y + 0.5) * inv) * 2.0 - 1.0
        for x in range(size):
            px = ((x + 0.5) * inv) * 2.0 - 1.0
            road_a, ai_a = symbol_components(px, py, scale=scale, aa=aa, stroke_boost=stroke_boost)
            a = max(road_a, ai_a)

            br = bg[idx]
            bg_ = bg[idx + 1]
            bb = bg[idx + 2]

            # Composite white logo over background.
            rr = br + (255 - br) * a
            gg = bg_ + (255 - bg_) * a
            bb2 = bb + (255 - bb) * a

            pixels[idx] = int(rr + 0.5)
            pixels[idx + 1] = int(gg + 0.5)
            pixels[idx + 2] = int(bb2 + 0.5)
            idx += 3

    return bytes(pixels)


def render_background_rgb(size: int) -> bytes:
    return bytes(render_background(size, size))


def render_symbol_rgba(
    size: int,
    *,
    scale: float,
    color_road: tuple[int, int, int],
    color_ai: tuple[int, int, int],
    background: tuple[int, int, int, int] = (0, 0, 0, 0),
) -> bytes:
    pixels = bytearray(size * size * 4)
    inv = 1.0 / size
    aa = (2.0 / size) * 1.35
    stroke_boost = 1.30 if size <= 64 else 1.15 if size <= 128 else 1.0

    br, bg, bb, ba = background
    idx = 0
    for y in range(size):
        py = ((y + 0.5) * inv) * 2.0 - 1.0
        for x in range(size):
            px = ((x + 0.5) * inv) * 2.0 - 1.0
            road_a, ai_a = symbol_components(px, py, scale=scale, aa=aa, stroke_boost=stroke_boost)

            a = max(road_a, ai_a)
            if a <= 0.0:
                pixels[idx] = br
                pixels[idx + 1] = bg
                pixels[idx + 2] = bb
                pixels[idx + 3] = ba
                idx += 4
                continue

            rr, gg, bb2 = color_road if road_a >= ai_a else color_ai
            # Premultiplied-ish blend over optional background.
            out_a = clamp(ba / 255.0 + a * (1.0 - ba / 255.0), 0.0, 1.0)
            if out_a <= 0.0:
                pixels[idx] = 0
                pixels[idx + 1] = 0
                pixels[idx + 2] = 0
                pixels[idx + 3] = 0
                idx += 4
                continue

            # Blend RGB
            bg_a = ba / 255.0
            fg_a = a
            out_r = (br * bg_a + rr * fg_a * (1.0 - bg_a)) / out_a
            out_g = (bg * bg_a + gg * fg_a * (1.0 - bg_a)) / out_a
            out_b = (bb * bg_a + bb2 * fg_a * (1.0 - bg_a)) / out_a

            pixels[idx] = int(clamp(out_r, 0.0, 255.0) + 0.5)
            pixels[idx + 1] = int(clamp(out_g, 0.0, 255.0) + 0.5)
            pixels[idx + 2] = int(clamp(out_b, 0.0, 255.0) + 0.5)
            pixels[idx + 3] = int(out_a * 255.0 + 0.5)
            idx += 4

    return bytes(pixels)


def render_full_icon_rgba(size: int, *, scale: float) -> bytes:
    bg = render_background(size, size)
    pixels = bytearray(size * size * 4)

    inv = 1.0 / size
    aa = (2.0 / size) * 1.35
    stroke_boost = 1.30 if size <= 64 else 1.15 if size <= 128 else 1.0

    idx = 0
    for y in range(size):
        py = ((y + 0.5) * inv) * 2.0 - 1.0
        for x in range(size):
            px = ((x + 0.5) * inv) * 2.0 - 1.0
            road_a, ai_a = symbol_components(px, py, scale=scale, aa=aa, stroke_boost=stroke_boost)
            a = max(road_a, ai_a)

            br = bg[(idx // 4) * 3]
            bg_ = bg[(idx // 4) * 3 + 1]
            bb = bg[(idx // 4) * 3 + 2]

            rr = br + (255 - br) * a
            gg = bg_ + (255 - bg_) * a
            bb2 = bb + (255 - bb) * a

            pixels[idx] = int(rr + 0.5)
            pixels[idx + 1] = int(gg + 0.5)
            pixels[idx + 2] = int(bb2 + 0.5)
            pixels[idx + 3] = 255
            idx += 4

    return bytes(pixels)


def main() -> int:
    repo_root = Path(__file__).resolve().parent.parent

    # Display icon (square, iOS-safe, no alpha)
    app_icon_rgb = render_icon_rgb(1024, scale=1.0)
    write_png(repo_root / "assets/images/icon.png", 1024, 1024, app_icon_rgb, has_alpha=False)
    write_png(
        repo_root / "ios/safeDrive/Images.xcassets/AppIcon.appiconset/App-Icon-1024x1024@1x.png",
        1024,
        1024,
        app_icon_rgb,
        has_alpha=False,
    )

    # Web favicon (small, still readable)
    favicon_rgb = render_icon_rgb(48, scale=1.05)
    write_png(repo_root / "assets/images/favicon.png", 48, 48, favicon_rgb, has_alpha=False)

    # Splash logo: two-tone mark on transparent background (Expo uses backgroundColor)
    splash = render_symbol_rgba(
        1024,
        scale=0.95,
        color_road=(0x0B, 0x3D, 0x91),
        color_ai=(0x00, 0xB4, 0xD8),
    )
    write_png(repo_root / "assets/images/splash-icon.png", 1024, 1024, splash, has_alpha=True)

    # iOS splash logo sizes
    splash_200 = render_symbol_rgba(
        200,
        scale=0.95,
        color_road=(0x0B, 0x3D, 0x91),
        color_ai=(0x00, 0xB4, 0xD8),
    )
    splash_400 = render_symbol_rgba(
        400,
        scale=0.95,
        color_road=(0x0B, 0x3D, 0x91),
        color_ai=(0x00, 0xB4, 0xD8),
    )
    splash_600 = render_symbol_rgba(
        600,
        scale=0.95,
        color_road=(0x0B, 0x3D, 0x91),
        color_ai=(0x00, 0xB4, 0xD8),
    )
    write_png(
        repo_root / "ios/safeDrive/Images.xcassets/SplashScreenLogo.imageset/image.png",
        200,
        200,
        splash_200,
        has_alpha=True,
    )
    write_png(
        repo_root / "ios/safeDrive/Images.xcassets/SplashScreenLogo.imageset/image@2x.png",
        400,
        400,
        splash_400,
        has_alpha=True,
    )
    write_png(
        repo_root / "ios/safeDrive/Images.xcassets/SplashScreenLogo.imageset/image@3x.png",
        600,
        600,
        splash_600,
        has_alpha=True,
    )

    # Android adaptive icon assets used by Expo config.
    android_bg = render_background_rgb(512)
    write_png(
        repo_root / "assets/images/android-icon-background.png",
        512,
        512,
        android_bg,
        has_alpha=False,
    )

    android_fg = render_symbol_rgba(
        512,
        scale=0.86,
        color_road=(255, 255, 255),
        color_ai=(255, 255, 255),
    )
    write_png(
        repo_root / "assets/images/android-icon-foreground.png",
        512,
        512,
        android_fg,
        has_alpha=True,
    )

    android_mono = render_symbol_rgba(
        432,
        scale=0.86,
        color_road=(255, 255, 255),
        color_ai=(255, 255, 255),
    )
    write_png(
        repo_root / "assets/images/android-icon-monochrome.png",
        432,
        432,
        android_mono,
        has_alpha=True,
    )

    # Android native resources (Expo prebuild output)
    mipmap_sizes = {
        "mdpi": (48, 108),
        "hdpi": (72, 162),
        "xhdpi": (96, 216),
        "xxhdpi": (144, 324),
        "xxxhdpi": (192, 432),
    }

    for density, (legacy, adaptive) in mipmap_sizes.items():
        mipmap_dir = repo_root / f"android/app/src/main/res/mipmap-{density}"

        # Legacy icons
        icon_rgba = render_full_icon_rgba(legacy, scale=1.0)
        write_png(mipmap_dir / "ic_launcher.webp", legacy, legacy, icon_rgba, has_alpha=True)
        write_png(mipmap_dir / "ic_launcher_round.webp", legacy, legacy, icon_rgba, has_alpha=True)

        # Adaptive layers
        bg_layer = render_background_rgb(adaptive)
        write_png(mipmap_dir / "ic_launcher_background.webp", adaptive, adaptive, bg_layer, has_alpha=False)

        fg_layer = render_symbol_rgba(
            adaptive,
            scale=0.86,
            color_road=(255, 255, 255),
            color_ai=(255, 255, 255),
        )
        write_png(mipmap_dir / "ic_launcher_foreground.webp", adaptive, adaptive, fg_layer, has_alpha=True)

        mono_layer = render_symbol_rgba(
            adaptive,
            scale=0.86,
            color_road=(255, 255, 255),
            color_ai=(255, 255, 255),
        )
        write_png(mipmap_dir / "ic_launcher_monochrome.webp", adaptive, adaptive, mono_layer, has_alpha=True)

    splash_sizes = {
        "mdpi": 288,
        "hdpi": 432,
        "xhdpi": 576,
        "xxhdpi": 864,
        "xxxhdpi": 1152,
    }
    for density, size in splash_sizes.items():
        splash_logo = render_symbol_rgba(
            size,
            scale=0.95,
            color_road=(0x0B, 0x3D, 0x91),
            color_ai=(0x00, 0xB4, 0xD8),
        )
        write_png(
            repo_root / f"android/app/src/main/res/drawable-{density}/splashscreen_logo.png",
            size,
            size,
            splash_logo,
            has_alpha=True,
        )

    print("✅ Branding assets generated.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

