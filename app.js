const express = require('express');
const multer = require('multer');
const path = require('path');
const rateLimit = require('express-rate-limit');
const config = require('./lib/config');
const { verifyUploads } = require('./lib/verifyService');
const { REASONS, OUTCOMES, buildMessage, humanReason } = require('./lib/decision');

const app = express();
app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.use(express.static('public'));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 2 }
});

const verifyLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).render('result', {
      outcome: OUTCOMES.FAIL,
      success: false,
      lowConfidence: false,
      message: buildMessage(OUTCOMES.FAIL, [REASONS.RATE_LIMITED]),
      reasons: [REASONS.RATE_LIMITED],
      distance: null,
      similarity: null,
      engine: config.engine,
      backend: null,
      elapsedMs: null
    });
  }
});

function renderResult(res, status, payload) {
  res.status(status).render('result', { ...payload, humanReason });
}

app.get('/', (_req, res) => {
  res.render('index');
});

app.post('/verify', verifyLimiter, (req, res, next) => {
  upload.fields([
    { name: 'idImage', maxCount: 1 },
    { name: 'selfie', maxCount: 1 }
  ])(req, res, async (err) => {
    if (err) {
      const code =
        err.code === 'LIMIT_FILE_SIZE'
          ? REASONS.FILE_TOO_LARGE
          : REASONS.INVALID_FILE_TYPE;
      return renderResult(res, 200, {
        outcome: OUTCOMES.FAIL,
        success: false,
        lowConfidence: false,
        message: buildMessage(OUTCOMES.FAIL, [code]),
        reasons: [code],
        distance: null,
        similarity: null,
        engine: config.engine,
        backend: null,
        elapsedMs: null
      });
    }

    try {
      const result = await verifyUploads(req.files || {});
      renderResult(res, 200, result);
    } catch (e) {
      next(e);
    }
  });
});

app.use((_req, res) => {
  renderResult(res, 404, {
    outcome: OUTCOMES.FAIL,
    success: false,
    lowConfidence: false,
    message: 'Page not found.',
    reasons: [],
    distance: null,
    similarity: null,
    engine: config.engine,
    backend: null,
    elapsedMs: null
  });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  renderResult(res, 500, {
    outcome: OUTCOMES.FAIL,
    success: false,
    lowConfidence: false,
    message: 'Something went wrong. Please try again.',
    reasons: [],
    distance: null,
    similarity: null,
    engine: config.engine,
    backend: null,
    elapsedMs: null
  });
});

if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`Biometric Similarity Check MVP running at http://localhost:${config.port}`);
    console.log(`Engine: ${config.engine}`);
  });
}

module.exports = app;
