import mongoose from 'mongoose';
import asyncHandler from '../utils/asyncHandler.js';

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * GET /api/health
 * Returns server and database health status.
 */
export const getHealthStatus = asyncHandler(async (req, res) => {
  const dbStateCode = mongoose.connection.readyState;
  const dbStatus = DB_STATES[dbStateCode] || 'unknown';
  const isHealthy = dbStateCode === 1;

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    service: 'LinkNest API',
    status: isHealthy ? 'ok' : 'degraded',
    database: {
      status: dbStatus,
      name: mongoose.connection.name || null,
    },
    timestamp: new Date().toISOString(),
  });
});
