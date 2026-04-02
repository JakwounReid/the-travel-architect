#!/usr/bin/env node
// Usage: node scripts/push-to-postiz.js <slug> [--reel]
// Example: node scripts/push-to-postiz.js chicago-25
//          node scripts/push-to-postiz.js chicago-25 --reel
//
// Carousel (default): reads slide-*.png files, creates a draft carousel post.
// Reel (--reel flag):  reads reel.mp4, creates a draft reel post (silent).
//                      Add music in the Instagram app before publishing.

import { readFileSync, readdirSync } from 'fs';
import { resolve, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(__dirname, '..');

// --- Config from .env ---
function loadEnv() {
  const envPath = join(ROOT, '.env');
  const lines = readFileSync(envPath, 'utf8').split('\n');
  const env = {};
  for (const line of lines) {
    const [key, ...rest] = line.split('=');
    if (key && rest.length) env[key.trim()] = rest.join('=').trim();
  }
  return env;
}

const env = loadEnv();
const API_KEY = env.POSTIZ_API_KEY;
const BASE_URL = env.POSTIZ_BASE_URL;

if (!API_KEY || !BASE_URL) {
  console.error('Missing POSTIZ_API_KEY or POSTIZ_BASE_URL in .env');
  process.exit(1);
}

const slug = process.argv[2];
const isReel = process.argv.includes('--reel');
if (!slug) {
  console.error('Usage: node scripts/push-to-postiz.js <slug> [--reel]');
  console.error('Example: node scripts/push-to-postiz.js chicago-25');
  console.error('         node scripts/push-to-postiz.js chicago-25 --reel');
  process.exit(1);
}

const draftsDir = join(ROOT, 'drafts', slug);

// --- Helpers ---
async function apiGet(path) {
  const res = await fetch(`${BASE_URL}/api/public/v1${path}`, {
    headers: { Authorization: API_KEY },
  });
  return res.json();
}

async function uploadFile(filePath, mimeType = 'image/png') {
  const fileBytes = readFileSync(filePath);
  const filename = filePath.split('/').pop();
  const formData = new FormData();
  formData.append('file', new Blob([fileBytes], { type: mimeType }), filename);

  const res = await fetch(`${BASE_URL}/api/public/v1/upload`, {
    method: 'POST',
    headers: { Authorization: API_KEY },
    body: formData,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Upload failed for ${filename}: ${text}`);
  }
  return res.json();
}

async function createPost(integrationId, caption, mediaIds, reel = false) {
  const body = {
    type: 'draft',
    shortLink: false,
    tags: [],
    date: new Date(Date.now() + 60 * 60 * 1000).toISOString(), // 1hr from now as placeholder
    posts: [
      {
        integration: { id: integrationId },
        value: [
          {
            content: caption,
            image: mediaIds.map((m) => ({ id: m.id, path: m.path })),
          },
        ],
        settings: {
          post_type: 'post',
        },
      },
    ],
  };

  const res = await fetch(`${BASE_URL}/api/public/v1/posts`, {
    method: 'POST',
    headers: {
      Authorization: API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Post creation failed: ${text}`);
  }
  return res.json();
}

// --- Main ---
async function main() {
  console.log(`\nPushing draft: ${slug}${isReel ? ' (reel)' : ' (carousel)'}`);

  // 1. Read caption
  const captionPath = join(draftsDir, 'ig_caption.txt');
  let caption;
  try {
    const raw = readFileSync(captionPath, 'utf8');
    caption = raw.replace(/^#.*\n\n?/, '').trim();
  } catch {
    console.error(`Could not read caption at ${captionPath}`);
    process.exit(1);
  }
  console.log('Caption loaded.');

  // 2. Find media files
  let mediaFiles;
  if (isReel) {
    const reelPath = join(draftsDir, 'reel.mp4');
    try {
      readFileSync(reelPath); // existence check
    } catch {
      console.error(`reel.mp4 not found at ${reelPath}`);
      console.error('Run: python3 scripts/make_reel.py ' + slug);
      process.exit(1);
    }
    mediaFiles = [reelPath];
    console.log('Found reel.mp4');
  } else {
    try {
      mediaFiles = readdirSync(draftsDir)
        .filter((f) => f.match(/^slide-\d+\.png$/i))
        .sort()
        .map((f) => join(draftsDir, f));
    } catch {
      console.error(`Could not read drafts directory: ${draftsDir}`);
      process.exit(1);
    }
    if (mediaFiles.length === 0) {
      console.error(`No slide-*.png files found in ${draftsDir}`);
      console.error('Run: python3 scripts/make_carousel.py ' + slug);
      process.exit(1);
    }
    console.log(`Found ${mediaFiles.length} slides: ${mediaFiles.map(s => s.split('/').pop()).join(', ')}`);
  }

  // 3. Get Instagram integration ID
  console.log('Fetching integrations...');
  const integrations = await apiGet('/integrations');
  const instagram = integrations.find((i) => i.identifier === 'instagram');
  if (!instagram) {
    console.error('No Instagram integration found in Postiz.');
    process.exit(1);
  }
  console.log(`Instagram integration: ${instagram.name} (${instagram.profile})`);

  // 4. Upload media
  console.log(`Uploading ${isReel ? 'reel' : 'slides'}...`);
  const mediaIds = [];
  for (const filePath of mediaFiles) {
    process.stdout.write(`  Uploading ${filePath.split('/').pop()}...`);
    const mimeType = filePath.endsWith('.mp4') ? 'video/mp4' : 'image/png';
    const result = await uploadFile(filePath, mimeType);
    if (!result.id) {
      console.error('\nUnexpected upload response:', result);
      process.exit(1);
    }
    mediaIds.push(result);
    console.log(` done (id: ${result.id})`);
  }

  // 5. Create draft post
  console.log('Creating draft post...');
  const post = await createPost(instagram.id, caption, mediaIds, isReel);
  console.log('\nDraft created successfully.');
  if (isReel) {
    console.log('Open Instagram app → find the scheduled post → tap "Add music" before publishing.');
  }
  console.log(`Open Postiz to set your schedule time: ${BASE_URL}`);
  if (post?.id || post?.[0]?.id) {
    console.log(`Post ID: ${post?.id || post?.[0]?.id}`);
  }
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
