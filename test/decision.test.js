const { test } = require('node:test');
const assert = require('node:assert/strict');
const { decide, OUTCOMES, REASONS } = require('../lib/decision');

const thresholds = { matchDistanceMax: 0.45, reviewDistanceMax: 0.58 };

test('SUCCESS when distance is below match threshold', () => {
  const r = decide({ distance: 0.3, ...thresholds, engineAvailable: true });
  assert.equal(r.outcome, OUTCOMES.SUCCESS);
});

test('LOW_CONFIDENCE for borderline distance', () => {
  const r = decide({ distance: 0.52, ...thresholds, engineAvailable: true });
  assert.equal(r.outcome, OUTCOMES.LOW_CONFIDENCE);
  assert.ok(r.reasons.includes(REASONS.BORDERLINE_MATCH));
});

test('FAIL for high distance', () => {
  const r = decide({ distance: 0.8, ...thresholds, engineAvailable: true });
  assert.equal(r.outcome, OUTCOMES.FAIL);
  assert.ok(r.reasons.includes(REASONS.FACE_MISMATCH));
});

test('quality warnings downgrade SUCCESS to LOW_CONFIDENCE', () => {
  const r = decide({
    distance: 0.3,
    ...thresholds,
    engineAvailable: true,
    quality: { blurrySelfie: true }
  });
  assert.equal(r.outcome, OUTCOMES.LOW_CONFIDENCE);
  assert.ok(r.reasons.includes(REASONS.BLURRY_SELFIE));
});

test('missing face hard fails regardless of distance', () => {
  const r = decide({
    distance: 0.2,
    ...thresholds,
    engineAvailable: true,
    detection: { noFaceInSelfie: true }
  });
  assert.equal(r.outcome, OUTCOMES.FAIL);
  assert.ok(r.reasons.includes(REASONS.NO_FACE_IN_SELFIE));
});

test('engine unavailable never returns SUCCESS', () => {
  const r = decide({ distance: 0.1, ...thresholds, engineAvailable: false });
  assert.equal(r.outcome, OUTCOMES.LOW_CONFIDENCE);
  assert.ok(r.reasons.includes(REASONS.ENGINE_UNAVAILABLE));
  assert.equal(r.distance, null);
});

test('SUCCESS requires finite distance', () => {
  const r = decide({ distance: null, ...thresholds, engineAvailable: true });
  assert.notEqual(r.outcome, OUTCOMES.SUCCESS);
});
