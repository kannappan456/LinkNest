import express from 'express';
import { getAnalyticsSummary, getLinkAnalytics } from '../controllers/analyticsController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/links/:id', protect, getLinkAnalytics);
router.get('/', protect, getAnalyticsSummary);

export default router;
