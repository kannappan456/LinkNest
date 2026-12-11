import mongoose from 'mongoose';
import Collection from '../models/Collection.js';
import CollectionShare, { SHARE_PERMISSIONS } from '../models/CollectionShare.js';
import Link from '../models/Link.js';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getCollectionAccess } from '../utils/collectionAccess.js';

function formatShareMember(shareDoc) {
  const user = shareDoc.sharedWithUserId;
  return {
    _id: shareDoc._id,
    permission: shareDoc.permission,
    createdAt: shareDoc.createdAt,
    user: user
      ? {
          id: user._id,
          name: user.name,
          email: user.email,
        }
      : null,
  };
}

/**
 * GET /api/collections/shared-with-me
 * Lists all collections shared with the logged-in user.
 */
export const getSharedWithMe = asyncHandler(async (req, res) => {
  const shares = await CollectionShare.find({ sharedWithUserId: req.user._id })
    .populate('collectionId')
    .populate('ownerId', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  const validShares = shares.filter((s) => s.collectionId && s.ownerId);
  const collectionIds = validShares.map((s) => s.collectionId._id);

  const counts = await Link.aggregate([
    { $match: { collectionId: { $in: collectionIds } } },
    { $group: { _id: '$collectionId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));

  const collections = validShares.map((s) => ({
    _id: s.collectionId._id,
    name: s.collectionId.name,
    description: s.collectionId.description,
    colour: s.collectionId.colour,
    createdAt: s.collectionId.createdAt,
    updatedAt: s.collectionId.updatedAt,
    permission: s.permission,
    shareId: s._id,
    linkCount: countMap.get(s.collectionId._id.toString()) || 0,
    owner: {
      id: s.ownerId._id,
      name: s.ownerId.name,
      email: s.ownerId.email,
    },
  }));

  res.status(200).json({
    success: true,
    count: collections.length,
    collections,
  });
});

/**
 * GET /api/collections/:id/shares
 * Lists all members a collection is shared with (Owner only).
 */
export const getCollectionShares = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { role } = await getCollectionAccess(id, req.user._id);

  if (role !== 'owner') {
    const error = new Error('Only the collection owner can view sharing settings.');
    error.statusCode = 403;
    throw error;
  }

  const shares = await CollectionShare.find({ collectionId: id })
    .populate('sharedWithUserId', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    count: shares.length,
    members: shares.map(formatShareMember),
  });
});

/**
 * POST /api/collections/:id/shares
 * Invites an existing registered LinkNest user by email (Owner only).
 */
export const inviteToCollection = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { email, permission = 'viewer' } = req.body;

  const { collection, role } = await getCollectionAccess(id, req.user._id);

  if (role !== 'owner') {
    const error = new Error('Only the collection owner can invite collaborators.');
    error.statusCode = 403;
    throw error;
  }

  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail || !/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
    const error = new Error('Please provide a valid email address.');
    error.statusCode = 400;
    throw error;
  }

  const normalizedPermission = typeof permission === 'string' ? permission.trim().toLowerCase() : '';
  if (!SHARE_PERMISSIONS.includes(normalizedPermission)) {
    const error = new Error('Permission must be either viewer or editor.');
    error.statusCode = 400;
    throw error;
  }

  const targetUser = await User.findOne({ email: normalizedEmail }).select('name email');
  if (!targetUser) {
    const error = new Error('No registered LinkNest user was found with that email address.');
    error.statusCode = 404;
    throw error;
  }

  if (targetUser._id.toString() === req.user._id.toString()) {
    const error = new Error('You cannot share a collection with yourself.');
    error.statusCode = 400;
    throw error;
  }

  const existingShare = await CollectionShare.findOne({
    collectionId: collection._id,
    sharedWithUserId: targetUser._id,
  });

  if (existingShare) {
    const error = new Error('This user already has access to this collection.');
    error.statusCode = 409;
    throw error;
  }

  const share = await CollectionShare.create({
    collectionId: collection._id,
    ownerId: req.user._id,
    sharedWithUserId: targetUser._id,
    permission: normalizedPermission,
  });

  await share.populate('sharedWithUserId', 'name email');

  res.status(201).json({
    success: true,
    message: `Collection shared with ${targetUser.name} as ${normalizedPermission}.`,
    member: formatShareMember(share),
  });
});

/**
 * PUT /api/collections/:id/shares/:shareId
 * Updates a collaborator's permission (Owner only).
 */
export const updateSharePermission = asyncHandler(async (req, res) => {
  const { id, shareId } = req.params;
  const { permission } = req.body;

  const { role } = await getCollectionAccess(id, req.user._id);

  if (role !== 'owner') {
    const error = new Error('Only the collection owner can change permissions.');
    error.statusCode = 403;
    throw error;
  }

  if (!mongoose.Types.ObjectId.isValid(shareId)) {
    const error = new Error('Invalid share ID.');
    error.statusCode = 400;
    throw error;
  }

  const normalizedPermission = typeof permission === 'string' ? permission.trim().toLowerCase() : '';
  if (!SHARE_PERMISSIONS.includes(normalizedPermission)) {
    const error = new Error('Permission must be either viewer or editor.');
    error.statusCode = 400;
    throw error;
  }

  const share = await CollectionShare.findOne({ _id: shareId, collectionId: id });
  if (!share) {
    const error = new Error('Shared member record not found.');
    error.statusCode = 404;
    throw error;
  }

  share.permission = normalizedPermission;
  await share.save();
  await share.populate('sharedWithUserId', 'name email');

  res.status(200).json({
    success: true,
    message: 'Permission updated.',
    member: formatShareMember(share),
  });
});

/**
 * DELETE /api/collections/:id/shares/:shareId
 * Revokes a collaborator's access to the collection (Owner only).
 */
export const revokeShare = asyncHandler(async (req, res) => {
  const { id, shareId } = req.params;

  const { collection, role } = await getCollectionAccess(id, req.user._id);

  if (role !== 'owner') {
    const error = new Error('Only the collection owner can revoke access.');
    error.statusCode = 403;
    throw error;
  }

  if (!mongoose.Types.ObjectId.isValid(shareId)) {
    const error = new Error('Invalid share ID.');
    error.statusCode = 400;
    throw error;
  }

  if (shareId === collection.userId.toString()) {
    const error = new Error('The collection owner cannot be removed.');
    error.statusCode = 400;
    throw error;
  }

  const deleted = await CollectionShare.findOneAndDelete({
    _id: shareId,
    collectionId: id,
  });

  if (!deleted) {
    const error = new Error('Shared member record not found.');
    error.statusCode = 404;
    throw error;
  }

  res.status(200).json({
    success: true,
    message: 'Access revoked.',
  });
});

/**
 * DELETE /api/collections/:id/leave
 * Allows a recipient (Viewer or Editor) to leave a shared collection.
 */
export const leaveSharedCollection = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error('Invalid collection ID.');
    error.statusCode = 400;
    throw error;
  }

  const collection = await Collection.findById(id);
  if (!collection) {
    const error = new Error('Collection not found.');
    error.statusCode = 404;
    throw error;
  }

  if (collection.userId.toString() === req.user._id.toString()) {
    const error = new Error('Collection owners cannot leave their own collection.');
    error.statusCode = 400;
    throw error;
  }

  const deleted = await CollectionShare.findOneAndDelete({
    collectionId: id,
    sharedWithUserId: req.user._id,
  });

  if (!deleted) {
    const error = new Error('You do not have access to this collection.');
    error.statusCode = 404;
    throw error;
  }

  res.status(200).json({
    success: true,
    message: 'You have left the shared collection.',
  });
});
