/**
 * Optional cloud path. Requires @aws-sdk/client-rekognition at runtime when enabled.
 * Falls back gracefully if the SDK is not installed.
 */
async function comparePair({ idImage, selfieImage, config }) {
  let RekognitionClient;
  let CompareFacesCommand;
  try {
    ({ RekognitionClient, CompareFacesCommand } = require('@aws-sdk/client-rekognition'));
  } catch {
    return { engine: 'rekognition', unavailable: true };
  }

  const client = new RekognitionClient({ region: config.aws.region });
  const command = new CompareFacesCommand({
    SourceImage: { Bytes: idImage.buffer },
    TargetImage: { Bytes: selfieImage.buffer },
    SimilarityThreshold: 0
  });

  const response = await client.send(command);
  const matches = response.FaceMatches || [];
  const best = matches.sort((a, b) => b.Similarity - a.Similarity)[0];
  const similarity = best ? best.Similarity / 100 : 0;
  const distance = 1 - similarity;

  const sourceFaces = response.SourceImageFace ? 1 : 0;
  const targetFaces = matches.length > 0 ? matches.length : (response.UnmatchedFaces || []).length;

  return {
    engine: 'rekognition',
    distance,
    detection: {
      noFaceInId: !response.SourceImageFace,
      noFaceInSelfie: targetFaces === 0 && !best,
      multipleFacesInSelfie: (response.UnmatchedFaces || []).length > 1,
      lowDetectionConfidence: false,
      idFaceBox: response.SourceImageFace?.BoundingBox || null,
      selfieFaceBox: best?.Face?.BoundingBox || null
    }
  };
}

module.exports = { comparePair };
