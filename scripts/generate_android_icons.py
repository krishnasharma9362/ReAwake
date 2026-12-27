#!/usr/bin/env python3
"""Regenerate Android launcher icons from the master app assets.

Run this after changing assets/icon.png or the adaptive icon layers so the
committed mipmap resources cannot go stale.
"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")

DENSITIES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}

# Expo splash logo sizes, per screen density.
SPLASH = {"mdpi": 288, "hdpi": 432, "xhdpi": 576, "xxhdpi": 864, "xxxhdpi": 1152}


def load(name):
    return Image.open(os.path.join(ASSETS, name)).convert("RGBA")


def save(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, "WEBP")


def main():
    icon = load("icon.png")
    splash = load("splash-icon.png")
    foreground = load("android-icon-foreground.png")
    background = load("android-icon-background.png")
    monochrome = load("android-icon-monochrome.png")

    for density, size in DENSITIES.items():
        out_dir = os.path.join(RES, "mipmap-" + density)
        os.makedirs(out_dir, exist_ok=True)
        full = icon.resize((size, size), Image.LANCZOS)
        save(full.convert("RGB"), os.path.join(out_dir, "ic_launcher.webp"))
        save(full.convert("RGB"), os.path.join(out_dir, "ic_launcher_round.webp"))
        save(foreground.resize((size, size), Image.LANCZOS), os.path.join(out_dir, "ic_launcher_foreground.webp"))
        save(background.resize((size, size), Image.LANCZOS), os.path.join(out_dir, "ic_launcher_background.webp"))
        save(monochrome.resize((size, size), Image.LANCZOS), os.path.join(out_dir, "ic_launcher_monochrome.webp"))

    # The committed splash drawables must follow the master logo too. AAPT
    # needs real PNG data here, so write PNG (not the launcher WebP format).
    for density, size in SPLASH.items():
        out_dir = os.path.join(RES, "drawable-" + density)
        os.makedirs(out_dir, exist_ok=True)
        splash.resize((size, size), Image.LANCZOS).convert("RGBA").save(
            os.path.join(out_dir, "splashscreen_logo.png"), "PNG", optimize=True
        )


if __name__ == "__main__":
    main()
