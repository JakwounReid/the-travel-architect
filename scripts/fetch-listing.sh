#!/bin/bash

# Usage:
#   ./fetch-listing.sh                          — process all URLs in queue.txt
#   ./fetch-listing.sh <url1> <url2> ...        — process specific URLs directly

SCRIPT_DIR="$(dirname "$0")"
DRAFTS_DIR="$SCRIPT_DIR/../drafts"
QUEUE_FILE="$SCRIPT_DIR/../queue.txt"

fetch_listing() {
  local URL="$1"
  local QUEUE_FILE="$2"

  RESPONSE=$(curl -s -X POST "http://192.168.1.233:5678/webhook/3BmdxlYYLCRWWIHx/webhook/airbnb-listing" \
    -H "Content-Type: application/json" \
    -d "{\"url\": \"$URL\"}")

  LISTING_NAME=$(echo "$RESPONSE" | jq -r '.listing_name')

  if [ "$LISTING_NAME" = "null" ] || [ -z "$LISTING_NAME" ]; then
    echo "❌ Error fetching: $URL"
    echo "$RESPONSE"
    return 1
  fi
  FILENAME=$(echo "$LISTING_NAME" | tr '[:upper:]' '[:lower:]' | sed 's/[^a-z0-9]/-/g' | sed 's/--*/-/g' | sed 's/^-//;s/-$//')

  OUTPUT_DIR="$DRAFTS_DIR/${FILENAME}"
  PHOTOS_DIR="$OUTPUT_DIR/photos"

  mkdir -p "$PHOTOS_DIR"

  echo "$RESPONSE" | jq -r '.caption'        > "$OUTPUT_DIR/ig_caption.txt"
  echo "$RESPONSE" | jq -r '.slides_text'    > "$OUTPUT_DIR/ig_slides.txt"
  echo "$RESPONSE" | jq -r '.canva_notes'    > "$OUTPUT_DIR/ig_canva_notes.txt"

  PHOTOS=$(echo "$RESPONSE" | jq -r '.photos[]')
  COUNT=1
  while IFS= read -r PHOTO_URL; do
    EXT="${PHOTO_URL##*.}"
    curl -s -o "$PHOTOS_DIR/photo-${COUNT}.${EXT}" "$PHOTO_URL"
    COUNT=$((COUNT + 1))
  done <<< "$PHOTOS"

  # Remove URL from queue file (only if processing from queue)
  if [ -n "$QUEUE_FILE" ] && [ -f "$QUEUE_FILE" ]; then
    ESCAPED=$(printf '%s\n' "$URL" | sed 's/[[\.*^$()+?{|]/\\&/g')
    sed -i '' "/^${ESCAPED}$/d" "$QUEUE_FILE"
  fi

  echo "✅ Done — $LISTING_NAME"
}

export -f fetch_listing
export DRAFTS_DIR

# If URLs passed as args, use those. Otherwise read from queue.txt.
if [ -n "$1" ]; then
  URLS=("$@")
  QUEUE=""
else
  if [ ! -f "$QUEUE_FILE" ]; then
    echo "No queue.txt found and no URLs provided."
    exit 1
  fi
  mapfile -t URLS < <(grep -v '^\s*#' "$QUEUE_FILE" | grep -v '^\s*$')
  QUEUE="$QUEUE_FILE"
fi

if [ ${#URLS[@]} -eq 0 ]; then
  echo "No URLs to process. Add some to queue.txt."
  exit 0
fi

echo "Fetching ${#URLS[@]} listing(s) in parallel..."

for URL in "${URLS[@]}"; do
  fetch_listing "$URL" "$QUEUE" &
done

wait
echo "All done."
