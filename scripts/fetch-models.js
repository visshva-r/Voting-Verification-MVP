const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT = path.join(__dirname, '..');
const TARGET = process.env.MODELS_DIR || path.join(ROOT, 'models');
const SOURCE = path.join(ROOT, 'node_modules', '@vladmandic', 'face-api', 'model');

const REQUIRED = [
  'tiny_face_detector_model-weights_manifest.json',
  'tiny_face_detector_model.bin',
  'ssd_mobilenetv1_model-weights_manifest.json',
  'ssd_mobilenetv1_model.bin',
  'face_landmark_68_model-weights_manifest.json',
  'face_landmark_68_model.bin',
  'face_recognition_model-weights_manifest.json',
  'face_recognition_model.bin'
];

const BASE_URL =
  'https://raw.githubusercontent.com/vladmandic/face-api/master/model/';

function download(url, dest) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        if (res.statusCode === 301 || res.statusCode === 302) {
          return download(res.headers.location, dest).then(resolve).catch(reject);
        }
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode} for ${url}`));
          res.resume();
          return;
        }
        const file = fs.createWriteStream(dest);
        res.pipe(file);
        file.on('finish', () => file.close(resolve));
        file.on('error', reject);
      })
      .on('error', reject);
  });
}

async function main() {
  fs.mkdirSync(TARGET, { recursive: true });

  if (fs.existsSync(SOURCE)) {
    console.log('Copying models from @vladmandic/face-api package...');
    for (const name of REQUIRED) {
      const from = path.join(SOURCE, name);
      const to = path.join(TARGET, name);
      if (fs.existsSync(from)) fs.copyFileSync(from, to);
    }
  }

  const missing = REQUIRED.filter((name) => !fs.existsSync(path.join(TARGET, name)));
  if (!missing.length) {
    console.log(`Models ready in ${TARGET}`);
    return;
  }

  console.log(`Downloading ${missing.length} model file(s)...`);
  for (const name of missing) {
    const url = BASE_URL + name;
    const dest = path.join(TARGET, name);
    console.log('  ', name);
    await download(url, dest);
  }
  console.log(`Models ready in ${TARGET}`);
}

main().catch((err) => {
  console.error('fetch-models failed:', err.message);
  process.exit(1);
});
