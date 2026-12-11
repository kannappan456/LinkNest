import express from 'express';
import {
  createShortUrl,
  getShortUrls,
  getShortUrlById,
  updateShortUrl,
  deleteShortUrl,
} from '../controllers/shortUrlController.js';
import { protect } from '../middleware/authMiddleware.js';
import { verifyShortUrlPassword } from '../controllers/redirectController.js';

const router = express.Router();

router.post('/:shortCode/unlock', verifyShortUrlPassword);

router.use(protect);

router.route('/').get(getShortUrls).post(createShortUrl);
router.route('/:id').get(getShortUrlById).put(updateShortUrl).delete(deleteShortUrl);

export default router;
