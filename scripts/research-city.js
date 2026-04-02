#!/usr/bin/env node
// Usage: node scripts/research-city.js "<City, State>"
// Example: node scripts/research-city.js "Chicago, IL"
//
// Queries Google Places for the top 3 landmarks in the city,
// checks Notion for any To Process listings in that city,
// and writes drafts/[city-slug]-25/research.json ready for the copywriter.

import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import { resolve, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(__dirname, '..');

// --- Config ---
function loadEnv() {
  const lines = readFileSync(join(ROOT, '.env'), 'utf8').split('\n');
  return Object.fromEntries(lines.filter(l => l.includes('=')).map(l => {
    const [k, ...v] = l.split('=');
    return [k.trim(), v.join('=').trim()];
  }));
}

const env = loadEnv();
const PLACES_KEY = env.GOOGLE_PLACES_API_KEY;
const NOTION_TOKEN = env.NOTION_API_KEY;
const LISTINGS_DB_ID = '330d85d9-a794-8033-8321-e589b85df63a';

if (!PLACES_KEY) {
  console.error('Missing GOOGLE_PLACES_API_KEY in .env');
  process.exit(1);
}

const city = process.argv.slice(2).join(' ');
if (!city) {
  console.error('Usage: node scripts/research-city.js "Chicago, IL"');
  process.exit(1);
}

// Slug: "Chicago, IL" → "chicago-25"
const citySlug = city.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '') + '-25';
const draftsDir = join(ROOT, 'drafts', citySlug);

// --- Google Places ---
async function getTopLandmarks(cityName) {
  const query = `top landmarks and tourist attractions ${cityName}`;
  const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&key=${PLACES_KEY}`;
  const res = await fetch(url);
  const data = await res.json();

  if (data.status !== 'OK') {
    throw new Error(`Places API error: ${data.status} — ${data.error_message || ''}`);
  }

  // Take top 3 by review count × rating score
  return data.results
    .slice(0, 10)
    .sort((a, b) => (b.rating * Math.log(b.user_ratings_total + 1)) - (a.rating * Math.log(a.user_ratings_total + 1)))
    .slice(0, 3)
    .map((place, i) => ({
      slide_number: i + 1,
      name: place.name,
      why: `${place.rating}★ across ${place.user_ratings_total.toLocaleString()} reviews — ${place.types?.slice(0,2).join(', ') || 'landmark'}`,
      photo_source: `Unsplash search: ${place.name} ${cityName.split(',')[0]}`,
      google_place_id: place.place_id,
    }));
}

// --- Notion ---
async function getChicagoListings(cityName) {
  if (!NOTION_TOKEN) {
    console.log('  No NOTION_API_KEY in .env — skipping Notion lookup.');
    return [];
  }

  const cityBase = cityName.split(',')[0].trim().toLowerCase();
  const res = await fetch('https://api.notion.com/v1/search', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${NOTION_TOKEN}`,
      'Content-Type': 'application/json',
      'Notion-Version': '2022-06-28',
    },
    body: JSON.stringify({ page_size: 50 }),
  });

  const data = await res.json();
  return (data.results || []).filter(page => {
    if (page.object !== 'page') return false;
    const status = page.properties?.Status?.select?.name;
    const location = page.properties?.Location?.rich_text?.map(t => t.plain_text).join('').toLowerCase();
    return status === 'To Process' && location.includes(cityBase);
  }).map(page => ({
    name: page.properties?.['Property Title']?.title?.map(t => t.plain_text).join('') || 'Unnamed listing',
    notion_page_id: page.id,
    airbnb_url: page.properties?.URL?.url || null,
    location: page.properties?.Location?.rich_text?.map(t => t.plain_text).join('') || '',
  }));
}

// --- Main ---
async function main() {
  console.log(`\nResearching: ${city}`);
  console.log(`Output: drafts/${citySlug}/research.json\n`);

  // 1. Get reach drivers from Google Places
  console.log('Fetching reach drivers from Google Places...');
  const reachDrivers = await getTopLandmarks(city);
  reachDrivers.forEach(r => console.log(`  ${r.slide_number}. ${r.name} — ${r.why}`));

  // 2. Get proximity drivers from Notion
  console.log('\nChecking Notion for To Process listings...');
  const listings = await getChicagoListings(city);
  if (listings.length === 0) {
    console.log('  No listings found. Add some to Notion first.');
  } else {
    listings.forEach((l, i) => console.log(`  ${i + 1}. ${l.name}`));
  }

  const proximityDrivers = listings.slice(0, 2).map((l, i) => ({
    slide_number: 4 + i,
    name: l.name,
    angle: 'See Airbnb listing for full details',
    notion_page_id: l.notion_page_id,
    airbnb_url: l.airbnb_url,
  }));

  // Fill empty slots with placeholders
  while (proximityDrivers.length < 2) {
    const i = proximityDrivers.length;
    proximityDrivers.push({
      slide_number: 4 + i,
      name: '[Add listing to Notion]',
      angle: 'No listing found — add one to Notion with Status = To Process',
      notion_page_id: null,
      airbnb_url: null,
    });
  }

  // 3. Build research.json
  const isDeepKnowledge = ['puerto rico', 'milwaukee'].some(loc =>
    city.toLowerCase().includes(loc)
  );

  const research = {
    content_type: '2-5 Carousel',
    carousel_title: `5 reasons ${city.split(',')[0]} belongs on your list`,
    city,
    deep_knowledge_location: isDeepKnowledge,
    reach_drivers: reachDrivers,
    proximity_drivers: proximityDrivers,
    cta: `Follow for places to stay while exploring ${city.split(',')[0]}`,
    red_flags: proximityDrivers.some(p => !p.airbnb_url)
      ? ['One or more proximity driver slots are empty — add listings to Notion']
      : [],
  };

  // 4. Write file
  mkdirSync(draftsDir, { recursive: true });
  const outPath = join(draftsDir, 'research.json');
  writeFileSync(outPath, JSON.stringify(research, null, 2));

  console.log(`\nresearch.json written to drafts/${citySlug}/`);
  console.log('\nNext: run the copywriter to generate slide copy and caption.');
  console.log(`  Say "write copy for ${citySlug}" and I will generate ig_slides.txt, ig_caption.txt, ig_canva_notes.txt`);
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
