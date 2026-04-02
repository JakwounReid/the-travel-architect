# Canva Template Spec — The Travel Architect
## 2-5 Instagram Carousel

---

## Canvas Settings
- **Size:** 1080 × 1350 px (4:5 portrait — best reach on Instagram)
- **Slides:** 5 total (3 reach drivers + 2 proximity drivers)
- **DPI:** 150+ for export

---

## Color Palette

| Role | Hex | Use |
|---|---|---|
| Warm Cream | `#F5EFE6` | Backgrounds, text overlays |
| Deep Slate | `#1A1A2E` | Dark text, gradient base |
| Terracotta | `#C4703A` | Accent, slide number highlight |
| Sand | `#D9C5A0` | Secondary text, subtle rule lines |
| White | `#FFFFFF` | Primary slide label text |

---

## Typography

| Element | Font | Size | Weight | Color |
|---|---|---|---|---|
| Slide number (e.g. "01") | Playfair Display | 64px | Bold | White |
| Location name | Inter or Helvetica Neue | 28px | Medium | White |
| Em dash separator | Inter | 28px | Light | Sand (`#D9C5A0`) |
| Subtle descriptor (slides 4–5 only) | Inter | 20px | Light Italic | Sand |

If Playfair Display isn't available in your Canva plan, use **DM Serif Display** or **Cormorant Garamond**.

---

## Slide Layout (All 5 Slides)

### Base Layer Structure (bottom to top)
1. **Full-bleed photo** — fill the entire 1080×1350 canvas
2. **Gradient overlay** — linear, bottom 40% of canvas, `#1A1A2E` at 70% opacity → transparent
3. **Slide label group** — pinned to bottom-left

### Slide Label Group — Position and Spacing
- Left margin: 56px from left edge
- Bottom margin: 72px from bottom edge
- Line 1: Slide number — `"01"` in Playfair Display, 64px, White
- Line 2 (same text block): `"— Location Name"` in Inter 28px, em dash in Sand, location name in White
- Optional line 3 (slides 4–5 only): subtle descriptor in Inter Light Italic, 20px, Sand

**Example — slide 4:**
```
04
— A restored Victorian a block away
```

---

## Slide-by-Slide Guide

### Slide 1 — Reach Driver 1
- Photo: most iconic / most searchable location in the city
- Label: `01 — [Location Name]`
- This is your scroll-stopper. Best photo goes here.

### Slide 2 — Reach Driver 2
- Photo: second recognizable spot
- Label: `02 — [Location Name]`

### Slide 3 — Reach Driver 3
- Photo: neighborhood or scenic spot with strong local identity
- Label: `03 — [Location Name]`

### Slide 4 — Proximity Driver 1 (listing or business)
- Photo: best shot from the listing or business
- Label: `04 — [Property/Business Name]`
- Optional descriptor (subtle): `"3-bed · $1,200/mo"` or `"Walk to [Landmark]"`

### Slide 5 — Proximity Driver 2 (listing or business)
- Photo: best shot from second listing or business
- Label: `05 — [Property/Business Name]`
- Optional descriptor (subtle)

---

## What NOT to put on slides
- No Travel Architect logo or branding
- No website URLs
- No hashtags
- No "swipe" prompts (Instagram handles that)
- No price callouts unless they are genuinely the hook (use sparingly)

All CTAs live in the caption, not on the slides.

---

## Photo Download Workflow
Claude will provide **Unsplash search terms** for each slide in `ig_canva_notes.txt`.

1. Open Unsplash (unsplash.com)
2. Search the term Claude suggests
3. Download the highest resolution available
4. Import into Canva and set as background fill
5. Adjust the crop so the most interesting part of the image is centered

If Unsplash doesn't have the shot, check Pexels next.

---

## Canva Template Build Steps (one-time setup)

1. Create a new design → Custom size → 1080 × 1350
2. Build Slide 1 with a placeholder photo (a solid warm cream block works)
3. Add the gradient overlay rectangle — full width, 40% height from bottom, fill with `#1A1A2E`, opacity 70%, blur 0
4. Add the label group — number, em dash + name, optional descriptor
5. Group the gradient + label layers → name the group `"slide-label"`
6. Duplicate the page 4 times (total 5 slides)
7. Save as a **template** in Canva (right-click page → "Save as template") or keep as your master file

For each new carousel: duplicate the template file → swap photos → update the label text.

---

## Export Settings
- Format: JPG or PNG
- Quality: High (JPG at 90%+ or PNG)
- Export all 5 slides, name them `slide-01.jpg` through `slide-05.jpg`
- Upload to Postiz as a single carousel post
