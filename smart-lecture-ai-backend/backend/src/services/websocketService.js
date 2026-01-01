/**
 * WebSocket Service for Real-time Status Updates
 * 
 * This module manages Socket.io connections and broadcasts status updates
 * to connected clients when lecture processing status changes.
 * 
 * Also subscribes to Redis pub/sub for cross-process updates from the worker.
 */

const { Server } = require('socket.io');

let io = null;
let redisSubscriber = null;

/**
 * Initialize WebSocket server
 * @param {http.Server} httpServer - HTTP server instance
 * @returns {Server} Socket.io server instance
 */
function initWebSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || '*',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    console.log(`✅ WebSocket client connected: ${socket.id}`);

    // Join room for specific lecture updates
    socket.on('join-lecture', (lectureId) => {
      socket.join(`lecture-${lectureId}`);
      console.log(`📡 Client ${socket.id} joined lecture room: ${lectureId}`);
    });

    // Leave lecture room
    socket.on('leave-lecture', (lectureId) => {
      socket.leave(`lecture-${lectureId}`);
      console.log(`📡 Client ${socket.id} left lecture room: ${lectureId}`);
    });

    socket.on('disconnect', () => {
      console.log(`❌ WebSocket client disconnected: ${socket.id}`);
    });
  });

  // Subscribe to Redis pub/sub for worker updates
  try {
    const { connection } = require('../queues');
    redisSubscriber = connection.duplicate();
    redisSubscriber.subscribe('lecture-status-updates');
    
    redisSubscriber.on('message', (channel, message) => {
      try {
        const update = JSON.parse(message);
        // Forward Redis message to WebSocket clients
        if (io) {
          io.to(`lecture-${update.lectureId}`).emit('lecture-status-update', update);
          io.emit('lecture-status-update', update);
          console.log(`📡 Forwarded Redis update to WebSocket: ${update.lectureId} - ${update.status}`);
        }
      } catch (err) {
        console.error('❌ Failed to parse Redis message:', err);
      }
    });
    
    console.log('✅ Redis pub/sub subscribed for worker updates');
  } catch (err) {
    console.warn('⚠️ Redis pub/sub setup failed (worker updates may not work):', err.message);
  }

  console.log('✅ WebSocket server initialized');
  return io;
}

/**
 * Broadcast status update to all clients listening to a specific lecture
 * This works in both server and worker processes:
 * - Server: Emits directly via WebSocket
 * - Worker: Publishes to Redis, server forwards to WebSocket
 * 
 * @param {string} lectureId - Lecture ID
 * @param {string} status - Processing status (e.g., "transcribing", "extracting", "cleaning", "summarizing", "completed")
 * @param {string} progress - Progress message (e.g., "Transcribing audio...")
 * @param {object} data - Additional data to send
 */
function emitStatusUpdate(lectureId, status, progress = null, data = {}) {
  const payload = {
    lectureId,
    status,
    progress,
    timestamp: new Date().toISOString(),
    ...data,
  };

  // If WebSocket server is available (main server process), emit directly
  if (io) {
    io.to(`lecture-${lectureId}`).emit('lecture-status-update', payload);
    io.emit('lecture-status-update', payload);
    console.log(`📡 Emitted WebSocket update for lecture ${lectureId}: ${status}${progress ? ` - ${progress}` : ''}`);
  } else {
    // If in worker process, publish to Redis for server to forward
    try {
      const { connection: redisPub } = require('../queues');
      redisPub.publish('lecture-status-updates', JSON.stringify(payload));
      console.log(`📡 Published Redis update for lecture ${lectureId}: ${status}${progress ? ` - ${progress}` : ''}`);
    } catch (err) {
      console.warn('⚠️ Failed to publish status update:', err.message);
    }
  }
}

/**
 * Get the Socket.io server instance
 * @returns {Server|null} Socket.io server or null if not initialized
 */
function getIO() {
  return io;
}

module.exports = {
  initWebSocket,
  emitStatusUpdate,
  getIO,
};
