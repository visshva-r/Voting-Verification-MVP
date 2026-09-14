const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');

process.env.NODE_ENV = 'test';
process.env.VERIFY_ENGINE = 'mock';
process.env.RATE_LIMIT_MAX = '100';
process.env.BLUR_MIN_VARIANCE = '0';
process.env.MIN_FACE_DIMENSION = '0';

const app = require('../app');

let server;
let baseUrl;

function request(method, pathname, body, headers) {
  return new Promise((resolve, reject) => {
    const url = new URL(pathname, baseUrl);
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        method,
        headers
      },
      (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => resolve({ statusCode: res.statusCode, body: data }));
      }
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function pngBuffer() {
  return Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00,
    0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0xff, 0xff, 0x3f,
    0x00, 0x05, 0xfe, 0x02, 0xfe, 0xdc, 0xcc, 0x59, 0xe7, 0x00, 0x00, 0x00,
    0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82
  ]);
}

function multipart(fields, boundary) {
  const parts = [];
  for (const field of fields) {
    if (field.file) {
      parts.push(
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="${field.name}"; filename="${field.filename}"\r\nContent-Type: image/png\r\n\r\n`
        ),
        field.file,
        Buffer.from('\r\n')
      );
    } else {
      parts.push(
        Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${field.name}"\r\n\r\n\r\n`)
      );
    }
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`));
  return Buffer.concat(parts);
}

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('GET / renders similarity check form', async () => {
  const r = await request('GET', '/');
  assert.equal(r.statusCode, 200);
  assert.match(r.body, /Biometric Similarity Check/);
  assert.match(r.body, /Compare faces/);
});

test('POST /verify missing both files fails honestly', async () => {
  const boundary = 'TestBoundary1';
  const body = multipart([], boundary);
  const r = await request('POST', '/verify', body, {
    'Content-Type': `multipart/form-data; boundary=${boundary}`,
    'Content-Length': body.length
  });
  assert.equal(r.statusCode, 200);
  assert.match(r.body, /FAIL/);
  assert.match(r.body, /Required image file is missing/);
});

test('POST /verify wrong type rejected', async () => {
  const boundary = 'TestBoundary2';
  const bad = Buffer.from('not-an-image');
  const body = multipart(
    [
      { name: 'idImage', filename: 'mock-success-id.png', file: bad },
      { name: 'selfie', filename: 'mock-success-selfie.png', file: bad }
    ],
    boundary
  );
  const r = await request('POST', '/verify', body, {
    'Content-Type': `multipart/form-data; boundary=${boundary}`,
    'Content-Length': body.length
  });
  assert.match(r.body, /Only JPEG and PNG images are accepted/);
});

test('POST /verify mock success path', async () => {
  const png = pngBuffer();
  const boundary = 'TestBoundary3';
  const body = multipart(
    [
      { name: 'idImage', filename: 'mock-success-id.png', file: png },
      { name: 'selfie', filename: 'mock-success-selfie.png', file: png }
    ],
    boundary
  );
  const r = await request('POST', '/verify', body, {
    'Content-Type': `multipart/form-data; boundary=${boundary}`,
    'Content-Length': body.length
  });
  assert.match(r.body, /SUCCESS/);
  assert.match(r.body, /Similarity score/);
});

test('POST /verify mock mismatch path', async () => {
  const png = pngBuffer();
  const boundary = 'TestBoundary4';
  const body = multipart(
    [
      { name: 'idImage', filename: 'mock-fail-id.png', file: png },
      { name: 'selfie', filename: 'mock-fail-selfie.png', file: png }
    ],
    boundary
  );
  const r = await request('POST', '/verify', body, {
    'Content-Type': `multipart/form-data; boundary=${boundary}`,
    'Content-Length': body.length
  });
  assert.match(r.body, /FAIL/);
  assert.match(r.body, /Faces do not appear similar enough/);
});

test('POST /verify mock low confidence path', async () => {
  const png = pngBuffer();
  const boundary = 'TestBoundary5';
  const body = multipart(
    [
      { name: 'idImage', filename: 'mock-low-id.png', file: png },
      { name: 'selfie', filename: 'mock-low-selfie.png', file: png }
    ],
    boundary
  );
  const r = await request('POST', '/verify', body, {
    'Content-Type': `multipart/form-data; boundary=${boundary}`,
    'Content-Length': body.length
  });
  assert.match(r.body, /LOW_CONFIDENCE/);
  assert.match(r.body, /borderline and needs manual review/i);
});

test('GET unknown route returns 404 result page', async () => {
  const r = await request('GET', '/does-not-exist');
  assert.equal(r.statusCode, 404);
  assert.match(r.body, /Page not found/);
});
