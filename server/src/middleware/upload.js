const multer = require('multer');
const { uploadDir, storeImageFile } = require('../config/cloudinary');

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPG, PNG, WebP, and GIF images are allowed.'));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
    files: 5,
  },
});

async function saveUploadedFiles(files = [], folder = 'auctionhub/products') {
  if (!Array.isArray(files) || files.length === 0) return [];
  const results = await Promise.all(files.map((file) => storeImageFile(file, folder)));
  return results.filter(Boolean);
}

module.exports = { upload, uploadDir, saveUploadedFiles };
