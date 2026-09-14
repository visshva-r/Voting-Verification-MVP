const sharp = require('sharp');

const JPEG_MAGIC = [0xff, 0xd8, 0xff];
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];

function startsWithMagic(buffer, magic) {
  if (!buffer || buffer.length < magic.length) return false;
  return magic.every((b, i) => buffer[i] === b);
}

function sniffImageType(buffer) {
  if (startsWithMagic(buffer, JPEG_MAGIC)) return 'jpeg';
  if (startsWithMagic(buffer, PNG_MAGIC)) return 'png';
  return null;
}

function laplacianVariance(gray, width, height) {
  if (width < 3 || height < 3) return 0;
  const lap = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const v =
        -gray[idx - width] -
        gray[idx - 1] +
        4 * gray[idx] -
        gray[idx + 1] -
        gray[idx + width];
      lap.push(v);
    }
  }
  if (!lap.length) return 0;
  const mean = lap.reduce((a, b) => a + b, 0) / lap.length;
  const variance = lap.reduce((a, b) => a + (b - mean) ** 2, 0) / lap.length;
  return variance;
}

async function decodeImage(buffer, maxDimension) {
  const type = sniffImageType(buffer);
  if (!type) {
    const err = new Error('Invalid file type');
    err.code = 'INVALID_FILE_TYPE';
    throw err;
  }

  try {
    const pipeline = sharp(buffer, { failOn: 'error' })
      .rotate()
      .resize(maxDimension, maxDimension, { fit: 'inside', withoutEnlargement: true })
      .removeAlpha();

    const { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });
    const channels = info.channels || 3;
    const gray = new Float32Array(info.width * info.height);
    for (let i = 0, p = 0; i < data.length; i += channels, p++) {
      gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }

    return {
      type,
      rgb: Buffer.from(data),
      width: info.width,
      height: info.height,
      channels,
      blurVariance: laplacianVariance(gray, info.width, info.height)
    };
  } catch (e) {
    const err = new Error('Image could not be decoded');
    err.code = 'UNREADABLE_IMAGE';
    throw err;
  }
}

function assessQuality(decoded, blurMinVariance, minFaceDimension) {
  const minDim = Math.min(decoded.width, decoded.height);
  return {
    lowResolution: minDim < minFaceDimension * 2,
    blurry: decoded.blurVariance < blurMinVariance,
    blurVariance: decoded.blurVariance,
    width: decoded.width,
    height: decoded.height
  };
}

module.exports = {
  sniffImageType,
  decodeImage,
  assessQuality
};
