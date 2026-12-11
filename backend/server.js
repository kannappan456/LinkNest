import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import connectDB from './config/db.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import linkRoutes from './routes/linkRoutes.js';
import collectionRoutes from './routes/collectionRoutes.js';
import shortUrlRoutes from './routes/shortUrlRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import { redirectToOriginalUrl } from './controllers/redirectController.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import { createCorsOptions } from './utils/corsOptions.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.use(cors(createCorsOptions()));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Base route
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to the LinkNest API',
  });
});

// Ignore browser favicon requests so they don't hit /:shortCode
app.get('/favicon.ico', (req, res) => res.status(204).end());

// API routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/links', linkRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api/shorturls', shortUrlRoutes);
app.use('/api/analytics', analyticsRoutes);

// Public short URL redirection (must come after /api routes)
app.get('/:shortCode', redirectToOriginalUrl);

// Centralised error handling
app.use(notFound);
app.use(errorHandler);

// Start server after connecting to MongoDB
const startServer = async () => {
  try {
    await connectDB();
    const server = app.listen(PORT, () => {
      console.log(`LinkNest backend running on port ${PORT}`);
    });
    const shutdown = (signal) => {
      console.log(`${signal} received. Shutting down gracefully...`);
      server.close(async () => {
        try {
          await mongoose.connection.close();
        } finally {
          process.exit(0);
        }
      });
      setTimeout(() => process.exit(1), 10000).unref();
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

startServer();
