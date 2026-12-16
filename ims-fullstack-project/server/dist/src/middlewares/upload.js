// server/src/middlewares/upload.js
const multer = require('multer');
const { v2: cloudinary } = require('cloudinary');
const { CloudinaryStorage } = require('multer-storage-cloudinary');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary,
  params: async (_req, _file) => ({
    folder: 'school_management_profiles',
    allowed_formats: ['jpg', 'png', 'jpeg', 'webp'],
    transformation: [{ width: 500, height: 500, crop: 'limit' }],
    public_id: () => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      return `profile-${uniqueSuffix}`;
    },
  }),
});

const multerInstance = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

const wrapSingle = (fieldName) => {
  return (req, res, next) => {
    multerInstance.single(fieldName)(req, res, (err) => {
      if (err) {
        console.error('Upload error:', err);
        const isClientError =
          err.message === 'Only image files are allowed!' ||
          err.code === 'LIMIT_FILE_SIZE' ||
          err.code === 'LIMIT_UNEXPECTED_FILE';

        res.status(isClientError ? 400 : 500).json({
          message: err.message || 'Failed to upload image',
        });
        return;
      }
      next();
    });
  };
};

// Keeps compatibility with `upload.single('profileImage')` and `upload.single('avatar')`
exports.upload = {
  single: (fieldName) => wrapSingle(fieldName),
};