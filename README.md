# Smart Lecture AI Lens

Complete full-stack application for processing lecture media with AI-powered summarization and real-time status updates.

## 🚀 Quick Start

### Backend Setup

1. **Navigate to backend:**
```bash
cd smart-lecture-ai-backend/backend
```

2. **Install dependencies:**
```bash
npm install
```

3. **Configure environment:**
```bash
cp .env.example .env
# Edit .env and add your COHERE_API_KEY
```

4. **Start MongoDB and Redis:**
```bash
# MongoDB
docker run -d -p 27017:27017 --name mongo mongo:6

# Redis
docker run -d -p 6379:6379 --name redis redis:7
```

5. **Start backend server (Terminal 1):**
```bash
npm run dev
```

6. **Start worker (Terminal 2):**
```bash
npm run worker
```

### Frontend Setup

1. **Install dependencies:**
```bash
npm install
```

2. **Configure environment:**
Create `.env.local`:
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_WS_URL=http://localhost:5000
```

3. **Start frontend:**
```bash
npm run dev
```

4. **Open browser:**
Navigate to `http://localhost:3000`

## 📋 Features

- ✅ Upload lectures (video/audio/PPT/YouTube)
- ✅ Real-time processing status via WebSocket
- ✅ AI-powered summarization with Cohere
- ✅ Transcript extraction
- ✅ Slide/frame extraction
- ✅ Custom summarization prompts
- ✅ Progress tracking for each processing step

## 🔧 Architecture

### Backend
- **Express.js** - REST API
- **Socket.io** - Real-time WebSocket updates
- **BullMQ + Redis** - Job queue for background processing
- **MongoDB** - Data storage
- **Cohere API** - AI summarization

### Frontend
- **Next.js 15** - React framework
- **Socket.io Client** - WebSocket connection
- **Zustand** - State management
- **Tailwind CSS** - Styling

## 📡 Real-time Updates

The system uses WebSocket for real-time status updates:

1. Frontend connects to WebSocket server
2. Joins lecture-specific room
3. Receives status updates:
   - "Transcribing..."
   - "Extracting frames..."
   - "Cleaning text..."
   - "Summarizing..."
   - "Completed"

## 🔑 API Keys Required

- **Cohere API Key**: Get from [Cohere Dashboard](https://dashboard.cohere.com/api-keys)
  - Used for AI summarization
  - Model: `command-a-03-2025`

## 📝 Processing Steps

1. **Upload**: Lecture uploaded via `/api/lectures/upload`
2. **Queue**: Added to BullMQ queue
3. **Transcribe**: Audio/video → text
4. **Extract**: Slides/frames from media
5. **Clean**: Merge and clean text
6. **Summarize**: Cohere API generates summary
7. **Complete**: All data saved to MongoDB

## 🎯 Usage

### Upload a Lecture

```javascript
const formData = new FormData();
formData.append('title', 'Introduction to AI');
formData.append('video', videoFile);
formData.append('summaryPrompt', 'Summarize focusing on key concepts...');

await apiService.uploadLecture({
  title: 'Introduction to AI',
  videoFile: file,
  summaryPrompt: 'Custom prompt...'
});
```

### View Real-time Status

Navigate to `/dashboard/lectures/[id]/live` to see:
- Current processing step
- Progress bar
- Real-time status updates
- Transcript, slides, and summary as they become available

### Custom Summarization

Provide a custom prompt when uploading or reprocessing:

```javascript
// Custom prompt example
const prompt = "Create a detailed summary highlighting:
1. Main concepts
2. Key examples
3. Important formulas
4. Practical applications";
```

## 🐛 Troubleshooting

**Backend not starting:**
- Check MongoDB: `docker ps | grep mongo`
- Check Redis: `docker ps | grep redis`
- Verify `.env` configuration

**Worker not processing:**
- Ensure worker is running: `npm run worker`
- Check Redis connection
- Review worker logs

**WebSocket not connecting:**
- Verify `NEXT_PUBLIC_WS_URL` in frontend `.env.local`
- Check CORS settings in backend
- Review browser console for errors

**Cohere API errors:**
- Verify API key is correct
- Check API quota/credits
- Review rate limits

## 📚 Documentation

- Backend API: See `smart-lecture-ai-backend/backend/README.md`
- Frontend: See component documentation in code

## 🛠 Development

### Backend
```bash
cd smart-lecture-ai-backend/backend
npm run dev      # Start server with nodemon
npm run worker   # Start worker process
```

### Frontend
```bash
npm run dev      # Start Next.js dev server
npm run build    # Build for production
```

## 📄 License

****
