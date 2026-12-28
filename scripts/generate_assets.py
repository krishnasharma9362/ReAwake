#!/usr/bin/env python3
"""Regenerate every app asset from the two master logos.

Masters live in the repo root:
  logo-white.png  white R on black  (Pro option)
  logo-black.png  black R on white  (free default)

Run this after changing either master so no stale generated asset ships.
"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
WHITE_MASTER = os.path.join(ROOT, "logo-white.png")
BLACK_MASTER = os.path.join(ROOT, "logo-black.png")

MASTER_SIZE = (1024, 1024)


def load(path):
    return Image.open(path).convert("RGBA")


def resize(img, size):
    return img.resize(size, Image.LANCZOS)


def save(img, name):
    os.makedirs(ASSETS, exist_ok=True)
    img.save(os.path.join(ASSETS, name), optimize=True)


def silhouette(master, size, colour, pad=162):
    """The R shape as one flat colour on transparency, inside the safe zone."""
    inner = MASTER_SIZE[0] - pad * 2
    small = resize(master, (inner, inner))
    # White pixels are the mark in logo-white.png, so they become the alpha.
    alpha = small.convert("L")
    mask = Image.new("L", MASTER_SIZE, 0)
    mask.paste(alpha, (pad, pad))
    layer = Image.new("RGBA", MASTER_SIZE, (0, 0, 0, 0))
    flat = Image.new("RGB", MASTER_SIZE, colour)
    layer.paste(flat, mask=mask)
    return resize(layer, size)


def main():
    white = load(WHITE_MASTER)
    black = load(BLACK_MASTER)

    # Local copies of both masters, for the Android icon script.
    save(resize(black, MASTER_SIZE).convert("RGB"), "logo-black.png")
    save(resize(white, MASTER_SIZE).convert("RGB"), "logo-white.png")

    # Default app icon: the black mark on white, the free logo.
    save(resize(black, MASTER_SIZE).convert("RGB"), "icon.png")

    # Splash mark. It stays the brand mark on the dark splash background.
    save(resize(white, MASTER_SIZE).convert("RGB"), "splash-icon.png")

    # In-app marks. Both are complete tiles, so they read on any theme.
    save(resize(black, (256, 256)).convert("RGB"), "brand-mark-black.png")
    save(resize(white, (256, 256)).convert("RGB"), "brand-mark-white.png")
    # Kept for older imports: the free mark.
    save(resize(black, (256, 256)).convert("RGB"), "brand-mark.png")

    # Web favicon.
    save(resize(black, (48, 48)).convert("RGB"), "favicon.png")

    # Adaptive icon layers for the default (black) icon.
    save(silhouette(white, MASTER_SIZE, (10, 9, 14)), "android-icon-foreground.png")
    bg = Image.new("RGB", MASTER_SIZE, (253, 252, 249))
    save(bg, "android-icon-background.png")

    # Adaptive icon layers for the Pro white icon.
    save(silhouette(white, MASTER_SIZE, (250, 250, 252)), "android-icon-foreground-white.png")
    bg_white = Image.new("RGB", MASTER_SIZE, (2, 2, 10))
    save(bg_white, "android-icon-background-white.png")

    # Monochrome layer: white mark on transparency, for themed icons.
    save(silhouette(white, MASTER_SIZE, (255, 255, 255)), "android-icon-monochrome.png")

    # Notification icon: small white silhouette.
    save(silhouette(white, (96, 96), (255, 255, 255), pad=6), "notification-icon.png")

    print("Regenerated assets from logo-white.png and logo-black.png")
    for name in sorted(os.listdir(ASSETS)):
        if name.endswith(".png"):
            print("  assets/" + name)


if __name__ == "__main__":
    main()
