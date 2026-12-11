import mongoose from 'mongoose';

// Approved preset colour keys – validated on write
export const COLLECTION_COLOURS = [
  'orange',
  'coral',
  'yellow',
  'purple',
  'blue',
  'green',
  'pink',
  'teal',
  'lavender',
  'grey',
];

const collectionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Collection name is required'],
      trim: true,
      minlength: [1, 'Collection name cannot be empty'],
      maxlength: [60, 'Collection name cannot exceed 60 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [200, 'Description cannot exceed 200 characters'],
      default: '',
    },
    colour: {
      type: String,
      enum: {
        values: COLLECTION_COLOURS,
        message: 'Invalid colour. Must be one of the approved palette options.',
      },
      default: 'orange',
    },
    coverImage: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const Collection = mongoose.model('Collection', collectionSchema);

export default Collection;
