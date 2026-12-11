import mongoose from 'mongoose';

const clickSchema = new mongoose.Schema(
  {
    shortUrlId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ShortUrl',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    clickedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    referrer: {
      type: String,
      trim: true,
      maxlength: 255,
      default: 'Direct',
    },
    source: {
      type: String,
      enum: ['direct', 'qr'],
      default: 'direct',
      index: true,
    },
    trafficSource: {
      type: String,
      enum: ['direct', 'search', 'social', 'external', 'qr', 'unknown'],
      default: 'unknown',
    },
    device: {
      type: String,
      enum: ['desktop', 'mobile', 'tablet', 'unknown'],
      default: 'unknown',
    },
    browser: {
      type: String,
      maxlength: 40,
      default: 'Unknown',
    },
    operatingSystem: {
      type: String,
      maxlength: 40,
      default: 'Unknown',
    },
    country: {
      type: String,
      maxlength: 80,
      default: 'Unknown',
    },
    city: {
      type: String,
      maxlength: 100,
      default: 'Unknown',
    },
  },
  {
    versionKey: false,
  }
);

clickSchema.index({ userId: 1, clickedAt: -1 });
clickSchema.index({ shortUrlId: 1, clickedAt: -1 });

const Click = mongoose.model('Click', clickSchema);

export default Click;
