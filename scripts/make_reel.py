#!/usr/bin/env python3
"""
Usage:
  python3 scripts/make_reel.py <slug>

  Reads:
    drafts/<slug>/slide-01.png through slide-05.png  (1080x1350, 4:5)

  Outputs:
    drafts/<slug>/reel.mp4  — silent 9:16 video (1080x1920), each slide held
                              for 3 seconds, padded with Deep Slate background.
                              AirDrop to phone → post as Reel → add music in app.

Examples:
  python3 scripts/make_reel.py puerto-rico-25
  python3 scripts/make_reel.py chicago-25
"""

import sys
import os
import re
import subprocess
import tempfile
from pathlib import Path

SECONDS_PER_SLIDE = 3
FRAMERATE = 30


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)

    slug = sys.argv[1]
    folder = Path("drafts") / slug

    if not folder.exists():
        print(f"Folder not found: {folder}")
        sys.exit(1)

    slides = sorted(
        p for p in folder.iterdir()
        if re.match(r'^slide-\d+\.png$', p.name, re.IGNORECASE)
    )

    if not slides:
        print(f"No slide-*.png files found in {folder}")
        print("Run make_carousel.py first.")
        sys.exit(1)

    print(f"Found {len(slides)} slides for {slug}...")

    # Write a concat file: each slide repeated for SECONDS_PER_SLIDE * FRAMERATE frames
    with tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False) as f:
        concat_path = f.name
        for slide in slides:
            abs_path = slide.resolve()
            for _ in range(SECONDS_PER_SLIDE * FRAMERATE):
                f.write(f"file '{abs_path}'\n")
                f.write("duration 0.0333333\n")  # 1/30s per frame

    output_path = folder / "reel.mp4"

    # Pad 1080x1350 (4:5) → 1080x1920 (9:16) with Deep Slate (#1A1A2E)
    # 1920 - 1350 = 570px total padding, 285px top + bottom
    vf = "scale=1080:1350,pad=1080:1920:0:285:color=0x1A1A2E,fps=30,format=yuv420p"

    cmd = [
        "ffmpeg", "-y",
        "-f", "concat",
        "-safe", "0",
        "-i", concat_path,
        "-vf", vf,
        "-c:v", "libx264",
        "-preset", "slow",
        "-crf", "18",
        "-movflags", "+faststart",
        str(output_path),
    ]

    print("Generating reel.mp4 (1080x1920, 9:16)...")
    result = subprocess.run(cmd, capture_output=True, text=True)
    os.unlink(concat_path)

    if result.returncode != 0:
        print("FFmpeg error:")
        print(result.stderr)
        sys.exit(1)

    size_mb = output_path.stat().st_size / (1024 * 1024)
    duration = len(slides) * SECONDS_PER_SLIDE
    print(f"  ✓ reel.mp4 — {duration}s, {size_mb:.1f} MB, 1080x1920")
    print(f"\nNext step: AirDrop {folder}/reel.mp4 to your phone → post as Reel → add music.")
    os.system(f'open "{folder.resolve()}"')


if __name__ == "__main__":
    main()
