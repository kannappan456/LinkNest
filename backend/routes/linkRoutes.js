import express from 'express';
import {
  createLink,
  getLinks,
  getLinkById,
  updateLink,
  deleteLink,
  toggleFavourite,
} from '../controllers/linkController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.route('/').get(getLinks).post(createLink);
router.route('/:id').get(getLinkById).put(updateLink).delete(deleteLink);
router.patch('/:id/favourite', toggleFavourite);

export default router;
