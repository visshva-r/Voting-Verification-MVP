const path = require('path');

function num(name, fallback) {
  const v = process.env[name];
  if (v === undefined || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function bool(name, fallback) {
  const v = process.env[name];
  if (v === undefined || v === '') return fallback;
  return v === '1' || v.toLowerCase() === 'true';
}

const awsConfigured =
  Boolean(process.env.AWS_ACCESS_KEY_ID) &&
  Boolean(process.env.AWS_SECRET_ACCESS_KEY) &&
  Boolean(process.env.AWS_REGION);

function resolveEngine() {
  const requested = (process.env.VERIFY_ENGINE || 'local').toLowerCase();
  if (requested === 'mock') {
    if (process.env.NODE_ENV === 'test') return 'mock';
    throw new Error('VERIFY_ENGINE=mock is allowed only when NODE_ENV=test');
  }
  if (requested === 'rekognition' || (requested === 'auto' && awsConfigured)) {
    if (awsConfigured) return 'rekognition';
  }
  return 'local';
}

const config = {
  port: num('PORT', 3000),
  matchDistanceMax: num('MATCH_DISTANCE_MAX', 0.45),
  reviewDistanceMax: num('REVIEW_DISTANCE_MAX', 0.58),
  blurMinVariance: num('BLUR_MIN_VARIANCE', 60),
  minFaceDimension: num('MIN_FACE_DIMENSION', 80),
  minDetectionScore: num('MIN_DETECTION_SCORE', 0.5),
  maxImageDimension: num('MAX_IMAGE_DIMENSION', 1024),
  maxUploadBytes: num('MAX_UPLOAD_BYTES', 8 * 1024 * 1024),
  rateLimitWindowMs: num('RATE_LIMIT_WINDOW_MS', 10 * 60 * 1000),
  rateLimitMax: num('RATE_LIMIT_MAX', 10),
  keepUploads: bool('KEEP_UPLOADS', false),
  modelsDir: process.env.MODELS_DIR || path.join(__dirname, '..', 'models'),
  uploadsDir: process.env.UPLOADS_DIR || path.join(__dirname, '..', 'var', 'uploads'),
  engine: resolveEngine(),
  aws: {
    region: process.env.AWS_REGION || '',
    configured: awsConfigured
  }
};

module.exports = config;
