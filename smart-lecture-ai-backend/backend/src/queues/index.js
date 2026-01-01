// src/queues/index.js
const { Redis } = require('ioredis');

// Determine Redis host - if REDIS_HOST is 'redis' (Docker hostname) but we're not in Docker, use localhost
let redisHost = process.env.REDIS_HOST || '127.0.0.1';
if (redisHost === 'redis' && process.env.NODE_ENV !== 'production') {
  // Try localhost if Docker hostname is set but we're running locally
  redisHost = '127.0.0.1';
}

const connection = new Redis({
  host: redisHost,
  port: process.env.REDIS_PORT || 6379,
  retryStrategy: (times) => {
    // Retry with exponential backoff, but don't spam errors
    if (times > 3) {
      console.warn('⚠️ Redis connection failed after multiple attempts. Queue features will be disabled.');
      return null; // Stop retrying
    }
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
  maxRetriesPerRequest: 1,
  enableOfflineQueue: true, // Don't queue commands when offline
});

connection.on('connect', () => {
  console.log(`✅ Redis connected to ${redisHost}:${process.env.REDIS_PORT || 6379}`);
});

connection.on('ready', () => {
  console.log('✅ Redis ready for commands');
});

connection.on('error', (err) => {
  // Only log error if it's not a connection refused (expected when Redis is down)
  if (err.code !== 'ECONNREFUSED' && err.code !== 'ENOTFOUND') {
    console.error('❌ Redis connection error:', err);
  } else {
    console.warn(`⚠️ Redis connection failed (${err.code}). Queue features disabled.`);
    console.warn(`   Trying to connect to: ${redisHost}:${process.env.REDIS_PORT || 6379}`);
    console.warn(`   To fix: Start Redis with: docker run -d -p 6379:6379 --name redis redis:7`);
  }
});

// Graceful shutdown
process.on('SIGTERM', () => {
  connection.quit();
});

module.exports = { connection };
