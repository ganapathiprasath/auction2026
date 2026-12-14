const fs = require('fs');
const path = require('path');
const { v2: cloudinary } = require('cloudinary');

const uploadDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

function saveBufferLocally(file) {
  const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
  const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
  const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`;
  const targetPath = path.join(uploadDir, unique);
  fs.writeFileSync(targetPath, file.buffer);
  return `/uploads/${unique}`;
}

function uploadBufferToCloudinary(buffer, folder = 'auctionhub/products') {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ width: 1200, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
}

async function storeImageFile(file, folder = 'auctionhub/products') {
  if (!file || !file.buffer) return '';
  if (isCloudinaryConfigured()) {
    try {
      return await uploadBufferToCloudinary(file.buffer, folder);
    } catch (err) {
      console.error('[Cloudinary] Upload failed, falling back to local storage:', err.message);
    }
  }
  return saveBufferLocally(file);
}

module.exports = {
  uploadDir,
  isCloudinaryConfigured,
  storeImageFile,
};
