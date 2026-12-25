from pathlib import Path
from PIL import Image

SOURCE = Path("assets/icon.png")
RES = Path("android/app/src/main/res")
BACKGROUND = "#10132d"
LEGACY_SIZES = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}
FOREGROUND_SIZES = {
    "mipmap-mdpi": 108,
    "mipmap-hdpi": 162,
    "mipmap-xhdpi": 216,
    "mipmap-xxhdpi": 324,
    "mipmap-xxxhdpi": 432,
}

if not SOURCE.is_file():
    raise SystemExit(f"Android icon source not found: {SOURCE}")

logo = Image.open(SOURCE).convert("RGBA")
if logo.width < 1024 or logo.height < 1024:
    raise SystemExit("The Android app icon source must be at least 1024 x 1024 pixels.")
if logo.width != logo.height:
    side = min(logo.size)
    left = (logo.width - side) // 2
    top = (logo.height - side) // 2
    logo = logo.crop((left, top, left + side, top + side))

for folder, size in LEGACY_SIZES.items():
    target = RES / folder
    target.mkdir(parents=True, exist_ok=True)
    icon = logo.resize((size, size), Image.Resampling.LANCZOS)
    icon.save(target / "ic_launcher.png", format="PNG", optimize=True, compress_level=9)
    icon.save(target / "ic_launcher_round.png", format="PNG", optimize=True, compress_level=9)

for folder, size in FOREGROUND_SIZES.items():
    target = RES / folder
    target.mkdir(parents=True, exist_ok=True)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    safe_size = round(size * (2 / 3))
    foreground = logo.resize((safe_size, safe_size), Image.Resampling.LANCZOS)
    offset = ((size - safe_size) // 2, (size - safe_size) // 2)
    canvas.alpha_composite(foreground, offset)
    canvas.save(target / "ic_launcher_foreground.png", format="PNG", optimize=True, compress_level=9)

anydpi = RES / "mipmap-anydpi-v26"
anydpi.mkdir(parents=True, exist_ok=True)
adaptive = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
'''
(anydpi / "ic_launcher.xml").write_text(adaptive, encoding="utf-8")
(anydpi / "ic_launcher_round.xml").write_text(adaptive, encoding="utf-8")

values = RES / "values"
values.mkdir(parents=True, exist_ok=True)
color = f'''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">{BACKGROUND}</color>
</resources>
'''
(values / "ic_launcher_background.xml").write_text(color, encoding="utf-8")

print("Generated compressed legacy and adaptive Android launcher icons from assets/icon.png.")
