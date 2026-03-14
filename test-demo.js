const http = require('http');
const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost:3000';
let passed = 0;
let failed = 0;

function request(method, url, opts, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url || BASE);
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      path: u.pathname,
      method: method || 'GET',
      headers: opts && opts.headers
    }, (res) => {
      let data = '';
      res.on('data', (ch) => { data += ch; });
      res.on('end', () => resolve({ statusCode: res.statusCode, body: data, headers: res.headers }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function ok(cond, msg) {
  if (cond) { passed++; console.log('  OK:', msg); }
  else { failed++; console.log('  FAIL:', msg); }
}

async function run() {
  console.log('Demo tests for Voting Verification MVP\n');

  // 1. GET / — home page
  try {
    const r = await request('GET', BASE + '/');
    ok(r.statusCode === 200, 'GET / returns 200');
    ok(r.body.includes('Secure Voter Verification') && r.body.includes('verify-form'), 'GET / has title and form');
    ok(r.body.includes('app-client.js'), 'GET / includes client script');
  } catch (e) {
    failed++;
    console.log('  FAIL: GET / -', e.message);
  }

  // 2. GET /styles.css — static file
  try {
    const r = await request('GET', BASE + '/styles.css');
    ok(r.statusCode === 200, 'GET /styles.css returns 200');
    ok(r.body.includes('body') && r.body.includes('result-card'), 'styles.css has expected content');
  } catch (e) {
    failed++;
    console.log('  FAIL: GET /styles.css -', e.message);
  }

  // 3. GET /app-client.js — static file
  try {
    const r = await request('GET', BASE + '/app-client.js');
    ok(r.statusCode === 200, 'GET /app-client.js returns 200');
    ok(r.body.includes('verify-form') && r.body.includes('validateFile'), 'app-client.js has validation logic');
  } catch (e) {
    failed++;
    console.log('  FAIL: GET /app-client.js -', e.message);
  }

  // 4. POST /verify without files — should get result page with error message
  try {
    const boundary = '----TestBoundary' + Date.now();
    const body = [
      '--' + boundary,
      'Content-Disposition: form-data; name="idImage"',
      '',
      '',
      '--' + boundary,
      'Content-Disposition: form-data; name="selfie"',
      '',
      '',
      '--' + boundary + '--'
    ].join('\r\n');
    const r = await request('POST', BASE + '/verify', {
      headers: {
        'Content-Type': 'multipart/form-data; boundary=' + boundary,
        'Content-Length': Buffer.byteLength(body)
      }
    }, body);
    ok(r.statusCode === 200, 'POST /verify (no files) returns 200');
    ok(r.body.includes('Verification Failed') || r.body.includes('required'), 'POST /verify shows failure message');
    ok(r.body.includes('Back to Verification'), 'Result page has back link');
  } catch (e) {
    failed++;
    console.log('  FAIL: POST /verify (no files) -', e.message);
  }

  // 5. POST /verify with two tiny image files — success result page
  try {
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00,
      0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0xff, 0xff, 0x3f,
      0x00, 0x05, 0xfe, 0x02, 0xfe, 0xdc, 0xcc, 0x59, 0xe7, 0x00, 0x00, 0x00,
      0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82
    ]);
    const boundary = '----Boundary' + Date.now();
    const parts = [
      '--' + boundary + '\r\nContent-Disposition: form-data; name="idImage"; filename="id.png"\r\nContent-Type: image/png\r\n\r\n',
      png,
      '\r\n--' + boundary + '\r\nContent-Disposition: form-data; name="selfie"; filename="selfie.png"\r\nContent-Type: image/png\r\n\r\n',
      png,
      '\r\n--' + boundary + '--\r\n'
    ];
    const body = Buffer.concat(parts.map(p => Buffer.isBuffer(p) ? p : Buffer.from(p, 'utf8')));
    const r = await request('POST', BASE + '/verify', {
      headers: {
        'Content-Type': 'multipart/form-data; boundary=' + boundary,
        'Content-Length': body.length
      }
    }, body);
    ok(r.statusCode === 200, 'POST /verify (with images) returns 200');
    ok(r.body.includes('Verification Successful'), 'POST /verify shows success message');
    ok(r.body.includes('result-card--success'), 'Result page has success styling');
  } catch (e) {
    failed++;
    console.log('  FAIL: POST /verify (with images) -', e.message);
  }

  // 6. GET unknown route — 404 result page
  try {
    const r = await request('GET', BASE + '/nonexistent');
    ok(r.statusCode === 404, 'GET /nonexistent returns 404');
    ok(r.body.includes('Page not found') || r.body.includes('Verification Failed'), '404 shows result view');
  } catch (e) {
    failed++;
    console.log('  FAIL: GET 404 -', e.message);
  }

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed > 0 ? 1 : 0);
}

run();
