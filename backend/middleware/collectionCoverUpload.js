import path from 'node:path';
import multer from 'multer';
import { MAX_COLLECTION_COVER_SIZE } from '../utils/collectionCovers.js';

const allowedTypes = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_COLLECTION_COVER_SIZE, files: 1 },
  fileFilter(req, file, callback) {
    const expectedType = allowedTypes.get(path.extname(file.originalname || '').toLowerCase());
    if (!expectedType || file.mimetype !== expectedType) {
      const error = new Error('Cover image must be a matching JPG, PNG, or WebP file.');
      error.statusCode = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

export function collectionCoverUpload(req, res, next) {
  upload.single('coverImage')(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') error.statusCode = 413;
    else if (error instanceof multer.MulterError) error.statusCode = 400;
    next(error);
  });
}