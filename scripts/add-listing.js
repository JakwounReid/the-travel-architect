#!/usr/bin/env node
// Usage: node scripts/add-listing.js <url1> [url2] [url3] ...
// Example: node scripts/add-listing.js https://www.airbnb.com/rooms/111 https://www.airbnb.com/rooms/222
//
// Fetches each Airbnb listing via the Ubuntu server (residential IP),
// extracts title, location, price, and description,
// then creates a Notion entry for each with Status = "To Process".

import { readFileSync } from 'fs';
import { resolve, join } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(__dirname, '..');

// --- Config ---
function loadEnv() {
  const lines = readFileSync(join(ROOT, '.env'), 'utf8').split('\n');
  return Object.fromEntries(
    lines.filter(l => l.includes('=')).map(l => {
      const [k, ...v] = l.split('=');
      return [k.trim(), v.join('=').trim()];
    })
  );
}

const env = loadEnv();
const NOTION_TOKEN = env.NOTION_API_KEY;
const SERVER = 'jakwoun@192.168.1.233';
const LISTINGS_DB_ID = '330d85d9-a794-8033-8321-e589b85df63a';

if (!NOTION_TOKEN) {
  console.error('Missing NOTION_API_KEY in .env');
  process.exit(1);
}

const rawUrls = process.argv.slice(2);
if (rawUrls.length === 0) {
  console.error('Usage: node scripts/add-listing.js <url1> [url2] [url3] ...');
  process.exit(1);
}

function cleanAirbnbUrl(rawUrl) {
  const match = rawUrl.match(/airbnb\.com\/rooms\/(\d+)/);
  return match ? `https://www.airbnb.com/rooms/${match[1]}` : rawUrl;
}

// --- Fetch via server ---
function fetchViaServer(url) {
  const cmd = `ssh ${SERVER} "curl -s -L \
    -H 'User-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36' \
    -H 'Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' \
    -H 'Accept-Language: en-US,en;q=0.5' \
    '${cleanAirbnbUrl(url)}'"`;
  return execSync(cmd, { maxBuffer: 10 * 1024 * 1024 }).toString();
}

// --- Extract listing data from Airbnb HTML ---
function extractListing(html) {
  // Title — "name":"The Bad Manor"
  const titleMatch = html.match(/"name":"((?:[^"\\]|\\.){10,120})"/);
  const title = titleMatch ? JSON.parse(`"${titleMatch[1]}"`) : 'Airbnb Listing';

  // Location — find all subtitle values that look like "City, State" or "City, State, Country"
  // then pick the first one that ends with a known country or state name
  const subtitleMatches = [...html.matchAll(/"subtitle":"([A-Z][^"]{2,80})"/g)].map(m => m[1]);
  const locationSubtitle = subtitleMatches.find(s =>
    /,\s*[A-Z]/.test(s) &&
    !s.includes('http') &&
    !/^(Add|Show|Translate|Vacation|This|Age|Under|Reviews|By)/.test(s)
  );
  const cityMatch = html.match(/"city":"([^"]+)"/);
  const stateMatch = html.match(/"state":"([^"]+)"/);
  const location = locationSubtitle
    || [cityMatch?.[1], stateMatch?.[1]].filter(Boolean).join(', ')
    || 'Location unknown';

  // Price per night — "$123 per night" or localizedNightlyPrice
  const priceMatch = html.match(/"localizedNightlyPrice":"([^"]+)"/);
  const price = priceMatch ? priceMatch[1] : null;

  // Description — strip HTML tags from htmlText
  const descMatch = html.match(/"htmlText":"((?:[^"\\]|\\.){50,}?)","readMoreButton"/);
  const description = descMatch
    ? JSON.parse(`"${descMatch[1]}"`)
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 400)
    : null;

  if (title === 'Airbnb Listing' && location === 'Location unknown') {
    throw new Error('Could not extract listing data. Airbnb may have blocked the request.');
  }

  return { title, price, location, description };
}

// --- Check for duplicate in Notion ---
async function isDuplicate(cleanUrl) {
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
  const roomId = cleanUrl.match(/rooms\/(\d+)/)?.[1];
  return (data.results || []).some(page => {
    const url = page.properties?.URL?.url;
    return typeof url === 'string' && url.includes(roomId);
  });
}

// --- Create Notion entry ---
async function createNotionEntry({ title, price, location, description, cleanUrl }) {
  const body = {
    parent: { database_id: LISTINGS_DB_ID },
    properties: {
      'Property Title': { title: [{ text: { content: title } }] },
      'URL': { url: cleanUrl },
      'Status': { select: { name: 'To Process' } },
      'Platform Source': { select: { name: 'Airbnb' } },
      'Content Type': { select: { name: 'Property Listing' } },
      'Location': { rich_text: [{ text: { content: location } }] },
      ...(price ? { 'Listing Price': { rich_text: [{ text: { content: price } }] } } : {}),
      ...(description ? { 'Notes': { rich_text: [{ text: { content: description } }] } } : {}),
    },
  };

  const res = await fetch('https://api.notion.com/v1/pages', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${NOTION_TOKEN}`,
      'Content-Type': 'application/json',
      'Notion-Version': '2022-06-28',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Notion API error: ${err}`);
  }
  return res.json();
}

// --- Process a single URL ---
async function processUrl(rawUrl) {
  const cleanUrl = cleanAirbnbUrl(rawUrl);
  console.log(`\n--- ${cleanUrl}`);

  console.log('Fetching page via server...');
  const html = fetchViaServer(rawUrl);

  console.log('Extracting listing data...');
  const listing = extractListing(html);

  console.log(`  Title:    ${listing.title}`);
  console.log(`  Location: ${listing.location}`);
  console.log(`  Price:    ${listing.price || 'not found'}`);
  console.log(`  Notes:    ${listing.description ? listing.description.slice(0, 80) + '...' : 'none'}`);

  console.log('Checking for duplicates...');
  if (await isDuplicate(cleanUrl)) {
    console.log(`⚠ Skipped: "${listing.title}" already exists in Notion.`);
    return;
  }

  console.log('Creating Notion entry...');
  const page = await createNotionEntry({ ...listing, cleanUrl });

  console.log(`✓ Added: "${listing.title}" → ${page.url}`);
}

// --- Main ---
async function main() {
  console.log(`\nProcessing ${rawUrls.length} listing${rawUrls.length > 1 ? 's' : ''}...`);

  const results = { ok: 0, failed: 0 };
  for (const url of rawUrls) {
    try {
      await processUrl(url);
      results.ok++;
    } catch (err) {
      console.error(`✗ Failed (${url}): ${err.message}`);
      results.failed++;
    }
  }

  console.log(`\nDone. ${results.ok} added, ${results.failed} failed.`);
  if (results.ok > 0) console.log('Run research-city.js when ready to build the carousel.');
}

main().catch(err => {
  console.error('\nError:', err.message);
  process.exit(1);
});
