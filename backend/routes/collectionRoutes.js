import express from 'express';
import {
  createCollection,
  getCollections,
  getCollectionById,
  updateCollection,
  deleteCollection,
} from '../controllers/collectionController.js';
import {
  getSharedWithMe,
  getCollectionShares,
  inviteToCollection,
  updateSharePermission,
  revokeShare,
  leaveSharedCollection,
} from '../controllers/shareController.js';
import { protect } from '../middleware/authMiddleware.js';
import { collectionCoverUpload } from '../middleware/collectionCoverUpload.js';
import { getCollectionCover } from '../controllers/collectionController.js';

const router = express.Router();

router.use(protect);

router.get('/shared-with-me', getSharedWithMe);
router.route('/').get(getCollections).post(collectionCoverUpload, createCollection);
router.get('/:id/cover', getCollectionCover);
router.route('/:id').get(getCollectionById).put(collectionCoverUpload, updateCollection).delete(deleteCollection);

router.route('/:id/shares').get(getCollectionShares).post(inviteToCollection);
router.route('/:id/shares/:shareId').put(updateSharePermission).delete(revokeShare);
router.delete('/:id/leave', leaveSharedCollection);

export default router;
