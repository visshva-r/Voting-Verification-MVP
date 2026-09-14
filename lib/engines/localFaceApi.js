const path = require('path');
const fs = require('fs');

let initialized = false;
let initPromise = null;
let faceapi = null;
let tf = null;
let backendName = 'unknown';

async function initBackend() {
  tf = require('@tensorflow/tfjs');
  const wasm = require('@tensorflow/tfjs-backend-wasm');
  faceapi = require('@vladmandic/face-api/dist/face-api.node-wasm.js');

  const localWasmDir = path.join(
    __dirname,
    '..',
    '..',
    'node_modules',
    '@tensorflow',
    'tfjs-backend-wasm',
    'dist'
  );

  const attempts = [
    async () => {
      if (fs.existsSync(localWasmDir)) {
        wasm.setWasmPaths(`file://${localWasmDir.replace(/\\/g, '/')}/`, true);
        await tf.setBackend('wasm');
      } else {
        throw new Error('local wasm dir missing');
      }
    },
    async () => {
      wasm.setWasmPaths(
        'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-backend-wasm/dist/',
        true
      );
      await tf.setBackend('wasm');
    },
    async () => {
      await tf.setBackend('cpu');
    }
  ];

  for (const attempt of attempts) {
    try {
      await attempt();
      await tf.ready();
      backendName = tf.getBackend();
      return;
    } catch (e) {
      // try next backend
    }
  }
  throw new Error('No TensorFlow backend available');
}

async function ensureModels(modelsDir) {
  if (initialized) return;
  if (!initPromise) {
    initPromise = (async () => {
      await initBackend();
      if (!fs.existsSync(modelsDir)) {
        throw new Error(`Models directory not found: ${modelsDir}`);
      }
      await faceapi.nets.tinyFaceDetector.loadFromDisk(modelsDir);
      await faceapi.nets.ssdMobilenetv1.loadFromDisk(modelsDir);
      await faceapi.nets.faceLandmark68Net.loadFromDisk(modelsDir);
      await faceapi.nets.faceRecognitionNet.loadFromDisk(modelsDir);
      initialized = true;
    })();
  }
  await initPromise;
}

function bufferToTensor(decoded) {
  const { rgb, width, height, channels } = decoded;
  const data = new Int32Array(width * height * channels);
  for (let i = 0; i < rgb.length; i++) data[i] = rgb[i];
  return tf.tensor3d(data, [height, width, channels], 'int32');
}

async function detectBestFace(tensor, minScore) {
  const tinyOpts = new faceapi.TinyFaceDetectorOptions({
    inputSize: 416,
    scoreThreshold: minScore
  });
  let results = await faceapi
    .detectAllFaces(tensor, tinyOpts)
    .withFaceLandmarks()
    .withFaceDescriptors();

  if (!results.length) {
    const ssdOpts = new faceapi.SsdMobilenetv1Options({
      minConfidence: Math.max(0.1, minScore - 0.2),
      maxResults: 3
    });
    results = await faceapi
      .detectAllFaces(tensor, ssdOpts)
      .withFaceLandmarks()
      .withFaceDescriptors();
  }

  if (!results.length) return null;
  return results.sort((a, b) => b.detection.score - a.detection.score)[0];
}

async function comparePair({ idDecoded, selfieDecoded, config }) {
  try {
    await ensureModels(config.modelsDir);
  } catch (e) {
    return { engine: 'local-face-api', unavailable: true, error: e.message, backend: backendName };
  }

  const idTensor = bufferToTensor(idDecoded);
  const selfieTensor = bufferToTensor(selfieDecoded);

  try {
    const idFace = await detectBestFace(idTensor, config.minDetectionScore);
    const selfieFaces = await faceapi
      .detectAllFaces(
        selfieTensor,
        new faceapi.TinyFaceDetectorOptions({
          inputSize: 416,
          scoreThreshold: config.minDetectionScore
        })
      )
      .withFaceLandmarks()
      .withFaceDescriptors();

    let selfieFaceList = selfieFaces;
    if (!selfieFaceList.length) {
      selfieFaceList = await faceapi
        .detectAllFaces(
          selfieTensor,
          new faceapi.SsdMobilenetv1Options({
            minConfidence: Math.max(0.1, config.minDetectionScore - 0.2),
            maxResults: 3
          })
        )
        .withFaceLandmarks()
        .withFaceDescriptors();
    }

    const selfieFace = selfieFaceList.sort(
      (a, b) => b.detection.score - a.detection.score
    )[0];

    const detection = {
      noFaceInId: !idFace,
      noFaceInSelfie: !selfieFace,
      multipleFacesInSelfie: selfieFaceList.length > 1,
      lowDetectionConfidence:
        (idFace && idFace.detection.score < config.minDetectionScore) ||
        (selfieFace && selfieFace.detection.score < config.minDetectionScore),
      idFaceBox: idFace
        ? {
            width: idFace.detection.box.width,
            height: idFace.detection.box.height
          }
        : null,
      selfieFaceBox: selfieFace
        ? {
            width: selfieFace.detection.box.width,
            height: selfieFace.detection.box.height
          }
        : null
    };

    if (!idFace || !selfieFace) {
      return { engine: 'local-face-api', backend: backendName, detection, distance: null };
    }

    const distance = faceapi.euclideanDistance(idFace.descriptor, selfieFace.descriptor);
    return { engine: 'local-face-api', backend: backendName, detection, distance };
  } finally {
    idTensor.dispose();
    selfieTensor.dispose();
  }
}

module.exports = { comparePair, ensureModels };
