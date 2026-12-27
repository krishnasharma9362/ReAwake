#!/usr/bin/env python3
"""Regenerate every app icon asset from the master logo (rewakey-logo.png).

Run this after changing rewakey-logo.png so no stale generated asset ships.
"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
MASTER = os.path.join(ROOT, "rewakey-logo.png")

MASTER_SIZE = (1024, 1024)


def load_master():
    return Image.open(MASTER).convert("RGBA")


def resize(img, size):
    return img.resize(size, Image.LANCZOS)


def save(img, name):
    os.makedirs(ASSETS, exist_ok=True)
    img.save(os.path.join(ASSETS, name), optimize=True)


def main():
    master = load_master()

    # Square app icon used by Expo and the Android mipmap generator.
    icon = resize(master, MASTER_SIZE)
    save(icon.convert("RGB"), "icon.png")

    # Splash screen image.
    save(icon.convert("RGB"), "splash-icon.png")

    # In-app brand mark: the same logo, small, for headers and the About page.
    save(resize(master, (256, 256)).convert("RGB"), "brand-mark.png")

    # Web favicon.
    save(resize(master, (48, 48)).convert("RGB"), "favicon.png")

    # Adaptive icon layers. Android crops the outer third of the foreground,
    # so the logo is drawn smaller in the safe zone. The background is the
    # logo's own black, so the adaptive icon matches the master art.
    fg = Image.new("RGBA", MASTER_SIZE, (0, 0, 0, 0))
    fg.paste(resize(master, (700, 700)), ((1024 - 700) // 2, (1024 - 700) // 2))
    save(fg, "android-icon-foreground.png")
    bg = Image.new("RGB", MASTER_SIZE, (2, 2, 10))
    save(bg, "android-icon-background.png")

    # Monochrome layer: white silhouette of the logo on transparency.
    small = resize(master, (700, 700))
    gray = Image.new("L", MASTER_SIZE, 0)
    gray.paste(small.convert("L"), ((1024 - 700) // 2, (1024 - 700) // 2))
    mono = Image.new("RGBA", MASTER_SIZE, (0, 0, 0, 0))
    mono.putalpha(gray)
    # Tint to white.
    white = Image.new("RGB", MASTER_SIZE, (255, 255, 255))
    mono.paste(white, mask=gray)
    save(mono, "android-icon-monochrome.png")

    # Notification icon: small white silhouette.
    notif = resize(master, (96, 96)).convert("L")
    notif_rgba = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
    notif_rgba.putalpha(notif)
    nwhite = Image.new("RGB", (96, 96), (255, 255, 255))
    notif_rgba.paste(nwhite, mask=notif)
    save(notif_rgba, "notification-icon.png")

    print("Regenerated assets from rewakey-logo.png")
    for name in sorted(os.listdir(ASSETS)):
        if name.endswith(".png"):
            print("  assets/" + name)


if __name__ == "__main__":
    main()
