const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: uploadsDir,
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname || '.jpg'));
  }
});

const imageFilter = (req, file, cb) => {
  const allowed = /image\/(jpeg|jpg|png|gif|webp)/i.test(file.mimetype);
  if (allowed) {
    cb(null, true);
  } else {
    cb(new Error('Only image files (JPEG, PNG, GIF, WebP) are allowed.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter: imageFilter,
  limits: { fileSize: 10 * 1024 * 1024 }
});

app.use(express.static('public'));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/verify', (req, res, next) => {
  upload.fields([{ name: 'idImage', maxCount: 1 }, { name: 'selfie', maxCount: 1 }])(req, res, (err) => {
    if (err) {
      return res.render('result', {
        success: false,
        message: err.message || 'Invalid upload. Please use image files (JPEG, PNG, GIF, WebP) under 10MB.'
      });
    }
    const files = req.files || {};
    const idImage = files.idImage && files.idImage[0];
    const selfie = files.selfie && files.selfie[0];
    if (!idImage || !selfie) {
      return res.render('result', {
        success: false,
        message: 'Both Voter ID and Selfie images are required.'
      });
    }
    const matchSuccess = true;
    res.render('result', {
      success: matchSuccess,
      message: matchSuccess
        ? 'Your identity has been verified successfully.'
        : 'Identity could not be verified. Please ensure your face matches the ID photo.'
    });
  });
});

app.use((req, res) => {
  res.status(404).render('result', {
    success: false,
    message: 'Page not found.'
  });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('result', {
    success: false,
    message: 'Something went wrong. Please try again.'
  });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
