import { randomUUID } from 'node:crypto';
import path from 'node:path';
import mongoose from 'mongoose';

export const MAX_COLLECTION_COVER_SIZE = 5 * 1024 * 1024;

const SUPPORTED_IMAGE_TYPES = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
]);

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function getImageTypeFromBytes(buffer) {
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) return 'image/png';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) return 'image/webp';
  return null;
}

export function validateCollectionCover(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) throw badRequest('Choose an image file to upload.');
  if (file.size > MAX_COLLECTION_COVER_SIZE) throw badRequest('Cover images must be 5 MB or smaller.');

  const extension = path.extname(file.originalname || '').toLowerCase();
  const expectedType = SUPPORTED_IMAGE_TYPES.get(extension);
  if (!expectedType || file.mimetype !== expectedType) {
    throw badRequest('Cover image must be a matching JPG, PNG, or WebP file.');
  }
  if (getImageTypeFromBytes(file.buffer) !== expectedType) {
    throw badRequest('The uploaded file contents do not match a supported image format.');
  }
  return expectedType;
}

function getBucket() {
  if (!mongoose.connection.db) {
    const error = new Error('Image storage is not connected. Please try again shortly.');
    error.statusCode = 503;
    throw error;
  }
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'collectionCovers' });
}

export async function saveCollectionCover(file, collectionId, ownerId) {
  const contentType = validateCollectionCover(file);
  const extension = [...SUPPORTED_IMAGE_TYPES.entries()].find(([, type]) => type === contentType)?.[0];
  const bucket = getBucket();
  const uploadStream = bucket.openUploadStream(`${randomUUID()}${extension}`, {
    metadata: {
      contentType,
      collectionId: collectionId.toString(),
      ownerId: ownerId.toString(),
    },
  });

  return new Promise((resolve, reject) => {
    uploadStream.once('error', reject);
    uploadStream.once('finish', () => resolve(uploadStream.id));
    uploadStream.end(file.buffer);
  });
}

export async function getCollectionCoverFile(coverId, collectionId, ownerId) {
  if (!coverId || !mongoose.Types.ObjectId.isValid(coverId)) return null;
  const bucket = getBucket();
  const [file] = await bucket.find({
    _id: new mongoose.Types.ObjectId(coverId),
    'metadata.collectionId': collectionId.toString(),
    'metadata.ownerId': ownerId.toString(),
  }).limit(1).toArray();
  if (!file) return null;
  return { file, stream: bucket.openDownloadStream(file._id) };
}

export async function deleteCollectionCover(coverId) {
  if (!coverId || !mongoose.Types.ObjectId.isValid(coverId)) return;
  await getBucket().delete(new mongoose.Types.ObjectId(coverId));
}