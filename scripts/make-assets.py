"""Generate ikon + splash NEXSENSE (blue glowing cyberpunk) secara lokal.

Desain: lingkaran radar sensor bercahaya biru + titik pusat + gelombang,
di atas latar navy gelap Scorpio Boyz Nex. Tanpa layanan berbayar.
Jalankan: python3 scripts/make-assets.py
"""
import math
import os

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), "..", "assets")
os.makedirs(ROOT, exist_ok=True)

BG = (2, 6, 23)
CYAN = (56, 189, 248)
CYAN_SOFT = (125, 211, 252)
TEXT = (224, 242, 254)


def draw_radar(size: int, with_bg: bool = True) -> Image.Image:
    img = Image.new("RGBA", (size, size), BG + (255,) if with_bg else (0, 0, 0, 0))
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx = cy = size // 2
    max_r = int(size * 0.38)
    for frac, alpha, width in [(1.0, 200, max(2, size // 90)), (0.68, 150, max(2, size // 110)), (0.38, 120, max(2, size // 130))]:
        r = int(max_r * frac)
        gd.ellipse([cx - r, cy - r, cx + r, cy + r], outline=CYAN + (alpha,), width=width)
    # Sapuan radar
    r = max_r
    gd.pieslice([cx - r, cy - r, cx + r, cy + r], start=-95, end=-25, fill=CYAN + (70,))
    # Garis silang tipis
    gd.line([cx - max_r, cy, cx + max_r, cy], fill=CYAN_SOFT + (60,), width=max(1, size // 220))
    gd.line([cx, cy - max_r, cx, cy + max_r], fill=CYAN_SOFT + (60,), width=max(1, size // 220))
    # Titik anomali di kuadran kanan atas
    ax = cx + int(max_r * 0.55)
    ay = cy - int(max_r * 0.5)
    ar = max(4, size // 42)
    gd.ellipse([ax - ar, ay - ar, ax + ar, ay + ar], fill=(244, 114, 182, 255))
    # Titik pusat
    cr = max(5, size // 34)
    gd.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=TEXT + (255,))

    blurred = glow.filter(ImageFilter.GaussianBlur(radius=max(2, size // 90)))
    img.alpha_composite(blurred)
    img.alpha_composite(glow)
    return img


# Ikon utama 1024
draw_radar(1024).convert("RGB").save(os.path.join(ROOT, "icon.png"))
# Adaptive icon foreground (transparan, konten di zona aman tengah)
fg = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
radar = draw_radar(760, with_bg=False)
fg.alpha_composite(radar, (132, 132))
fg.save(os.path.join(ROOT, "adaptive-icon.png"))
# Splash 1284x2778: radar + teks sederhana (tanpa font eksternal, pakai default besar)
splash = Image.new("RGB", (1284, 2778), BG)
radar_big = draw_radar(900, with_bg=False)
splash.paste(radar_big, (192, 760), radar_big)
d = ImageDraw.Draw(splash)
try:
    from PIL import ImageFont
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 120)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 52)
except Exception:
    font = small = None
d.text((642, 1850), "NEXSENSE", fill=TEXT, font=font, anchor="mm")
d.text((642, 1980), "Ghost Hunt Lab", fill=CYAN_SOFT, font=small, anchor="mm")
d.text((642, 2080), "Scorpio Boyz Nex", fill=(100, 116, 139), font=small, anchor="mm")
splash.save(os.path.join(ROOT, "splash.png"))
print("assets:", sorted(os.listdir(ROOT)))
