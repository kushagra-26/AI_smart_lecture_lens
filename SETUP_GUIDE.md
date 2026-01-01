# Complete Setup Guide - Smart Lecture AI Processing System

## 🎯 Overview

This system processes lecture media (video/audio/PPT) through a complete AI pipeline:
1. **Transcribing** audio/video to text
2. **Extracting** slides/frames
3. **Cleaning** and merging text
4. **Summarizing** using Cohere API (command-a-03-2025)

All steps provide real-time status updates via WebSocket.

## 📋 Prerequisites

- **Node.js** (LTS version, v18+ recommended)
- **MongoDB** (v6+) - running locally or via Docker
- **Redis** (v7+) - running locally or via Docker
- **Cohere API Key** - [Get one here](https://dashboard.cohere.com/api-keys)
- **Python 3.x** - for transcription and extraction scripts (optional if using external service)

## 🚀 Quick Start

### Step 1: Install Dependencies

**Backend:**
```bash
cd smart-lecture-ai-backend/backend
npm install
```

**Frontend:**
```bash
# From project root
npm install
```

### Step 2: Start Services

**MongoDB:**
```bash
docker run -d -p 27017:27017 --name mongo mongo:6
```

**Redis:**
```bash
docker run -d -p 6379:6379 --name redis redis:7
```

### Step 3: Configure Environment

**Backend `.env` file** (`smart-lecture-ai-backend/backend/.env`):
```env
MONGO_URI=mongodb://127.0.0.1:27017/smartlecture
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
PORT=5000
FRONTEND_URL=http://localhost:3000
JWT_SECRET=your-secret-key-change-in-production
COHERE_API_KEY=your-cohere-api-key-here
```

**Frontend `.env.local` file** (project root):
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_WS_URL=http://localhost:5000
```

### Step 4: Start Backend

**Terminal 1 - Main Server:**
```bash
cd smart-lecture-ai-backend/backend
npm run dev
```

**Terminal 2 - Worker (REQUIRED for processing):**
```bash
cd smart-lecture-ai-backend/backend
npm run worker
```

### Step 5: Start Frontend

**Terminal 3:**
```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

## 📡 How It Works

### Processing Flow

1. **Upload**: User uploads lecture via frontend
2. **Queue**: Lecture added to BullMQ queue
3. **Worker Picks Up**: Worker processes job sequentially:
   - **Transcribing**: Audio/video → text (updates status: "transcribing")
   - **Extracting**: Slides/frames extraction (updates status: "extracting")
   - **Cleaning**: Merge and clean text (updates status: "cleaning")
   - **Summarizing**: Cohere API generates summary (updates status: "summarizing")
   - **Completed**: All data saved to MongoDB (updates status: "completed")

### Real-time Updates

- **Worker** publishes status updates to Redis pub/sub
- **Server** subscribes to Redis and forwards to WebSocket clients
- **Frontend** receives updates via Socket.io client
- **UI** updates in real-time showing current step and progress

### WebSocket Events

**Client → Server:**
- `join-lecture` - Join room for specific lecture updates
- `leave-lecture` - Leave lecture room

**Server → Client:**
- `lecture-status-update` - Status update payload:
  ```json
  {
    "lectureId": "lecture_id",
    "status": "transcribing|extracting|cleaning|summarizing|completed",
    "progress": "Transcribing audio...",
    "timestamp": "2025-01-01T12:00:00Z"
  }
  ```

## 🎨 Frontend Usage

### View Live Processing Status

Navigate to: `/dashboard/lectures/[id]/live`

Features:
- Real-time status updates
- Progress bar for each step
- Transcript display (as it becomes available)
- Slides/frames display
- AI summary (when completed)
- Custom prompt input for reprocessing

### Upload with Custom Prompt

```javascript
await apiService.uploadLecture({
  title: "My Lecture",
  videoFile: file,
  summaryPrompt: "Summarize focusing on key concepts and examples..."
});
```

### Reprocess with Custom Prompt

```javascript
await apiService.processLecture(lectureId, "Create a detailed summary...");
```

## 🔧 Architecture

### Backend Components

1. **`src/server.js`** - Express server + WebSocket initialization
2. **`src/worker.js`** - BullMQ worker for background processing
3. **`src/services/aiService.js`** - AI processing pipeline
4. **`src/services/websocketService.js`** - WebSocket server + Redis pub/sub
5. **`src/controllers/lectureController.js`** - API endpoints
6. **`src/queues/index.js`** - Redis/BullMQ configuration

### Frontend Components

1. **`lib/hooks/useWebSocket.ts`** - React hook for WebSocket connection
2. **`app/dashboard/lectures/[id]/live/page.tsx`** - Live status page
3. **`lib/api.ts`** - API service with WebSocket support

## 🐛 Troubleshooting

### Worker Not Processing

**Symptoms:** Lectures stuck in "queued" status

**Solutions:**
1. Check worker is running: `npm run worker`
2. Check Redis connection: `docker ps | grep redis`
3. Check worker logs for errors
4. Verify MongoDB connection in worker logs

### WebSocket Not Connecting

**Symptoms:** No real-time updates, shows "disconnected"

**Solutions:**
1. Check `NEXT_PUBLIC_WS_URL` in frontend `.env.local`
2. Verify backend server is running
3. Check CORS settings in backend
4. Review browser console for connection errors

### Cohere API Errors

**Symptoms:** Summarization fails

**Solutions:**
1. Verify `COHERE_API_KEY` is correct
2. Check API quota/credits at Cohere dashboard
3. Review rate limits
4. Check network connectivity

### Processing Stuck

**Symptoms:** Lecture stuck in "processing" or "transcribing"

**Solutions:**
1. Check worker logs for errors
2. Verify Python scripts are working
3. Check file paths are correct
4. Review MongoDB for lecture status

## 📊 Status Flow

```
uploaded → queued → processing → transcribing → extracting → cleaning → summarizing → completed
                                                              ↓
                                                            error
```

## 🔐 Security Notes

- Change `JWT_SECRET` in production
- Use environment variables for all secrets
- Configure CORS properly for production
- Use HTTPS in production for WebSocket (WSS)

## 📝 API Reference

### Upload Lecture
```http
POST /api/lectures/upload
Content-Type: multipart/form-data

Body:
- title: string (required)
- description?: string
- youtubeUrl?: string
- video?: File
- audio?: File
- ppt?: File
- summaryPrompt?: string (custom Cohere prompt)
```

### Get Lecture Status
```http
GET /api/lectures/:id
Authorization: Bearer <token>
```

### Reprocess Lecture
```http
POST /api/lectures/:id/process
Authorization: Bearer <token>
Body: { prompt?: string }
```

## 🎓 Example Custom Prompts

**Academic Focus:**
```
"Summarize this lecture focusing on:
1. Key theoretical concepts
2. Important formulas and equations
3. Real-world applications
4. Key takeaways"
```

**Concise Summary:**
```
"Create a brief, concise summary highlighting only the main points and conclusions."
```

**Detailed Analysis:**
```
"Provide a comprehensive summary including:
- Main topics covered
- Key concepts explained
- Examples and case studies
- Practical applications
- Summary of important points"
```

## ✅ Testing Checklist

- [ ] MongoDB running and accessible
- [ ] Redis running and accessible
- [ ] Backend server starts successfully
- [ ] Worker starts and connects to Redis
- [ ] WebSocket server initializes
- [ ] Frontend connects to WebSocket
- [ ] Upload lecture works
- [ ] Status updates appear in real-time
- [ ] Transcript appears after transcribing
- [ ] Slides appear after extraction
- [ ] Summary appears after Cohere processing
- [ ] Custom prompts work when reprocessing

## 📚 Additional Resources

- [Cohere API Documentation](https://docs.cohere.com/)
- [BullMQ Documentation](https://docs.bullmq.io/)
- [Socket.io Documentation](https://socket.io/docs/v4/)
- [MongoDB Documentation](https://docs.mongodb.com/)

## 🆘 Support

For issues:
1. Check logs in backend terminal
2. Check logs in worker terminal
3. Check browser console
4. Verify all services are running
5. Review environment variables

---

**Happy Processing! 🚀**
