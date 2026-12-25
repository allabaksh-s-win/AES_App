#!/usr/bin/env python3
"""Generate Android launcher icons + splash screens from the AES logo.

Binary images are not committed to git; CI runs this before building.
Source logo: ../../assets/images/aes-logo.png (440x198, white background).
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
MOBILE = Path(__file__).resolve().parents[1]
RES = MOBILE / "android/app/src/main/res"
LOGO = Image.open(ROOT / "assets/images/aes-logo.png").convert("RGB")
BRAND = (201, 80, 58)  # #c9503a


def canvas(w, h, logo_frac=0.72, bar=True):
    img = Image.new("RGB", (w, h), "white")
    lw = int(w * logo_frac)
    lh = int(LOGO.height * lw / LOGO.width)
    if lh > int(h * 0.6):
        lh = int(h * 0.6)
        lw = int(LOGO.width * lh / LOGO.height)
    logo = LOGO.resize((lw, lh), Image.LANCZOS)
    img.paste(logo, ((w - lw) // 2, (h - lh) // 2))
    if bar:
        d = ImageDraw.Draw(img)
        bh = max(4, h // 60)
        d.rectangle([0, h - bh, w, h], fill=BRAND)
    return img


def save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, "PNG")


# Launcher icons
for density, size in [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96),
                      ("xxhdpi", 144), ("xxxhdpi", 192)]:
    icon = canvas(size, size, logo_frac=0.88, bar=False)
    save(icon, RES / f"mipmap-{density}/ic_launcher.png")
    save(icon, RES / f"mipmap-{density}/ic_launcher_round.png")
    fg = canvas(int(size * 2.25), int(size * 2.25), logo_frac=0.62, bar=False)
    save(fg, RES / f"mipmap-{density}/ic_launcher_foreground.png")

# Splash screens
splashes = {
    "drawable/splash.png": (480, 800),
    "drawable-port-mdpi/splash.png": (320, 480),
    "drawable-port-hdpi/splash.png": (480, 800),
    "drawable-port-xhdpi/splash.png": (720, 1280),
    "drawable-port-xxhdpi/splash.png": (960, 1600),
    "drawable-port-xxxhdpi/splash.png": (1280, 1920),
    "drawable-land-mdpi/splash.png": (480, 320),
    "drawable-land-hdpi/splash.png": (800, 480),
    "drawable-land-xhdpi/splash.png": (1280, 720),
    "drawable-land-xxhdpi/splash.png": (1600, 960),
    "drawable-land-xxxhdpi/splash.png": (1920, 1280),
}
for rel, (w, h) in splashes.items():
    save(canvas(w, h), RES / rel)

# Store / future iOS sources
save(canvas(1024, 1024, logo_frac=0.8, bar=False), MOBILE / "resources/icon.png")
save(canvas(2732, 2732, logo_frac=0.5), MOBILE / "resources/splash.png")
print("Icons and splash screens generated.")
