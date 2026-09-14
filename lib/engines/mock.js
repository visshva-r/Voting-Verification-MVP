function distanceFromName(originalname) {
  const name = (originalname || '').toLowerCase();
  if (name.includes('mock-success')) return 0.3;
  if (name.includes('mock-low')) return 0.52;
  if (name.includes('mock-fail')) return 0.75;
  if (process.env.MOCK_DISTANCE) return Number(process.env.MOCK_DISTANCE);
  return 0.75;
}

async function comparePair({ idImage, selfieImage }) {
  const idDist = distanceFromName(idImage.originalname);
  const selfieDist = distanceFromName(selfieImage.originalname);
  const distance = Math.max(idDist, selfieDist);

  return {
    engine: 'mock',
    distance,
    detection: {
      noFaceInId: nameHas(idImage.originalname, 'mock-noface-id'),
      noFaceInSelfie: nameHas(selfieImage.originalname, 'mock-noface-selfie'),
      multipleFacesInSelfie: nameHas(selfieImage.originalname, 'mock-multiface'),
      lowDetectionConfidence: nameHas(selfieImage.originalname, 'mock-lowconf'),
      idFaceBox: { width: 120, height: 120 },
      selfieFaceBox: { width: 120, height: 120 }
    }
  };
}

function nameHas(name, token) {
  return (name || '').toLowerCase().includes(token);
}

module.exports = { comparePair };
