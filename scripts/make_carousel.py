#!/usr/bin/env python3
"""
Usage:
  python3 scripts/make_carousel.py <slug>

  Reads:
    drafts/<slug>/photos/photo-01.jpg (through photo-05.jpg)
    drafts/<slug>/ig_slides.txt

  Outputs:
    drafts/<slug>/slide-01.png through slide-05.png

  Photos should be named photo-01 through photo-05, matching slide order.
  Download from Unsplash using the search terms in ig_canva_notes.txt.

Examples:
  python3 scripts/make_carousel.py puerto-rico-25
  python3 scripts/make_carousel.py chicago-25
"""

import sys
import os
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

# ── Config ────────────────────────────────────────────────────────────────────
OUTPUT_SIZE    = (1080, 1350)   # 4:5 portrait
GRADIENT_STOP  = 0.45           # gradient covers bottom 45% of canvas

# Colors
WHITE     = (255, 255, 255)
SAND      = (217, 197, 160)     # #D9C5A0
SLATE     = (26, 26, 46)        # #1A1A2E

# Layout
MARGIN_LEFT   = 56
MARGIN_BOTTOM = 72

# Font paths — falls back to system default if not found
FONT_PATHS = {
    "serif":      "/System/Library/Fonts/Supplemental/Georgia.ttf",
    "sans":       "/System/Library/Fonts/HelveticaNeue.ttc",
    "sans_index": 0,
}
# ──────────────────────────────────────────────────────────────────────────────


def load_font(style, size):
    try:
        if style == "serif":
            return ImageFont.truetype(FONT_PATHS["serif"], size)
        else:
            return ImageFont.truetype(FONT_PATHS["sans"], size, index=FONT_PATHS["sans_index"])
    except Exception:
        return ImageFont.load_default()


def fit_image(img, size):
    """Center-crop image to fill size (cover), then resize."""
    img = img.convert("RGB")
    w, h = img.size
    target_w, target_h = size
    scale = max(target_w / w, target_h / h)
    new_w, new_h = int(w * scale), int(h * scale)
    img = img.resize((new_w, new_h), Image.LANCZOS)
    left = (new_w - target_w) // 2
    top  = (new_h - target_h) // 2
    return img.crop((left, top, left + target_w, top + target_h))


def draw_gradient_overlay(img):
    """Linear gradient: transparent at top of gradient zone → SLATE at bottom."""
    w, h = img.size
    grad_h = int(h * GRADIENT_STOP)
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    for i in range(grad_h):
        alpha = int(178 * (i / grad_h))  # 0 → 178 (≈70% opacity at bottom)
        y = h - grad_h + i
        draw.rectangle([(0, y), (w, y + 1)], fill=(*SLATE, alpha))
    return Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")


