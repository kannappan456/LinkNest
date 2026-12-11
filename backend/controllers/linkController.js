import mongoose from 'mongoose';
import Link from '../models/Link.js';
import asyncHandler from '../utils/asyncHandler.js';
import { isValidHttpUrl, normalizeTags, escapeRegex } from '../utils/validators.js';
import { getCollectionAccess } from '../utils/collectionAccess.js';

/**
 * Validates that the user has permission to place or manage links
 * inside the target collection (owner or editor).
 */
async function validateCollectionWriteAccess(collectionId, userId) {
  if (!collectionId) return null;

  const { collection, role } = await getCollectionAccess(collectionId, userId);
  if (role !== 'owner' && role !== 'editor') {
    const error = new Error('Viewers cannot add or move links in a shared collection.');
    error.statusCode = 403;
    throw error;
  }

  return collection._id;
}

/**
 * Resolves whether the user can read or edit a specific link:
 * - Link creator has full access (unless moving into an unauthorized collection).
 * - Collaborator on link.collectionId has 'viewer' or 'editor' access.
 */
async function resolveLinkPermission(link, userId) {
  if (link.userId.toString() === userId.toString()) {
    return 'owner';
  }

  if (link.collectionId) {
    try {
      const { role } = await getCollectionAccess(link.collectionId, userId);
      return role;
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * POST /api/links
 * Creates a new saved link for the logged-in user (or inside a shared collection as Editor).
 */
export const createLink = asyncHandler(async (req, res) => {
  const {
    title,
    originalUrl,
    description = '',
    category = 'General',
    tags = [],
    collectionId = null,
    isFavourite = false,
  } = req.body;

  if (!title?.trim()) {
    const error = new Error('Link title is required.');
    error.statusCode = 400;
    throw error;
  }

  if (!isValidHttpUrl(originalUrl)) {
    const error = new Error('Please enter a valid URL starting with http:// or https://');
    error.statusCode = 400;
    throw error;
  }

  const validCollectionId = await validateCollectionWriteAccess(collectionId, req.user._id);

  const link = await Link.create({
    userId: req.user._id,
    title: title.trim(),
    originalUrl: originalUrl.trim(),
    description: description.trim(),
    category: category.trim() || 'General',
    tags: normalizeTags(tags),
    collectionId: validCollectionId,
    isFavourite: Boolean(isFavourite),
  });

  await link.populate('collectionId', 'name');

  res.status(201).json({
    success: true,
    message: 'Link saved successfully.',
    link,
  });
});

/**
 * GET /api/links
 * Returns links for the logged-in user, or links inside a specific shared collection
 * when collectionId is provided and the user has Owner/Editor/Viewer access.
 */
export const getLinks = asyncHandler(async (req, res) => {
  const {
    search = '',
    category = '',
    tag = '',
    collectionId = '',
    favourite = '',
    sort = 'newest',
  } = req.query;

  const query = {};

  if (collectionId.trim()) {
    if (collectionId === 'none') {
      query.userId = req.user._id;
      query.collectionId = null;
    } else {
      const { collection } = await getCollectionAccess(collectionId.trim(), req.user._id);
      query.collectionId = collection._id;
    }
  } else {
    // Private links view: strictly scoped to the logged-in user
    query.userId = req.user._id;
  }

  if (search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [{ title: regex }, { originalUrl: regex }];
  }

  if (category.trim() && category.trim().toLowerCase() !== 'all') {
    query.category = { $regex: new RegExp(`^${escapeRegex(category.trim())}$`, 'i') };
  }

  if (tag.trim() && tag.trim().toLowerCase() !== 'all') {
    query.tags = tag.trim().toLowerCase();
  }

  if (favourite === 'true') {
    query.isFavourite = true;
  }

  const sortOrder = sort === 'oldest' ? { createdAt: 1 } : { createdAt: -1 };

  const links = await Link.find(query)
    .populate('collectionId', 'name')
    .sort(sortOrder)
    .lean();

  res.status(200).json({
    success: true,
    count: links.length,
    links,
  });
});

/**
 * GET /api/links/:id
 * Returns a single saved link if the caller owns it or has access via a shared collection.
 */
export const getLinkById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error('Invalid link ID.');
    error.statusCode = 400;
    throw error;
  }

  const link = await Link.findById(id).populate('collectionId', 'name');
  if (!link) {
    const error = new Error('Link not found.');
    error.statusCode = 404;
    throw error;
  }

  const role = await resolveLinkPermission(link, req.user._id);
  if (!role) {
    const error = new Error('Link not found.');
    error.statusCode = 404;
    throw error;
  }

  res.status(200).json({
    success: true,
    link,
  });
});

