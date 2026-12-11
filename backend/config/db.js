import mongoose from 'mongoose';

/**
 * Connects the Express application to MongoDB using Mongoose.
 * Supports MONGODB_URI (standard) or MONGO_URI.
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI (or MONGO_URI) is not defined in environment variables.');
  }

  const conn = await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

export default connectDB;
