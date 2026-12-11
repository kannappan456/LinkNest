import mongoose from 'mongoose';
import Collection from '../models/Collection.js';
import CollectionShare from '../models/CollectionShare.js';

/**
 * Resolves a user's access role ('owner', 'editor', or 'viewer') for a collection.
 * Throws 400 on invalid ID, 404 if collection doesn't exist, or 403 if unauthorized.
 */
export async function getCollectionAccess(collectionId, userId) {
  if (!mongoose.Types.ObjectId.isValid(collectionId)) {
    const error = new Error('Invalid collection ID.');
    error.statusCode = 400;
    throw error;
  }

  const collection = await Collection.findById(collectionId);
  if (!collection) {
    const error = new Error('Collection not found.');
    error.statusCode = 404;
    throw error;
  }

  if (collection.userId.toString() === userId.toString()) {
    return { collection, role: 'owner', share: null };
  }

  const share = await CollectionShare.findOne({
    collectionId: collection._id,
    sharedWithUserId: userId,
  });

  if (!share) {
    const error = new Error('You do not have permission to access this collection.');
    error.statusCode = 403;
    throw error;
  }

  return { collection, role: share.permission, share };
}
