import mongoose from 'mongoose';

export const SHARE_PERMISSIONS = ['viewer', 'editor'];

const collectionShareSchema = new mongoose.Schema(
  {
    collectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Collection',
      required: true,
      index: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sharedWithUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    permission: {
      type: String,
      enum: {
        values: SHARE_PERMISSIONS,
        message: 'Permission must be either viewer or editor.',
      },
      default: 'viewer',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate sharing invitations for the same user and collection
collectionShareSchema.index({ collectionId: 1, sharedWithUserId: 1 }, { unique: true });

const CollectionShare = mongoose.model('CollectionShare', collectionShareSchema);

export default CollectionShare;
