const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const { decodeImage, sniffImageType, assessQuality } = require('./imageio');
const { decide, buildMessage, REASONS, OUTCOMES } = require('./decision');
const localEngine = require('./engines/localFaceApi');
const mockEngine = require('./engines/mock');
const rekognitionEngine = require('./engines/rekognition');

function getEngine() {
  if (config.engine === 'mock') return mockEngine;
  if (config.engine === 'rekognition') return rekognitionEngine;
  return localEngine;
}

function maybePersistUpload(file, sniffedType) {
  if (!config.keepUploads || !file?.buffer) return;
  fs.mkdirSync(config.uploadsDir, { recursive: true });
  const ext = sniffedType === 'png' ? '.png' : '.jpg';
  const name = crypto.randomUUID() + ext;
  fs.writeFileSync(path.join(config.uploadsDir, name), file.buffer);
}

async function verifyUploads(files) {
  const idImage = files.idImage?.[0];
  const selfieImage = files.selfie?.[0];

  if (!idImage && !selfieImage) {
    return resultPayload({
      outcome: OUTCOMES.FAIL,
      reasons: [REASONS.MISSING_FILE],
      message: 'Both ID photo and selfie are required.'
    });
  }
  if (!idImage || !selfieImage) {
    return resultPayload({
      outcome: OUTCOMES.FAIL,
      reasons: [REASONS.MISSING_FILE],
      message: 'Both ID photo and selfie are required.'
    });
  }

  const idType = sniffImageType(idImage.buffer);
  const selfieType = sniffImageType(selfieImage.buffer);
  if (!idType || !selfieType) {
    return resultPayload({
      outcome: OUTCOMES.FAIL,
      reasons: [REASONS.INVALID_FILE_TYPE],
      message: 'Only JPEG and PNG images are accepted.'
    });
  }

  maybePersistUpload(idImage, idType);
  maybePersistUpload(selfieImage, selfieType);

  let idDecoded;
  let selfieDecoded;
  try {
    idDecoded = await decodeImage(idImage.buffer, config.maxImageDimension);
    selfieDecoded = await decodeImage(selfieImage.buffer, config.maxImageDimension);
  } catch (e) {
    return resultPayload({
      outcome: OUTCOMES.FAIL,
      reasons: [REASONS.UNREADABLE_IMAGE],
      message: 'One or both images could not be decoded.'
    });
  }

  const idQuality = assessQuality(idDecoded, config.blurMinVariance, config.minFaceDimension);
  const selfieQuality = assessQuality(
    selfieDecoded,
    config.blurMinVariance,
    config.minFaceDimension
  );

  const engine = getEngine();
  const compareInput =
    config.engine === 'mock'
      ? { idImage, selfieImage, config }
      : { idDecoded, selfieDecoded, idImage, selfieImage, config };

  const started = Date.now();
  let compareResult;
  try {
    compareResult = await engine.comparePair(compareInput);
  } catch (e) {
    compareResult = { unavailable: true, engine: config.engine, error: e.message };
  }
  const elapsedMs = Date.now() - started;

  const engineAvailable = !compareResult.unavailable;
  const quality = {
    lowResolutionId: idQuality.lowResolution,
    lowResolutionSelfie: selfieQuality.lowResolution,
    blurryId: idQuality.blurry,
    blurrySelfie: selfieQuality.blurry
  };

  const decision = decide({
    distance: compareResult.distance,
    matchDistanceMax: config.matchDistanceMax,
    reviewDistanceMax: config.reviewDistanceMax,
    quality,
    detection: compareResult.detection || {},
    engineAvailable
  });

  return resultPayload({
    outcome: decision.outcome,
    reasons: decision.reasons,
    message: buildMessage(decision.outcome, decision.reasons),
    distance: decision.distance,
    similarity: decision.similarity,
    engine: compareResult.engine || config.engine,
    backend: compareResult.backend || null,
    elapsedMs,
    quality: {
      id: idQuality,
      selfie: selfieQuality
    }
  });
}

function resultPayload(data) {
  const outcome = data.outcome || OUTCOMES.FAIL;
  return {
    outcome,
    success: outcome === OUTCOMES.SUCCESS,
    lowConfidence: outcome === OUTCOMES.LOW_CONFIDENCE,
    reasons: data.reasons || [],
    message: data.message || buildMessage(outcome, data.reasons || []),
    distance: data.distance ?? null,
    similarity: data.similarity ?? null,
    engine: data.engine || config.engine,
    backend: data.backend || null,
    elapsedMs: data.elapsedMs ?? null,
    quality: data.quality || null
  };
}

module.exports = { verifyUploads, resultPayload };
