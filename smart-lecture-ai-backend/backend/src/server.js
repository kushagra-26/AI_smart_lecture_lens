require('dotenv').config();
require('express-async-errors');

const http = require('http');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const connectDB = require('./config/db');
const { initWebSocket } = require('./services/websocketService');

const authRoutes = require('./routes/auth');
const lectureRoutes = require('./routes/lectures');
const quizRoutes = require('./routes/quizzes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();
const server = http.createServer(app);

// ✅ Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ✅ Serve uploaded files (ensures /uploads/ URLs work)
const __dirnameRoot = path.resolve();
app.use('/uploads', express.static(path.join(__dirnameRoot, 'uploads')));

// ✅ Health check routes
app.get('/', (req, res) => res.send('🚀 Smart Lecture AI Backend Running'));
app.get('/api/health', (req, res) => res.json({ ok: true }));

// ✅ API Routes
app.use('/api/auth', authRoutes);
app.use('/api/lectures', lectureRoutes);
app.use('/api/quizzes', quizRoutes);

// ✅ Error handler
app.use(errorHandler);

// ✅ Start Server
const PORT = process.env.PORT || 5000;

// Determine MongoDB URI - if MONGO_URI contains Docker hostname but we're running locally, use localhost
let mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smartlecture';
if (mongoUri.includes('mongo:27017') && process.env.NODE_ENV !== 'production') {
  // Replace Docker hostname with localhost for local development
  mongoUri = mongoUri.replace('mongo:27017', '127.0.0.1:27017');
  console.log('🔄 Using localhost for MongoDB connection (local development mode)');
}

connectDB(mongoUri)
  .then(() => {
    // Initialize WebSocket server
    initWebSocket(server);
    
    // Start HTTP server (WebSocket will be attached to it)
    server.listen(PORT, () => {
      console.log(`✅ Server running on http://localhost:${PORT}`);
      console.log(`✅ WebSocket server ready for real-time updates`);
    });
  })
  .catch((err) => {
    console.error('❌ DB connection failed:', err);
    console.error('💡 Tip: Make sure MongoDB is running on localhost:27017 or set MONGO_URI correctly');
    process.exit(1);
  });
