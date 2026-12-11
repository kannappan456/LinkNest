import mongoose from 'mongoose';
import Collection, { COLLECTION_COLOURS } from '../models/Collection.js';
import CollectionShare from '../models/CollectionShare.js';
import Link from '../models/Link.js';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { escapeRegex } from '../utils/validators.js';
import { getCollectionAccess } from '../utils/collectionAccess.js';
import {
  deleteCollectionCover,
  getCollectionCoverFile,
  saveCollectionCover,
} from '../utils/collectionCovers.js';

/**
 * POST /api/collections
 * Creates a new collection for the logged-in user.
 */
export const createCollection = asyncHandler(async (req, res) => {
  const { name, description = '', colour } = req.body;

  if (!name?.trim()) {
    const error = new Error('Collection name is required.');
    error.statusCode = 400;
    throw error;
  }

  const trimmedName = name.trim();
  const duplicate = await Collection.findOne({
    userId: req.user._id,
    name: { $regex: new RegExp(`^${escapeRegex(trimmedName)}$`, 'i') },
  });

  if (duplicate) {
    const error = new Error('You already have a collection with that name.');
    error.statusCode = 400;
    throw error;
  }

  // Validate colour if provided, otherwise the model default ('orange') applies
  let resolvedColour;
  if (colour !== undefined) {
    if (!COLLECTION_COLOURS.includes(colour)) {
      const error = new Error(`Invalid colour. Allowed values: ${COLLECTION_COLOURS.join(', ')}.`);
      error.statusCode = 400;
      throw error;
    }
    resolvedColour = colour;
  }

  const collectionId = new mongoose.Types.ObjectId();
  const collectionData = {
    _id: collectionId,
    userId: req.user._id,
    name: trimmedName,
    description: typeof description === 'string' ? description.trim() : '',
  };
  if (resolvedColour) collectionData.colour = resolvedColour;

  let coverImage;
  try {
    if (req.file) {
      coverImage = await saveCollectionCover(req.file, collectionId, req.user._id);
      collectionData.coverImage = coverImage;
    }
    const collection = await Collection.create(collectionData);

    return res.status(201).json({
      success: true,
      message: 'Collection created.',
      collection: {
        ...collection.toObject(),
        linkCount: 0,
      },
    });
  } catch (error) {
    if (coverImage) await deleteCollectionCover(coverImage).catch(() => {});
    throw error;
  }
});

/**
 * GET /api/collections
 * Lists all collections belonging to the logged-in user with link counts.
 */
