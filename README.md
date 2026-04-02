# The Travel Architect — Content Pipeline

An automated content pipeline for [The Travel Architect](https://jakwoun.me/thetravelarchitect) — a relocation guide brand covering Milwaukee and Puerto Rico.

Given a city name, the pipeline researches top landmarks via Google Places, pulls property listings from Notion, generates carousel slide copy and captions, builds branded image slides, and pushes draft posts to Instagram via Postiz.

## Pipeline

```
research-city.js       →  drafts/<slug>/research.json
[Claude copywriter]    →  ig_slides.txt, ig_caption.txt, ig_canva_notes.txt
make_carousel.py       →  slide-01.png … slide-05.png
push-to-postiz.js      →  Instagram draft in Postiz scheduler
```

Reels follow the same flow with `make_reel.py` + `push-to-postiz.js --reel`.

## Scripts

| Script | Description |
|---|---|
| `scripts/research-city.js` | Queries Google Places for top landmarks + Notion for local listings |
| `scripts/make_carousel.py` | Generates branded 1080×1350 carousel slides from photos + copy |
| `scripts/make_reel.py` | Assembles reel video from footage clips |
| `scripts/push-to-postiz.js` | Uploads media and creates draft post in Postiz |
| `scripts/add-listing.js` | Adds a new property listing to Notion |
| `scripts/fetch-listing.sh` | Fetches listing data from Airbnb URL |
| `scripts/bookmarklet.js` | Browser bookmarklet for quick listing capture |

## Setup

```bash
cp .env.example .env
# Fill in your API keys

# Node scripts
node scripts/research-city.js "Chicago, IL"

# Python scripts
python3 -m venv .venv
source .venv/bin/activate
pip install pillow
python3 scripts/make_carousel.py chicago-25
```

## Stack

- **Node.js** — city research, Notion sync, Postiz API
- **Python / Pillow** — carousel image generation
- **Google Places API** — landmark data
- **Notion API** — property listing management
- **Postiz** — Instagram scheduling

## Part of

[jakwoun.me](https://jakwoun.me) · [The Travel Architect](https://jakwoun.me/thetravelarchitect)
