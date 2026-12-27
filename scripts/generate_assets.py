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

    # Web favicon.
    save(resize(master, (48, 48)).convert("RGB"), "favicon.png")

    # Adaptive icon layers. The foreground is the logo; the background is the
    # app's splash colour so the adaptive icon matches the in-app theme.
    save(resize(master, MASTER_SIZE), "android-icon-foreground.png")
    bg = Image.new("RGB", MASTER_SIZE, (23, 15, 34))
    save(bg, "android-icon-background.png")

    # Monochrome layer: white silhouette of the logo on transparency.
    gray = resize(master, MASTER_SIZE).convert("L")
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


if __name__ == "__main__":
    main()
