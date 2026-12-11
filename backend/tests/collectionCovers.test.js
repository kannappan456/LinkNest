import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { updateCollection } from '../controllers/collectionController.js';
import Collection from '../models/Collection.js';
import CollectionShare from '../models/CollectionShare.js';
import { MAX_COLLECTION_COVER_SIZE, validateCollectionCover } from '../utils/collectionCovers.js';

const originalMethods = {};
const collectionId = '0123456789abcdef01234567';
const ownerId = 'abcdef012345678901234567';
const viewerId = '1123456789abcdef01234567';

function replaceMethod(model, method, replacement) {
  const key = `${model === Collection ? 'Collection' : 'CollectionShare'}.${method}`;
  if (!(key in originalMethods)) originalMethods[key] = model[method];
  model[method] = replacement;
}

function restoreMethods() {
  for (const [key, original] of Object.entries(originalMethods)) {
    const [modelName, method] = key.split('.');
    (modelName === 'Collection' ? Collection : CollectionShare)[method] = original;
    delete originalMethods[key];
  }
}

function validPngFile(overrides = {}) {
  return {
    originalname: 'cover.PNG',
    mimetype: 'image/png',
    size: 8,
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    ...overrides,
  };
}

function makeRequest(permission) {
  const collection = {
    _id: collectionId,
    userId: ownerId,
    name: 'Shared collection',
    description: '',
    colour: 'orange',
    coverImage: null,
    save: async () => { collection.saved = true; },
  };
  replaceMethod(Collection, 'findById', async () => collection);
  replaceMethod(CollectionShare, 'findOne', async () => ({ permission }));
  return {
    collection,
    request: {
      params: { id: collectionId },
      user: { _id: viewerId },
      body: { name: 'Changed by collaborator' },
      file: validPngFile(),
    },
  };
}

function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    const response = {
      status() { return this; },
      json: resolve,
    };
    handler(req, response, reject);
  });
}

afterEach(restoreMethods);

test('accepts supported JPG, PNG, and WebP files with matching signatures', () => {
  assert.equal(validateCollectionCover(validPngFile()), 'image/png');
  assert.equal(validateCollectionCover(validPngFile({
    originalname: 'cover.jpg',
    mimetype: 'image/jpeg',
    size: 3,
    buffer: Buffer.from([0xff, 0xd8, 0xff]),
  })), 'image/jpeg');
  assert.equal(validateCollectionCover(validPngFile({
    originalname: 'cover.webp',
    mimetype: 'image/webp',
    size: 12,
    buffer: Buffer.from('RIFF0000WEBP'),
  })), 'image/webp');
});

test('rejects mismatched extensions, MIME types, invalid signatures, and files over 5 MB', () => {
  assert.throws(() => validateCollectionCover(validPngFile({ originalname: 'cover.svg', mimetype: 'image/svg+xml' })), /matching JPG, PNG, or WebP/);
  assert.throws(() => validateCollectionCover(validPngFile({ mimetype: 'image/jpeg' })), /matching JPG, PNG, or WebP/);
  assert.throws(() => validateCollectionCover(validPngFile({ buffer: Buffer.from('not an image') })), /contents do not match/);
  assert.throws(() => validateCollectionCover(validPngFile({ size: MAX_COLLECTION_COVER_SIZE + 1 })), /5 MB or smaller/);
});

test('viewer and editor cannot change collection details or cover images', async () => {
  for (const permission of ['viewer', 'editor']) {
    const { collection, request } = makeRequest(permission);
    await assert.rejects(invoke(updateCollection, request), (error) => error.statusCode === 403);
    assert.equal(collection.saved, undefined);
  }
});
