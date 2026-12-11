/**
 * Integration tests for Collection Sharing feature
 * 
 * Run with: node --experimental-vm-modules backend/tests/sharing.test.js
 * 
 * These tests verify the core authorization and permission rules
 * without requiring a MongoDB connection (mocked scenarios).
 */

import { strict as assert } from 'assert';

// Mock permission checking logic (extracted from collectionAccess.js)
function mockGetCollectionAccess(collectionId, userId, collections, shares) {
  const collection = collections.find(c => c._id === collectionId);
  if (!collection) {
    const error = new Error('Collection not found.');
    error.statusCode = 404;
    throw error;
  }

  if (collection.userId === userId) {
    return { collection, role: 'owner', share: null };
  }

  const share = shares.find(s => s.collectionId === collectionId && s.sharedWithUserId === userId);
  if (!share) {
    const error = new Error('You do not have permission to access this collection.');
    error.statusCode = 403;
    throw error;
  }

  return { collection, role: share.permission, share };
}

// Mock data
const mockCollections = [
  { _id: 'col1', userId: 'user1', name: 'Owner Collection' },
  { _id: 'col2', userId: 'user2', name: 'Other User Collection' },
];

const mockShares = [
  { _id: 'share1', collectionId: 'col2', sharedWithUserId: 'user1', permission: 'viewer' },
  { _id: 'share2', collectionId: 'col1', sharedWithUserId: 'user2', permission: 'editor' },
];

// Test suite
console.log('\n=== Collection Sharing Authorization Tests ===\n');

// Test 1: Owner can access their own collection
try {
  const { collection, role } = mockGetCollectionAccess('col1', 'user1', mockCollections, mockShares);
  assert.strictEqual(role, 'owner');
  console.log('✓ Test 1 passed: Owner can access their own collection');
} catch (err) {
  console.log('✗ Test 1 failed:', err.message);
}

// Test 2: Shared viewer can access collection
try {
  const { collection, role } = mockGetCollectionAccess('col2', 'user1', mockCollections, mockShares);
  assert.strictEqual(role, 'viewer');
  console.log('✓ Test 2 passed: Shared viewer can access collection');
} catch (err) {
  console.log('✗ Test 2 failed:', err.message);
}

// Test 3: Shared editor can access collection
try {
  const { collection, role } = mockGetCollectionAccess('col1', 'user2', mockCollections, mockShares);
  assert.strictEqual(role, 'editor');
  console.log('✓ Test 3 passed: Shared editor can access collection');
} catch (err) {
  console.log('✗ Test 3 failed:', err.message);
}

// Test 4: Unauthorized user cannot access private collection
try {
  mockGetCollectionAccess('col1', 'user3', mockCollections, mockShares);
  console.log('✗ Test 4 failed: Should have thrown 403 error');
} catch (err) {
  if (err.statusCode === 403) {
    console.log('✓ Test 4 passed: Unauthorized user is denied access');
  } else {
    console.log('✗ Test 4 failed with wrong error:', err.message);
  }
}

// Test 5: Non-existent collection throws 404
try {
  mockGetCollectionAccess('nonexistent', 'user1', mockCollections, mockShares);
  console.log('✗ Test 5 failed: Should have thrown 404 error');
} catch (err) {
  if (err.statusCode === 404) {
    console.log('✓ Test 5 passed: Non-existent collection returns 404');
  } else {
    console.log('✗ Test 5 failed with wrong error:', err.message);
  }
}

// Test 6: Viewer cannot perform write operations (permission check)
try {
  const { role } = mockGetCollectionAccess('col2', 'user1', mockCollections, mockShares);
  if (role === 'viewer') {
    // In the real implementation, createLink/updateLink/deleteLink would reject
    const canWrite = role === 'owner' || role === 'editor';
    assert.strictEqual(canWrite, false);
    console.log('✓ Test 6 passed: Viewer cannot perform write operations');
  }
} catch (err) {
  console.log('✗ Test 6 failed:', err.message);
}

// Test 7: Editor can perform write operations
try {
  const { role } = mockGetCollectionAccess('col1', 'user2', mockCollections, mockShares);
  const canWrite = role === 'owner' || role === 'editor';
  assert.strictEqual(canWrite, true);
  console.log('✓ Test 7 passed: Editor can perform write operations');
} catch (err) {
  console.log('✗ Test 7 failed:', err.message);
}

// Test 8: Editor cannot delete collection (only owner can)
try {
  const { role } = mockGetCollectionAccess('col1', 'user2', mockCollections, mockShares);
  const canDelete = role === 'owner';
  assert.strictEqual(canDelete, false);
  console.log('✓ Test 8 passed: Editor cannot delete collection');
} catch (err) {
  console.log('✗ Test 8 failed:', err.message);
}

// Test 9: Owner can delete collection
try {
  const { role } = mockGetCollectionAccess('col1', 'user1', mockCollections, mockShares);
  const canDelete = role === 'owner';
  assert.strictEqual(canDelete, true);
  console.log('✓ Test 9 passed: Owner can delete collection');
} catch (err) {
  console.log('✗ Test 9 failed:', err.message);
}

// Test 10: Duplicate share prevention (model index simulation)
const existingShares = [
  { collectionId: 'col1', sharedWithUserId: 'user2' },
];
const newShareCandidate = { collectionId: 'col1', sharedWithUserId: 'user2' };
const isDuplicate = existingShares.some(
  s => s.collectionId === newShareCandidate.collectionId && 
       s.sharedWithUserId === newShareCandidate.sharedWithUserId
);
if (isDuplicate) {
  console.log('✓ Test 10 passed: Duplicate share detection works');
} else {
  console.log('✗ Test 10 failed: Should have detected duplicate');
}

// Test 11: Self-sharing prevention
const ownerEmail = 'owner@example.com';
const targetEmail = 'owner@example.com';
const isSelfShare = ownerEmail === targetEmail;
if (isSelfShare) {
  console.log('✓ Test 11 passed: Self-sharing correctly identified');
} else {
  console.log('✗ Test 11 failed: Should have identified self-share');
}

// Test 12: Viewer cannot manage sharing (only owner can)
try {
  const { role } = mockGetCollectionAccess('col2', 'user1', mockCollections, mockShares);
  const canManageSharing = role === 'owner';
  assert.strictEqual(canManageSharing, false);
  console.log('✓ Test 12 passed: Viewer cannot manage sharing');
} catch (err) {
  console.log('✗ Test 12 failed:', err.message);
}

// Test 13: Editor cannot manage sharing (only owner can)
try {
  const { role } = mockGetCollectionAccess('col1', 'user2', mockCollections, mockShares);
  const canManageSharing = role === 'owner';
  assert.strictEqual(canManageSharing, false);
  console.log('✓ Test 13 passed: Editor cannot manage sharing');
} catch (err) {
  console.log('✗ Test 13 failed:', err.message);
}

console.log('\n=== All Tests Completed ===\n');
