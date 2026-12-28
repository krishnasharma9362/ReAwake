#!/usr/bin/env python3
"""Regenerate Android launcher icons from the master app assets.

Run this after changing assets/icon.png, the white logo tile or the adaptive
icon layers so the committed mipmap resources cannot go stale.

Two launcher icons exist:
  ic_launcher*        black R on white   (free default)
  ic_launcher_white*  white R on black   (Pro option, activity-alias)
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
    white_icon = load("logo-white.png")
    splash = load("splash-icon.png")
    foreground = load("android-icon-foreground.png")
    background = load("android-icon-background.png")
    foreground_white = load("android-icon-foreground-white.png")
    background_white = load("android-icon-background-white.png")
    monochrome = load("android-icon-monochrome.png")

    for density, size in DENSITIES.items():
        out_dir = os.path.join(RES, "mipmap-" + density)
        os.makedirs(out_dir, exist_ok=True)

        full = icon.resize((size, size), Image.LANCZOS)
        save(full.convert("RGB"), os.path.join(out_dir, "ic_launcher.webp"))
        save(full.convert("RGB"), os.path.join(out_dir, "ic_launcher_round.webp"))

        white_full = white_icon.resize((size, size), Image.LANCZOS)
        save(white_full.convert("RGB"), os.path.join(out_dir, "ic_launcher_white.webp"))
        save(white_full.convert("RGB"), os.path.join(out_dir, "ic_launcher_white_round.webp"))

        save(foreground.resize((size, size), Image.LANCZOS), os.path.join(out_dir, "ic_launcher_foreground.webp"))
        save(background.resize((size, size), Image.LANCZOS), os.path.join(out_dir, "ic_launcher_background.webp"))
        save(
            foreground_white.resize((size, size), Image.LANCZOS),
            os.path.join(out_dir, "ic_launcher_foreground_white.webp"),
        )
        save(
            background_white.resize((size, size), Image.LANCZOS),
            os.path.join(out_dir, "ic_launcher_background_white.webp"),
        )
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
