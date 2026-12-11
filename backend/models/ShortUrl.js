import mongoose from 'mongoose';

const shortUrlSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    originalUrl: {
      type: String,
      required: [true, 'Original URL is required'],
      trim: true,
    },
    shortCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    customAlias: {
      type: String,
      trim: true,
      default: null,
    },
    title: {
      type: String,
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
      default: '',
    },
    totalClicks: {
      type: Number,
      default: 0,
      min: 0,
    },
    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    passwordHash: {
      type: String,
      select: false,
    },
    maxClicks: {
      type: Number,
      default: null,
      min: 1,
      validate: {
        validator: (value) => value == null || Number.isInteger(value),
        message: 'Maximum clicks must be a positive whole number.',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const ShortUrl = mongoose.model('ShortUrl', shortUrlSchema);

export default ShortUrl;