export const getCollections = asyncHandler(async (req, res) => {
  const [collections, counts, shareCounts] = await Promise.all([
    Collection.find({ userId: req.user._id }).sort({ createdAt: -1 }).lean(),
    Link.aggregate([
      { $match: { collectionId: { $ne: null } } },
      { $group: { _id: '$collectionId', count: { $sum: 1 } } },
    ]),
    CollectionShare.aggregate([
      { $match: { ownerId: req.user._id } },
      { $group: { _id: '$collectionId', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((item) => [item._id.toString(), item.count]));
  const shareCountMap = new Map(shareCounts.map((item) => [item._id.toString(), item.count]));

  const collectionsWithCounts = collections.map((col) => ({
    ...col,
    linkCount: countMap.get(col._id.toString()) || 0,
    shareCount: shareCountMap.get(col._id.toString()) || 0,
  }));

  res.status(200).json({
    success: true,
    count: collectionsWithCounts.length,
    collections: collectionsWithCounts,
  });
});

/**
 * GET /api/collections/:id
 * Returns a single collection (owned or shared) with its links and the caller's role.
 */
export const getCollectionById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { collection, role } = await getCollectionAccess(id, req.user._id);

  const [owner, links] = await Promise.all([
    User.findById(collection.userId).select('name email').lean(),
    Link.find({ collectionId: collection._id })
      .populate('collectionId', 'name')
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  res.status(200).json({
    success: true,
    role,
    collection: {
      ...collection.toObject(),
      linkCount: links.length,
    },
    owner: owner ? { id: owner._id, name: owner.name, email: owner.email } : null,
    links,
  });
});

/**
 * PUT /api/collections/:id
 * Renames or updates a collection owned by the logged-in user.
 */
export const updateCollection = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;

  const { collection, role } = await getCollectionAccess(id, req.user._id);
  if (role !== 'owner') {
    const error = new Error('Only the collection owner can edit collection details.');
    error.statusCode = 403;
    throw error;
  }

  if (name !== undefined) {
    const trimmedName = name.trim();
    if (!trimmedName) {
      const error = new Error('Collection name cannot be empty.');
      error.statusCode = 400;
      throw error;
    }

    const duplicate = await Collection.findOne({
      _id: { $ne: id },
      userId: req.user._id,
      name: { $regex: new RegExp(`^${escapeRegex(trimmedName)}$`, 'i') },
    });

    if (duplicate) {
      const error = new Error('You already have another collection with that name.');
      error.statusCode = 400;
      throw error;
    }

    collection.name = trimmedName;
  }

  if (description !== undefined) {
    collection.description = description.trim();
  }

  if (req.body.colour !== undefined) {
    const { colour } = req.body;
    if (!COLLECTION_COLOURS.includes(colour)) {
      const error = new Error(`Invalid colour. Allowed values: ${COLLECTION_COLOURS.join(', ')}.`);
      error.statusCode = 400;
      throw error;
    }
    collection.colour = colour;
  }

  const previousCover = collection.coverImage;
  let replacementCover;
  const removeCover = req.body.removeCoverImage === true || req.body.removeCoverImage === 'true';
  try {
    if (req.file) {
      replacementCover = await saveCollectionCover(req.file, collection._id, req.user._id);
      collection.coverImage = replacementCover;
    } else if (removeCover) {
      collection.coverImage = null;
    }
    await collection.save();
  } catch (error) {
    if (replacementCover) await deleteCollectionCover(replacementCover).catch(() => {});
    throw error;
  }

  if (previousCover && (replacementCover || removeCover)) {
    await deleteCollectionCover(previousCover).catch(() => {});
  }

  const linkCount = await Link.countDocuments({
    collectionId: collection._id,
  });

  res.status(200).json({
    success: true,
    message: 'Collection updated.',
    collection: {
      ...collection.toObject(),
      linkCount,
    },
  });
});

/**
 * GET /api/collections/:id/cover
 * Streams a cover image only to a collection owner or existing shared member.
 */
export const getCollectionCover = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const { collection } = await getCollectionAccess(id, req.user._id);
  const cover = await getCollectionCoverFile(collection.coverImage, collection._id, collection.userId);
  if (!cover) {
    const error = new Error('Collection cover image not found.');
    error.statusCode = 404;
    throw error;
  }

  res.set({
    'Content-Type': cover.file.metadata?.contentType || cover.file.contentType,
    'Content-Length': cover.file.length,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  cover.stream.on('error', next);
  return cover.stream.pipe(res);
});

/**
 * DELETE /api/collections/:id
 * Deletes a collection safely by unlinking its saved links (not deleting them).
 */
export const deleteCollection = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { collection, role } = await getCollectionAccess(id, req.user._id);
  if (role !== 'owner') {
    const error = new Error('Only the collection owner can delete this collection.');
    error.statusCode = 403;
    throw error;
  }

  // Safely detach links and remove share records before deleting collection
  await Promise.all([
    Link.updateMany({ collectionId: collection._id }, { $set: { collectionId: null } }),
    CollectionShare.deleteMany({ collectionId: collection._id }),
  ]);

  await collection.deleteOne();
  if (collection.coverImage) await deleteCollectionCover(collection.coverImage).catch(() => {});

  res.status(200).json({
    success: true,
    message: 'Collection deleted. Any links inside it were kept in My Links.',
  });
});
