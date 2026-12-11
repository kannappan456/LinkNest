import assert from 'node:assert/strict';
import { test } from 'node:test';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import {
  deleteCollectionCover,
  getCollectionCoverFile,
  saveCollectionCover,
} from '../utils/collectionCovers.js';

dotenv.config({ path: new URL('../.env', import.meta.url) });

function temporaryDatabaseUri(originalUri, databaseName) {
  const uri = new URL(originalUri);
  const originalDatabase = uri.pathname.replace(/^\//, '') || 'admin';
  uri.pathname = `/${databaseName}`;
  if (uri.username && !uri.searchParams.has('authSource')) {
    uri.searchParams.set('authSource', originalDatabase);
  }
  return uri.toString();
}

test('GridFS cover files persist bytes and enforce collection/owner metadata', async (t) => {
  const sourceUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!sourceUri) {
    t.skip('MONGODB_URI or MONGO_URI is not configured.');
    return;
  }

  const databaseName = `linknest_cover_test_${Date.now()}`;
  try {
    await mongoose.connect(temporaryDatabaseUri(sourceUri, databaseName), {
      serverSelectionTimeoutMS: 2500,
    });
  } catch {
    await mongoose.disconnect().catch(() => {});
    t.skip('MongoDB is not available for the GridFS integration test.');
    return;
  }

  const collectionId = new mongoose.Types.ObjectId();
  const ownerId = new mongoose.Types.ObjectId();
  const otherId = new mongoose.Types.ObjectId();
  const image = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02]);
  let coverId;

  try {
    coverId = await saveCollectionCover({
      originalname: 'integration-cover.png',
      mimetype: 'image/png',
      size: image.length,
      buffer: image,
    }, collectionId, ownerId);

    const stored = await getCollectionCoverFile(coverId, collectionId, ownerId);
    assert.ok(stored);
    assert.equal(stored.file.metadata?.contentType || stored.file.contentType, 'image/png');
    const chunks = [];
    for await (const chunk of stored.stream) chunks.push(chunk);
    assert.deepEqual(Buffer.concat(chunks), image);
    assert.equal(await getCollectionCoverFile(coverId, collectionId, otherId), null);
    assert.equal(await getCollectionCoverFile(coverId, otherId, ownerId), null);

    await deleteCollectionCover(coverId);
    coverId = null;
    assert.equal(await getCollectionCoverFile(stored.file._id, collectionId, ownerId), null);
  } finally {
    if (coverId) await deleteCollectionCover(coverId).catch(() => {});
    await mongoose.connection.dropDatabase().catch(() => {});
    await mongoose.disconnect();
  }
});
