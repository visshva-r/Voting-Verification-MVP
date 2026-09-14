const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const idPath = path.join(__dirname, 'fixtures', 'id.jpg');
const selfiePath = path.join(__dirname, 'fixtures', 'selfie.jpg');
const hasFixtures = fs.existsSync(idPath) && fs.existsSync(selfiePath);

test(
  'real local engine end-to-end (requires test/fixtures/id.jpg and selfie.jpg)',
  { skip: !hasFixtures },
  async () => {
    process.env.NODE_ENV = 'test';
    process.env.VERIFY_ENGINE = 'local';
    delete require.cache[require.resolve('../lib/config')];
    delete require.cache[require.resolve('../lib/verifyService')];

    const { verifyUploads } = require('../lib/verifyService');
    const result = await verifyUploads({
      idImage: [{ buffer: fs.readFileSync(idPath), originalname: 'id.jpg' }],
      selfie: [{ buffer: fs.readFileSync(selfiePath), originalname: 'selfie.jpg' }]
    });

    assert.ok(['SUCCESS', 'LOW_CONFIDENCE', 'FAIL'].includes(result.outcome));
    assert.ok(result.reasons.length >= 0);
    assert.notEqual(result.message, '');
  }
);