def make_slide(photo_path, label_text, descriptor, slide_num, total_slides):
    """
    label_text  — e.g. "01 — Old San Juan"
    descriptor  — e.g. "River pool · Deep in the mountains" or None
    """
    img = Image.open(photo_path)
    img = fit_image(img, OUTPUT_SIZE)
    img = draw_gradient_overlay(img)
    draw = ImageDraw.Draw(img)

    w, h = OUTPUT_SIZE

    # ── Parse label: split "01" from "— Old San Juan" ──────────────────────
    m = re.match(r'^(\d+)\s*—\s*(.+)$', label_text.strip())
    if m:
        slide_num_str = m.group(1)
        location_str  = m.group(2).strip()
    else:
        slide_num_str = str(slide_num).zfill(2)
        location_str  = label_text.strip()

    # ── Fonts ───────────────────────────────────────────────────────────────
    font_num        = load_font("serif", 72)    # slide number — large, serif
    font_dash       = load_font("sans",  28)    # em dash
    font_location   = load_font("sans",  28)    # location name
    font_descriptor = load_font("sans",  20)    # optional descriptor

    # ── Measure text heights ─────────────────────────────────────────────────
    _, _, _, num_h       = draw.textbbox((0, 0), slide_num_str, font=font_num)
    _, _, _, loc_h       = draw.textbbox((0, 0), location_str,  font=font_location)
    _, _, _, desc_h      = draw.textbbox((0, 0), "X",           font=font_descriptor)

    line_gap   = 8
    desc_gap   = 10
    block_h    = num_h + line_gap + loc_h
    if descriptor:
        block_h += desc_gap + desc_h

    # ── Draw from bottom up ──────────────────────────────────────────────────
    y_base = h - MARGIN_BOTTOM - block_h
    x      = MARGIN_LEFT

    # Slide number
    draw.text((x, y_base), slide_num_str, font=font_num, fill=WHITE)
    y_base += num_h + line_gap

    # "— Location Name" on one line: dash in Sand, location in White
    dash = "— "
    _, _, dash_w, _ = draw.textbbox((0, 0), dash, font=font_dash)
    draw.text((x, y_base), dash, font=font_dash, fill=SAND)
    draw.text((x + dash_w, y_base), location_str, font=font_location, fill=WHITE)
    y_base += loc_h

    # Optional descriptor
    if descriptor:
        y_base += desc_gap
        draw.text((x, y_base), descriptor, font=font_descriptor, fill=SAND)

    return img


def parse_slides(slides_path):
    """
    Parse ig_slides.txt. Returns list of dicts in slide order:
      [{label: str, descriptor: str|None}, ...]
    """
    slides = []
    current = None
    for line in slides_path.read_text().splitlines():
        line = line.strip()
        if line.startswith("SLIDE "):
            if current is not None:
                slides.append(current)
            current = {"label": None, "descriptor": None}
        elif line.startswith("Label text:") and current is not None:
            current["label"] = line[len("Label text:"):].strip()
        elif line.startswith("Descriptor:") and current is not None:
            val = line[len("Descriptor:"):].strip()
            current["descriptor"] = None if val.lower() in ("none", "(none)", "") else val
    if current is not None:
        slides.append(current)
    return slides


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)

    slug   = sys.argv[1]
    folder = Path("drafts") / slug

    if not folder.exists():
        print(f"Folder not found: {folder}")
        sys.exit(1)

    photos_dir = folder / "photos"
    if not photos_dir.exists():
        print(f"No photos/ folder found at {photos_dir}")
        print("Download photos from Unsplash and save them as photo-01.jpg through photo-05.jpg")
        sys.exit(1)

    # Accept photo-01.jpg, photo-01.jpeg, photo-01.png, photo-01.webp
    photos = sorted(
        p for p in photos_dir.iterdir()
        if re.match(r'^photo-\d+\.(jpg|jpeg|png|webp)$', p.name, re.IGNORECASE)
    )

    if not photos:
        print(f"No photos found in {photos_dir}. Name them photo-01.jpg through photo-05.jpg")
        sys.exit(1)

    slides_path = folder / "ig_slides.txt"
    if not slides_path.exists():
        print(f"Missing {slides_path} — run 'write copy for {slug}' first")
        sys.exit(1)

    slides = parse_slides(slides_path)

    if len(slides) < len(photos):
        print(f"Warning: {len(photos)} photos but only {len(slides)} slides in ig_slides.txt")

    print(f"Generating {len(photos)} slides for {slug}...")

    for i, photo_path in enumerate(photos):
        slide_num = i + 1
        slide_data = slides[i] if i < len(slides) else {"label": f"{slide_num:02d}", "descriptor": None}

        label      = slide_data["label"] or f"{slide_num:02d}"
        descriptor = slide_data["descriptor"]

        slide = make_slide(photo_path, label, descriptor, slide_num, len(photos))
        out_path = folder / f"slide-{slide_num:02d}.png"
        slide.save(out_path, "PNG")
        print(f"  ✓ slide-{slide_num:02d}.png")

    print(f"\nDone — {folder.resolve()}")
    os.system(f'open "{folder.resolve()}"')


if __name__ == "__main__":
    main()
