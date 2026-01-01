# Smart Lecture AI Backend

Complete Node.js backend for processing lecture media with real-time status updates.

## Features

- 🎥 **Media Processing**: Supports video, audio, and PPT files
- 🧠 **AI Processing Pipeline**:
  1. Transcribing audio/video to text
  2. Extracting slides/frames from video/PPT
  3. Cleaning and merging text data
  4. Summarizing using Cohere API (command-a-03-2025)
- 📡 **Real-time Updates**: WebSocket server for live status updates
- 🔄 **Job Queue**: BullMQ + Redis for background processing
- 💾 **Data Storage**: MongoDB for lecture data

## Prerequisites

- Node.js (LTS version recommended)
- MongoDB (running on localhost:27017 or configure MONGO_URI)
- Redis (running on localhost:6379 or configure REDIS_HOST)
- Cohere API key ([Get one here](https://dashboard.cohere.com/api-keys))
- Python 3.x (for transcription and extraction scripts)

## Installation

1. **Clone and navigate to backend directory:**
```bash
cd smart-lecture-ai-backend/backend
```

2. **Install dependencies:**
```bash
npm install
```

3. **Configure environment variables:**
```bash
cp .env.example .env
```

Edit `.env` and set:
- `COHERE_API_KEY` - Your Cohere API key
- `MONGO_URI` - MongoDB connection string
- `REDIS_HOST` - Redis host (127.0.0.1 for local)
- `JWT_SECRET` - Secret for JWT tokens

## Running the Application

### Start Services

**1. Start MongoDB:**
```bash
# Using Docker (recommended)
docker run -d -p 27017:27017 --name mongo mongo:6

# Or use your local MongoDB installation
```

**2. Start Redis:**
```bash
# Using Docker (recommended)
docker run -d -p 6379:6379 --name redis redis:7

# Or use your local Redis installation
```

### Start Backend Server

**Terminal 1 - Main Server:**
```bash
npm run dev
# or
npm start
```

The server will start on `http://localhost:5000`

**Terminal 2 - Worker (required for processing):**
```bash
npm run worker
```

The worker will:
- Connect to MongoDB and Redis
- Listen for lecture processing jobs
- Process lectures sequentially
- Emit real-time status updates via WebSocket

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/profile` - Get user profile

### Lectures
- `GET /api/lectures` - Get all lectures
- `GET /api/lectures/:id` - Get lecture by ID
- `POST /api/lectures/upload` - Upload new lecture
- `GET /api/lectures/:id/summary` - Get lecture summary
- `POST /api/lectures/:id/process` - Reprocess lecture

### WebSocket
- Connect to `http://localhost:5000`
- Join lecture room: `socket.emit('join-lecture', lectureId)`
- Listen for updates: `socket.on('lecture-status-update', (data) => {...})`

## Processing Pipeline

When a lecture is uploaded:

1. **Queued**: Lecture is added to BullMQ queue
2. **Processing**: Worker picks up the job
3. **Transcribing**: Audio/video is transcribed to text
4. **Extracting**: Slides/frames are extracted
5. **Cleaning**: Text is cleaned and merged
6. **Summarizing**: Cohere API generates summary
7. **Completed**: All data saved to MongoDB

Each step emits a WebSocket update with status and progress message.

## Custom Prompts

You can provide custom prompts for Cohere summarization:

```javascript
// When uploading
POST /api/lectures/upload
{
  "title": "My Lecture",
  "summaryPrompt": "Summarize focusing on key concepts and examples..."
}

// When reprocessing
POST /api/lectures/:id/process
{
  "prompt": "Create a concise summary highlighting main points..."
}
```

## Project Structure

```
backend/
├── src/
│   ├── config/
│   │   └── db.js              # MongoDB connection
│   ├── controllers/
│   │   ├── authController.js  # Authentication
│   │   └── lectureController.js # Lecture CRUD
│   ├── models/
│   │   ├── User.js            # User model
│   │   └── Lecture.js         # Lecture model
│   ├── routes/
│   │   ├── auth.js            # Auth routes
│   │   └── lectures.js        # Lecture routes
│   ├── services/
│   │   ├── aiService.js       # AI processing logic
│   │   └── websocketService.js # WebSocket server
│   ├── queues/
│   │   └── index.js           # Redis/BullMQ setup
│   ├── middlewares/
│   │   └── auth.js            # JWT authentication
│   ├── server.js              # Express server + WebSocket
│   └── worker.js              # BullMQ worker
├── uploads/                   # Uploaded files
├── .env                       # Environment variables
└── package.json
```

## Troubleshooting

**Worker not processing lectures:**
- Check Redis is running: `docker ps | grep redis`
- Check worker logs for errors
- Verify MongoDB connection

**WebSocket not connecting:**
- Check frontend URL in `.env` (FRONTEND_URL)
- Verify CORS settings
- Check browser console for connection errors

**Cohere API errors:**
- Verify `COHERE_API_KEY` is set correctly
- Check API key has sufficient credits
- Review Cohere API rate limits

**Processing stuck:**
- Check worker is running
- Review MongoDB for lecture status
- Check Python scripts are executable

## Development

Enable debug logging:
```bash
DEBUG=* npm run dev
```

Check job queue status:
```bash
# Connect to Redis CLI
redis-cli
> KEYS bull:*
```

## Production Deployment

1. Set `NODE_ENV=production`
2. Use secure `JWT_SECRET`
3. Configure proper MongoDB and Redis connections
4. Set up reverse proxy (nginx) for WebSocket
5. Use process manager (PM2) for server and worker:
```bash
pm2 start src/server.js --name "lecture-api"
pm2 start src/worker.js --name "lecture-worker"
```

## License

MIT
