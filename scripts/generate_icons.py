"""Pure-Python 4x supersampled PNG icon generator for Mellow (16/48/128px)."""
from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path


def clamp(v: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if v < lo else hi if v > hi else v


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def blend_over(dst: tuple[float, float, float, float], src: tuple[float, float, float, float]) -> tuple[float, float, float, float]:
    sr, sg, sb, sa = src
    dr, dg, db, da = dst
    out_a = sa + da * (1.0 - sa)
    if out_a <= 1e-6:
        return (0.0, 0.0, 0.0, 0.0)
    r = (sr * sa + dr * da * (1.0 - sa)) / out_a
    g = (sg * sa + dg * da * (1.0 - sa)) / out_a
    b = (sb * sa + db * da * (1.0 - sa)) / out_a
    return (r, g, b, out_a)


def rounded_rect_sdf(x: float, y: float, half_w: float, half_h: float, radius: float) -> float:
    qx = abs(x) - (half_w - radius)
    qy = abs(y) - (half_h - radius)
    outside = math.hypot(max(qx, 0.0), max(qy, 0.0))
    inside = min(max(qx, qy), 0.0)
    return outside + inside - radius


def sample_pixel(nx: float, ny: float) -> tuple[float, float, float, float]:
    """Evaluate Mellow icon color at normalized coords in [-1, 1]."""
    # Rounded espresso tile
    tile_d = rounded_rect_sdf(nx, ny, 0.92, 0.92, 0.42)
    if tile_d > 0.03:
        return (0.0, 0.0, 0.0, 0.0)
    tile_alpha = clamp((0.02 - tile_d) / 0.04)

    # Subtle warm radial ambient glow inside tile
    glow_dist = math.hypot(nx, ny - 0.12)
    glow_t = clamp(1.0 - glow_dist / 1.15)
    bg_r = lerp(32.0, 56.0, glow_t * 0.55) / 255.0
    bg_g = lerp(27.0, 44.0, glow_t * 0.55) / 255.0
    bg_b = lerp(24.0, 36.0, glow_t * 0.55) / 255.0
    col = (bg_r, bg_g, bg_b, tile_alpha)

    # Delicate warm parchment inner rim
    if -0.07 <= tile_d <= 0.0:
        rim_a = clamp(1.0 - abs(tile_d + 0.025) / 0.035) * 0.18 * tile_alpha
        col = blend_over(col, (243 / 255.0, 235 / 255.0, 226 / 255.0, rim_a))

    # Warm horizon sun dome (above y = 0.28)
    dome_y = 0.26
    dome_r = 0.50
    dist = math.hypot(nx, ny - dome_y)
    if ny <= dome_y + 0.02 and dist <= dome_r + 0.03:
        dome_edge = clamp((dome_r - dist + 0.015) / 0.03)
        cut_edge = clamp((dome_y - ny + 0.01) / 0.02)
        a = dome_edge * cut_edge * tile_alpha
        if a > 0.0:
            grad_t = clamp((ny - (dome_y - dome_r)) / dome_r)
            sr = lerp(245.0, 217.0, grad_t) / 255.0
            sg = lerp(214.0, 119.0, grad_t) / 255.0
            sb = lerp(180.0, 87.0, grad_t) / 255.0
            col = blend_over(col, (sr, sg, sb, a))

    # Crisp parchment horizon line
    line_y = 0.36
    line_half_w = 0.56
    line_half_h = 0.045
    line_d = rounded_rect_sdf(nx, ny - line_y, line_half_w, line_half_h, line_half_h)
    if line_d < 0.025:
        la = clamp((0.015 - line_d) / 0.03) * 0.88 * tile_alpha
        col = blend_over(col, (243 / 255.0, 235 / 255.0, 226 / 255.0, la))

    return col


def encode_png(width: int, height: int, rgba_bytes: bytes) -> bytes:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack("!I", len(data)) + tag + data + struct.pack("!I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack("!IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")


def render_icon(size: int, out_path: Path) -> None:
    ss = 4
    buf = bytearray(size * size * 4)
    for py in range(size):
        for px in range(size):
            r_acc = g_acc = b_acc = a_acc = 0.0
            for sy in range(ss):
                for sx in range(ss):
                    nx = ((px + (sx + 0.5) / ss) / size) * 2.0 - 1.0
                    ny = ((py + (sy + 0.5) / ss) / size) * 2.0 - 1.0
                    r, g, b, a = sample_pixel(nx, ny)
                    r_acc += r * a
                    g_acc += g * a
                    b_acc += b * a
                    a_acc += a
            n = ss * ss
            a_avg = a_acc / n
            if a_avg > 1e-6:
                r_out = int(round(clamp(r_acc / a_acc) * 255))
                g_out = int(round(clamp(g_acc / a_acc) * 255))
                b_out = int(round(clamp(b_acc / a_acc) * 255))
            else:
                r_out = g_out = b_out = 0
            a_out = int(round(clamp(a_avg) * 255))
            idx = (py * size + px) * 4
            buf[idx : idx + 4] = bytes((r_out, g_out, b_out, a_out))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(encode_png(size, size, bytes(buf)))


def generate_all(icons_dir: Path) -> None:
    for size in (16, 48, 128):
        render_icon(size, icons_dir / f"icon{size}.png")


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    generate_all(root / "src" / "assets" / "icons")
    print("Generated Mellow icons (16, 48, 128px).")
