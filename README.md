# Biometric Similarity Check (MVP)

A demo web app that compares face similarity between an **ID photo** and a **selfie** using server-side face detection and descriptor matching. It returns honest outcomes: **SUCCESS**, **LOW_CONFIDENCE**, or **FAIL** with reason codes.

**This is not legal identity verification, voter verification, or government ID authentication.**

## What this is NOT

- No liveness or anti-spoofing (a printed photo can fool the demo)
- No document authenticity or tamper detection
- No legal or electoral standing
- Face recognition models can have demographic accuracy bias

## Architecture

```mermaid
flowchart TD
  browser[Browser form] -->|POST /verify| express[Express + Multer memoryStorage]
  express --> sniff[Magic-byte JPEG/PNG sniff]
  sniff --> sharp[sharp decode + blur/resolution checks]
  sharp --> engine[Comparison engine]
  engine -->|default| localFaceApi[face-api.js + TensorFlow.js WASM/CPU]
  engine -->|optional| rekognition[AWS Rekognition CompareFaces]
  engine --> decide[decide: SUCCESS / LOW_CONFIDENCE / FAIL]
  decide --> result[EJS result page]
```

## How verification works

1. User uploads an ID photo and selfie (JPEG/PNG, max 8MB each).
2. Server validates file type by magic bytes (not client MIME).
3. Images are decoded with `sharp` (auto-orient, EXIF stripped, downscaled).
4. Quality checks flag blur and low resolution (warnings only downgrade outcomes).
5. **local engine (default):** `@vladmandic/face-api` detects faces, extracts 128-d descriptors, compares with Euclidean distance.
6. **Decision bands** (env-overridable):
   - distance ≤ `MATCH_DISTANCE_MAX` (default **0.45**) → **SUCCESS**
   - distance ≤ `REVIEW_DISTANCE_MAX` (default **0.58**) → **LOW_CONFIDENCE**
   - otherwise → **FAIL**
7. Quality warnings can downgrade **SUCCESS** to **LOW_CONFIDENCE** but never upgrade a failure.

There is **no hardcoded success**. If the engine is unavailable, the result is **LOW_CONFIDENCE** with `ENGINE_UNAVAILABLE`.

## Prerequisites

- Node.js 14–22 (face-api TensorFlow.js compatibility)
- ~200MB disk for dependencies + model weights

## Setup

```bash
npm install
```

`postinstall` copies/downloads face-api model weights into `models/`.

## Run

```bash
npm start
```

Open **http://localhost:3000**

## Tests

```bash
npm test
```

Uses `VERIFY_ENGINE=mock` for HTTP tests (no model weights required). Integration test auto-skips unless you add:

- `test/fixtures/id.jpg`
- `test/fixtures/selfie.jpg`

## Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP port (Render sets this) |
| `VERIFY_ENGINE` | `local` | `local`, `mock` (test only), or `rekognition` |
| `MATCH_DISTANCE_MAX` | `0.45` | Max distance for SUCCESS |
| `REVIEW_DISTANCE_MAX` | `0.58` | Max distance for LOW_CONFIDENCE |
| `BLUR_MIN_VARIANCE` | `60` | Laplacian variance threshold |
| `MIN_FACE_DIMENSION` | `80` | Minimum useful face region hint |
| `MAX_UPLOAD_BYTES` | `8388608` | 8MB per file |
| `RATE_LIMIT_MAX` | `10` | POST /verify requests per window per IP |
| `RATE_LIMIT_WINDOW_MS` | `600000` | Rate limit window (10 min) |
| `KEEP_UPLOADS` | `false` | If `1`, save uploads to `var/uploads/` |
| `MODELS_DIR` | `./models` | face-api weight directory |
| `AWS_REGION` | — | Required for Rekognition path |
| `AWS_ACCESS_KEY_ID` | — | Required for Rekognition path |
| `AWS_SECRET_ACCESS_KEY` | — | Required for Rekognition path |

Optional Rekognition also requires `@aws-sdk/client-rekognition` installed separately.

## Project structure

```
├── app.js
├── lib/
│   ├── config.js
│   ├── decision.js
│   ├── imageio.js
│   ├── verifyService.js
│   └── engines/
│       ├── localFaceApi.js
│       ├── mock.js
│       └── rekognition.js
├── scripts/fetch-models.js
├── test/
├── views/
└── public/
```

## Deploy on Render

1. Create a **Web Service** from this repo.
2. **Build command:** `npm install` (runs `postinstall` → fetches models).
3. **Start command:** `npm start`
4. Render sets `PORT` automatically.
5. Free tier notes: TensorFlow.js + face-api uses significant memory; cold starts may be slow. Ephemeral disk means models must be fetched during each build, not at runtime only.

## License

ISC
