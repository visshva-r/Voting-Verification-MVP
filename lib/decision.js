const OUTCOMES = {
  SUCCESS: 'SUCCESS',
  LOW_CONFIDENCE: 'LOW_CONFIDENCE',
  FAIL: 'FAIL'
};

const REASONS = {
  MISSING_FILE: 'MISSING_FILE',
  INVALID_FILE_TYPE: 'INVALID_FILE_TYPE',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  UNREADABLE_IMAGE: 'UNREADABLE_IMAGE',
  LOW_RESOLUTION: 'LOW_RESOLUTION',
  BLURRY_ID: 'BLURRY_ID',
  BLURRY_SELFIE: 'BLURRY_SELFIE',
  NO_FACE_IN_ID: 'NO_FACE_IN_ID',
  NO_FACE_IN_SELFIE: 'NO_FACE_IN_SELFIE',
  MULTIPLE_FACES_IN_SELFIE: 'MULTIPLE_FACES_IN_SELFIE',
  LOW_DETECTION_CONFIDENCE: 'LOW_DETECTION_CONFIDENCE',
  FACE_MISMATCH: 'FACE_MISMATCH',
  BORDERLINE_MATCH: 'BORDERLINE_MATCH',
  ENGINE_UNAVAILABLE: 'ENGINE_UNAVAILABLE',
  RATE_LIMITED: 'RATE_LIMITED'
};

function humanReason(code) {
  const map = {
    MISSING_FILE: 'Required image file is missing.',
    INVALID_FILE_TYPE: 'Only JPEG and PNG images are accepted.',
    FILE_TOO_LARGE: 'Image exceeds the maximum upload size.',
    UNREADABLE_IMAGE: 'Image could not be decoded.',
    LOW_RESOLUTION: 'Face region is too small for a reliable comparison.',
    BLURRY_ID: 'ID photo appears blurry.',
    BLURRY_SELFIE: 'Selfie appears blurry.',
    NO_FACE_IN_ID: 'No face detected in the ID photo.',
    NO_FACE_IN_SELFIE: 'No face detected in the selfie.',
    MULTIPLE_FACES_IN_SELFIE: 'Multiple faces detected in the selfie.',
    LOW_DETECTION_CONFIDENCE: 'Face detection confidence is too low.',
    FACE_MISMATCH: 'Faces do not appear similar enough.',
    BORDERLINE_MATCH: 'Similarity is borderline and needs manual review.',
    ENGINE_UNAVAILABLE: 'Comparison engine is unavailable.',
    RATE_LIMITED: 'Too many verification attempts. Please try again later.'
  };
  return map[code] || code;
}

/**
 * Pure decision function. Quality warnings may downgrade SUCCESS to LOW_CONFIDENCE only.
 * SUCCESS requires a computed finite distance.
 */
function decide({
  distance,
  matchDistanceMax,
  reviewDistanceMax,
  quality = {},
  detection = {},
  engineAvailable = true
}) {
  const reasons = [];

  if (!engineAvailable) {
    return {
      outcome: OUTCOMES.LOW_CONFIDENCE,
      reasons: [REASONS.ENGINE_UNAVAILABLE],
      distance: null,
      similarity: null
    };
  }

  if (detection.noFaceInId) reasons.push(REASONS.NO_FACE_IN_ID);
  if (detection.noFaceInSelfie) reasons.push(REASONS.NO_FACE_IN_SELFIE);
  if (detection.multipleFacesInSelfie) reasons.push(REASONS.MULTIPLE_FACES_IN_SELFIE);
  if (detection.lowDetectionConfidence) reasons.push(REASONS.LOW_DETECTION_CONFIDENCE);

  if (quality.lowResolutionId) reasons.push(REASONS.LOW_RESOLUTION);
  if (quality.lowResolutionSelfie && !quality.lowResolutionId) reasons.push(REASONS.LOW_RESOLUTION);
  if (quality.blurryId) reasons.push(REASONS.BLURRY_ID);
  if (quality.blurrySelfie) reasons.push(REASONS.BLURRY_SELFIE);

  const hardFailReasons = [
    REASONS.NO_FACE_IN_ID,
    REASONS.NO_FACE_IN_SELFIE,
    REASONS.MULTIPLE_FACES_IN_SELFIE
  ];
  if (reasons.some((r) => hardFailReasons.includes(r))) {
    return {
      outcome: OUTCOMES.FAIL,
      reasons,
      distance: typeof distance === 'number' ? distance : null,
      similarity: typeof distance === 'number' ? Math.max(0, 1 - distance) : null
    };
  }

  if (typeof distance !== 'number' || !Number.isFinite(distance)) {
    return {
      outcome: OUTCOMES.LOW_CONFIDENCE,
      reasons: reasons.length ? reasons : [REASONS.ENGINE_UNAVAILABLE],
      distance: null,
      similarity: null
    };
  }

  const similarity = Math.max(0, 1 - distance);
  let outcome;

  if (distance <= matchDistanceMax) {
    outcome = OUTCOMES.SUCCESS;
  } else if (distance <= reviewDistanceMax) {
    outcome = OUTCOMES.LOW_CONFIDENCE;
    reasons.push(REASONS.BORDERLINE_MATCH);
  } else {
    outcome = OUTCOMES.FAIL;
    reasons.push(REASONS.FACE_MISMATCH);
  }

  const qualityWarnings = reasons.filter((r) =>
    [
      REASONS.LOW_RESOLUTION,
      REASONS.BLURRY_ID,
      REASONS.BLURRY_SELFIE,
      REASONS.LOW_DETECTION_CONFIDENCE,
      REASONS.BORDERLINE_MATCH
    ].includes(r)
  );

  if (outcome === OUTCOMES.SUCCESS && qualityWarnings.length > 0) {
    outcome = OUTCOMES.LOW_CONFIDENCE;
  }

  return {
    outcome,
    reasons: [...new Set(reasons)],
    distance,
    similarity
  };
}

function buildMessage(outcome, reasons) {
  const lines = reasons.map(humanReason);
  if (outcome === OUTCOMES.SUCCESS) {
    return 'The faces appear to match based on biometric similarity. This is not legal identity verification.';
  }
  if (outcome === OUTCOMES.LOW_CONFIDENCE) {
    const extra = lines.filter(
      (l) => l !== 'Similarity is uncertain and should be reviewed manually.'
    );
    return ['Similarity is uncertain and should be reviewed manually.', ...extra].join(' ');
  }
  return lines.length ? lines.join(' ') : 'Comparison failed.';
}

module.exports = {
  OUTCOMES,
  REASONS,
  decide,
  buildMessage,
  humanReason
};
