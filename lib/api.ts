// 📁 src/lib/api.ts
import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

// Log API URL on module load (for debugging)
if (typeof window !== 'undefined') {
  console.log("🌐 API URL configured:", API_URL);
}

export const apiService = {
  // 🔹 AUTH
  async login(email: string, password: string) {
    try {
      console.log("📤 Sending login request to:", `${API_URL}/auth/login`);
      const res = await axios.post(`${API_URL}/auth/login`, {
        email,
        password,
      });
      console.log("✅ Login response:", res.data);
      return res.data;
    } catch (error: any) {
      console.error("❌ Login error details:", {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        message: error.message,
      });
      // Re-throw with better error message
      const errorMessage =
        error.response?.data?.message || error.message || "Login failed";
      const customError = new Error(errorMessage);
      (customError as any).response = error.response;
      throw customError;
    }
  },

  async signup(name: string, email: string, password: string) {
    const res = await axios.post(`${API_URL}/auth/register`, {
      name,
      email,
      password,
    });
    return res.data;
  },

  async getProfile() {
    const token = localStorage.getItem("token");
    const res = await axios.get(`${API_URL}/auth/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  },

  // 🔹 LECTURES
  async getLectures() {
    const token = localStorage.getItem("token");
    const res = await axios.get(`${API_URL}/lectures`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  },

  async getLecture(id: string) {
    const token = localStorage.getItem("token");
    const res = await axios.get(`${API_URL}/lectures/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  },

  async getLectureSummary(id: string) {
    try {
      const token = localStorage.getItem("token");
      const url = `${API_URL}/lectures/${id}/summary`;
      console.log("📤 Fetching lecture summary:", {
        url,
        id,
        hasToken: !!token,
        apiUrl: API_URL,
      });
      
      const res = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 10000, // 10 second timeout
      });
      console.log("✅ Summary response:", res.data);
      return res.data;
    } catch (error: any) {
      console.error("❌ Get lecture summary error:", {
        url: `${API_URL}/lectures/${id}/summary`,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        message: error.message,
        code: error.code,
        isNetworkError: error.code === 'ERR_NETWORK' || error.message === 'Network Error',
      });
      
      // Check if it's a network error (backend not reachable)
      if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
        console.error("💡 Network Error - Backend may not be running. Check:");
        console.error("   1. Is backend running on http://localhost:5000?");
        console.error("   2. Test: http://localhost:5000/api/health");
        console.error("   3. Check CORS settings in backend");
      }
      
      // Re-throw with better error message
      const errorMessage =
        error.response?.data?.error || 
        error.response?.data?.message || 
        (error.code === 'ERR_NETWORK' ? "Cannot connect to backend server. Is it running?" : error.message) ||
        "Failed to fetch summary";
      const customError = new Error(errorMessage);
      (customError as any).response = error.response;
      throw customError;
    }
  },

  async processLecture(id: string) {
    const token = localStorage.getItem("token");
    const res = await axios.post(
      `${API_URL}/lectures/${id}/process`,
      {},
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    return res.data;
  },

  async uploadLecture(payload: {
    title: string;
    description?: string;
    youtubeUrl?: string;
    audioUrl?: string;
    videoFile?: File | null;
    audioFile?: File | null;
    pptFile?: File | null;
  }) {
    const token = localStorage.getItem("token");
    const form = new FormData();

    form.append("title", payload.title);
    if (payload.description) form.append("description", payload.description);
    if (payload.youtubeUrl) form.append("youtubeUrl", payload.youtubeUrl);
    if (payload.audioUrl) form.append("audioUrl", payload.audioUrl);
    if (payload.videoFile) form.append("video", payload.videoFile);
    if (payload.audioFile) form.append("audio", payload.audioFile);
    if (payload.pptFile) form.append("ppt", payload.pptFile);

    const res = await axios.post(`${API_URL}/lectures/upload`, form, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "multipart/form-data",
      },
    });
    return res.data;
  },

  // 🔹 QUIZZES
  async getLectureQuizzes(lectureId: string) {
    const token = localStorage.getItem("token");
    const res = await axios.get(`${API_URL}/quizzes/${lectureId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  },

  async generateQuiz(lectureId: string) {
    const token = localStorage.getItem("token");
    const res = await axios.post(
      `${API_URL}/quizzes/generate`,
      { lectureId },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return res.data;
  },

  async submitQuiz(quizId: string, answers: number[]) {
    const token = localStorage.getItem("token");
    const res = await axios.post(
      `${API_URL}/quizzes/${quizId}/submit`,
      { answers },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return res.data;
  },
};