/**
 * PUT /api/links/:id
 * Updates a saved link (allowed for link owner or Editor of the link's shared collection).
 */
export const updateLink = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error('Invalid link ID.');
    error.statusCode = 400;
    throw error;
  }

  const link = await Link.findById(id);
  if (!link) {
    const error = new Error('Link not found.');
    error.statusCode = 404;
    throw error;
  }

  const role = await resolveLinkPermission(link, req.user._id);
  if (!role) {
    const error = new Error('Link not found.');
    error.statusCode = 404;
    throw error;
  }

  if (role === 'viewer') {
    const error = new Error('Viewers cannot edit links in a shared collection.');
    error.statusCode = 403;
    throw error;
  }

  const { title, originalUrl, description, category, tags, collectionId, isFavourite } = req.body;

  if (title !== undefined) {
    if (!title.trim()) {
      const error = new Error('Link title cannot be empty.');
      error.statusCode = 400;
      throw error;
    }
    link.title = title.trim();
  }

  if (originalUrl !== undefined) {
    if (!isValidHttpUrl(originalUrl)) {
      const error = new Error('Please enter a valid URL starting with http:// or https://');
      error.statusCode = 400;
      throw error;
    }
    link.originalUrl = originalUrl.trim();
  }

  if (description !== undefined) {
    link.description = description.trim();
  }

  if (category !== undefined) {
    link.category = category.trim() || 'General';
  }

  if (tags !== undefined) {
    link.tags = normalizeTags(tags);
  }

  if (collectionId !== undefined) {
    link.collectionId = await validateCollectionWriteAccess(collectionId, req.user._id);
  }

  if (isFavourite !== undefined && role === 'owner') {
    link.isFavourite = Boolean(isFavourite);
  }

  await link.save();
  await link.populate('collectionId', 'name');

  res.status(200).json({
    success: true,
    message: 'Link updated successfully.',
    link,
  });
});

/**
 * DELETE /api/links/:id
 * Deletes a link if owned by the caller, or unlinks it from a shared collection
 * if called by an Editor who does not own the original link.
 */
export const deleteLink = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error('Invalid link ID.');
    error.statusCode = 400;
    throw error;
  }

  const link = await Link.findById(id);
  if (!link) {
    const error = new Error('Link not found.');
    error.statusCode = 404;
    throw error;
  }

  const role = await resolveLinkPermission(link, req.user._id);
  if (!role) {
    const error = new Error('Link not found.');
    error.statusCode = 404;
    throw error;
  }

  if (role === 'viewer') {
    const error = new Error('Viewers cannot remove or delete links.');
    error.statusCode = 403;
    throw error;
  }

  if (link.userId.toString() === req.user._id.toString()) {
    await link.deleteOne();
    return res.status(200).json({
      success: true,
      message: 'Link deleted successfully.',
    });
  }

  // Editor removing another user's link from the shared collection
  link.collectionId = null;
  await link.save();

  return res.status(200).json({
    success: true,
    message: 'Link removed from shared collection.',
  });
});

/**
 * PATCH /api/links/:id/favourite
 * Toggles the isFavourite status on a link owned by the logged-in user.
 */
export const toggleFavourite = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error('Invalid link ID.');
    error.statusCode = 400;
    throw error;
  }

  const link = await Link.findOne({ _id: id, userId: req.user._id });
  if (!link) {
    const error = new Error('Link not found.');
    error.statusCode = 404;
    throw error;
  }

  link.isFavourite = !link.isFavourite;
  await link.save();
  await link.populate('collectionId', 'name');

  res.status(200).json({
    success: true,
    message: link.isFavourite ? 'Added to favourites.' : 'Removed from favourites.',
    link,
  });
});
