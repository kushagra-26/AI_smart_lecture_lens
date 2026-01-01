"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiService } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  ArrowLeft,
  FileText,
  Brain,
  ExternalLink,
  Clock,
  BookOpen,
  Presentation,
  Download,
  Loader2,
  AudioLines,
  Video as VideoIcon,
  AlertCircle,
  CheckCircle2,
  Play,
  Sparkles,
  Radio,
} from "lucide-react";

interface Lecture {
  _id: string;
  id?: string;
  title: string;
  description?: string;
  status:
    | "uploaded"
    | "queued"
    | "processing"
    | "extracting"
    | "cleaning"
    | "summarizing"
    | "completed"
    | "error";
  progress?: string;
  videoUrl?: string;
  audioUrl?: string;
  pptUrl?: string;
  youtubeUrl?: string;
  summary?: {
    local?: string;
    ai?: string;
    merged?: string;
  };
  transcript?: Array<{
    start: number;
    end: number;
    text: string;
  }>;
  processingResults?: {
    voiceText?: string;
    slidesData?: Array<any>;
    cleanText?: string;
  };
  teacher?: {
    name: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
}

export default function LectureViewerPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const store = useAppStore() as any;
  const user = store?.user;

  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("summary");

  // Fetch lecture from backend
  useEffect(() => {
    const fetchLecture = async () => {
      if (!id) {
        setError("No lecture ID provided");
        setLoading(false);
        return;
      }

      try {
        console.log("📡 Fetching lecture:", id);
        const data = await apiService.getLecture(id);
        if (data.summary && data.summary.summary) {
          data.summary = data.summary.summary;
        }
        setLecture(data);
        setError(null);
      } catch (err: any) {
        console.error("❌ Failed to fetch lecture:", err);
        setError(err.message || "Failed to load lecture details");
      } finally {
        setLoading(false);
      }
    };

    fetchLecture();

    // Poll for updates if lecture is still processing
    const interval = setInterval(async () => {
      const currentLecture = lecture;
      if (
        currentLecture &&
        (currentLecture.status === "processing" ||
          currentLecture.status === "queued" ||
          currentLecture.status === "summarizing")
      ) {
        try {
          const data = await apiService.getLecture(id);
          setLecture(data);
        } catch (err) {
          // Silently fail polling
        }
      }
    }, 5000); // Poll every 5 seconds

    return () => clearInterval(interval);
  }, [id]);

  // Separate effect to refetch when status changes
  useEffect(() => {
    if (!lecture || !id) return;

    const shouldPoll =
      lecture.status === "processing" ||
      lecture.status === "queued" ||
      lecture.status === "summarizing";
    if (!shouldPoll) return;

    const interval = setInterval(async () => {
      try {
        const data = await apiService.getLecture(id);
        setLecture(data);
      } catch (err) {
        // Silently fail polling
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [id, lecture?.status]);

  // Helper: get YouTube video ID
  const getYouTubeId = (url: string) => {
    const match = url?.match(
      /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/
    );
    return match ? match[1] : null;
  };

  const getStatusConfig = (status: string) => {
    switch (status) {
      case "completed":
        return { color: "bg-green-500", text: "Completed", icon: CheckCircle2 };
      case "processing":
      case "extracting":
      case "cleaning":
      case "summarizing":
        return { color: "bg-blue-500", text: "Processing", icon: Loader2 };
      case "queued":
        return { color: "bg-yellow-500", text: "Queued", icon: Clock };
      case "error":
        return { color: "bg-red-500", text: "Error", icon: AlertCircle };
      default:
        return { color: "bg-gray-500", text: "Uploaded", icon: FileText };
    }
  };

  const getProgressValue = (status: string) => {
    switch (status) {
      case "completed":
        return 100;
      case "summarizing":
        return 80;
      case "cleaning":
        return 60;
      case "extracting":
        return 40;
      case "processing":
        return 20;
      case "queued":
        return 10;
      default:
        return 0;
    }
  };

  const videoId = lecture?.youtubeUrl ? getYouTubeId(lecture.youtubeUrl) : null;
  const statusConfig = getStatusConfig(lecture?.status || "uploaded");
  const StatusIcon = statusConfig.icon;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-96 p-8">
        <Loader2 className="h-12 w-12 animate-spin text-blue-600 mb-4" />
        <p className="text-lg font-medium text-gray-900 mb-2">
          Loading Lecture
        </p>
        <p className="text-gray-600 text-center max-w-md">
          Fetching lecture details and media content...
        </p>
      </div>
    );
  }

  if (error || !lecture) {
    return (
      <div className="space-y-6 p-6">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            onClick={() => router.push("/dashboard/lectures")}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Lectures
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900">
              Lecture Not Found
            </h1>
          </div>
        </div>

        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {error || "The requested lecture could not be found."}
          </AlertDescription>
        </Alert>

        <div className="flex gap-4">
          <Button onClick={() => router.push("/dashboard/lectures")}>
            Browse All Lectures
          </Button>
          <Button variant="outline" onClick={() => window.location.reload()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/dashboard/lectures")}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push(`/dashboard/lectures/${id}/live`)}
          >
            <Radio className="h-4 w-4 mr-1" />
            Live Status
          </Button>
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-3xl font-bold text-gray-900 truncate">
            {lecture.title}
          </h1>
          {lecture.description && (
            <p className="text-gray-600 mt-1 line-clamp-2">
              {lecture.description}
            </p>
          )}
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <span className="text-sm text-gray-500">
              Uploaded on {new Date(lecture.createdAt).toLocaleDateString()}
            </span>
            {lecture.pptUrl && (
              <Badge variant="secondary" className="text-xs">
                <Presentation className="h-3 w-3 mr-1" />
                Slides Available
              </Badge>
            )}
            {lecture.youtubeUrl && (
              <Badge variant="secondary" className="text-xs">
                <VideoIcon className="h-3 w-3 mr-1" />
                YouTube
              </Badge>
            )}
          </div>
        </div>
        <Badge variant="outline" className="flex items-center gap-1">
          <div className={`w-2 h-2 rounded-full ${statusConfig.color}`} />
          <StatusIcon className="h-3 w-3" />
          {statusConfig.text}
        </Badge>
      </div>

      {/* Media & Info Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Media Player - Main Content */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2">
                <Play className="h-5 w-5 text-blue-600" />
                Lecture Media
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {videoId ? (
                <div className="relative">
                  <iframe
                    src={`https://www.youtube.com/embed/${videoId}?rel=0`}
                    title={lecture.title}
                    className="w-full h-[400px] rounded-t-lg"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                  <div className="absolute top-4 right-4">
                    <Badge
                      variant="secondary"
                      className="bg-red-600 text-white"
                    >
                      YouTube
                    </Badge>
                  </div>
                </div>
              ) : lecture.videoUrl ? (
                <div className="relative">
                  <video
                    src={getFullMediaUrl(lecture.videoUrl)}
                    controls
                    className="w-full h-[400px] rounded-t-lg bg-black"
                  />
                  <div className="absolute top-4 right-4">
                    <Badge
                      variant="secondary"
                      className="bg-blue-600 text-white"
                    >
                      Video
                    </Badge>
                  </div>
                </div>
              ) : lecture.audioUrl ? (
                <div className="flex flex-col items-center py-10 bg-gradient-to-br from-blue-50 to-indigo-100 rounded-t-lg">
                  <AudioLines className="h-16 w-16 mb-4 text-blue-600" />
                  <div className="w-4/5 max-w-md">
                    <audio controls className="w-full">
                      <source src={getFullMediaUrl(lecture.audioUrl)} />
                      Your browser does not support the audio element.
                    </audio>
                  </div>
                  <Badge
                    variant="secondary"
                    className="mt-4 bg-green-600 text-white"
                  >
                    Audio
                  </Badge>
                </div>
              ) : (
                <div className="aspect-video bg-gradient-to-br from-gray-100 to-gray-200 flex flex-col items-center justify-center rounded-t-lg">
                  <VideoIcon className="h-16 w-16 text-gray-400 mb-4" />
                  <p className="text-gray-500 text-lg">No media available</p>
                  <p className="text-gray-400 text-sm mt-2">
                    Upload a video, audio, or add a YouTube URL
                  </p>
                </div>
              )}

              {/* Progress Bar */}
              <div className="p-4 border-t">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium">
                    Processing Progress
                  </span>
                  <span className="text-sm text-gray-600">
                    {lecture.progress || statusConfig.text}
                  </span>
                </div>
                <Progress
                  value={getProgressValue(lecture.status)}
                  className="h-2 bg-gray-200"
                />
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>Uploaded</span>
                  <span>Processing</span>
                  <span>Completed</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar - Info & Actions */}
        <div className="space-y-4">
          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-600" />
                Quick Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                className="w-full justify-start"
                onClick={() =>
                  router.push(`/dashboard/summaries?lecture=${lecture._id}`)
                }
                disabled={lecture.status !== "completed"}
              >
                <FileText className="mr-2 h-4 w-4" />
                View Summary
                {lecture.status !== "completed" && (
                  <Badge variant="secondary" className="ml-2 text-xs">
                    Soon
                  </Badge>
                )}
              </Button>

              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() =>
                  router.push(`/dashboard/quizzes?lecture=${lecture._id}`)
                }
                disabled={lecture.status !== "completed"}
              >
                <Brain className="mr-2 h-4 w-4" />
                Take Quiz
                {lecture.status !== "completed" && (
                  <Badge variant="secondary" className="ml-2 text-xs">
                    Soon
                  </Badge>
                )}
              </Button>

              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={async () => {
                  try {
                    const result = await apiService.generateQuiz(lecture._id);
                    if (result.success) {
                      router.push(`/dashboard/quizzes?lecture=${lecture._id}`);
                    } else {
                      alert(result.message || "Failed to generate quiz");
                    }
                  } catch (e: any) {
                    const errorMsg =
                      e.response?.data?.message ||
                      e.message ||
                      "Failed to generate quiz";
                    alert(errorMsg);
                  }
                }}
              >
                <Sparkles className="mr-2 h-4 w-4" />
                Generate Quiz
              </Button>

              {lecture.pptUrl && (
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() =>
                    window.open(getFullMediaUrl(lecture.pptUrl), "_blank")
                  }
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download Slides
                </Button>
              )}

              {lecture.youtubeUrl && (
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => window.open(lecture.youtubeUrl, "_blank")}
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open in YouTube
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Lecture Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-4 w-4 text-gray-600" />
                Lecture Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-gray-600 font-medium">Teacher:</span>
                <span className="text-right">
                  {lecture.teacher?.name || user?.name || "N/A"}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-gray-600 font-medium">Status:</span>
                <Badge
                  variant="outline"
                  className={statusConfig.color.replace("bg-", "text-")}
                >
                  {statusConfig.text}
                </Badge>
              </div>
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-gray-600 font-medium">Uploaded:</span>
                <span>{new Date(lecture.createdAt).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-gray-600 font-medium">Last Updated:</span>
                <span>{new Date(lecture.updatedAt).toLocaleDateString()}</span>
              </div>
              {lecture.processingResults && (
                <div className="flex justify-between items-center py-2">
                  <span className="text-gray-600 font-medium">Content:</span>
                  <div className="text-right text-xs">
                    <div>
                      Voice: {lecture.processingResults.voiceText?.length || 0}{" "}
                      chars
                    </div>
                    <div>
                      Slides:{" "}
                      {lecture.processingResults.slidesData?.length || 0} items
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Content Tabs */}
      <Card>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <CardHeader className="pb-4">
            <TabsList
              className={`grid w-full ${
                lecture.pptUrl ? "grid-cols-3" : "grid-cols-2"
              }`}
            >
              <TabsTrigger value="summary" className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                Summary
              </TabsTrigger>
              <TabsTrigger
                value="transcript"
                className="flex items-center gap-2"
              >
                <FileText className="h-4 w-4" />
                Transcript
              </TabsTrigger>
              {lecture.pptUrl && (
                <TabsTrigger value="slides" className="flex items-center gap-2">
                  <Presentation className="h-4 w-4" />
                  Slides
                </TabsTrigger>
              )}
            </TabsList>
          </CardHeader>

          <CardContent>
            {/* Summary Tab */}
            <TabsContent value="summary" className="space-y-4">
              {lecture.summary &&
              (lecture.summary.merged ||
                lecture.summary.local ||
                lecture.summary.ai) ? (
                <div className="space-y-6">
                  {lecture.summary.merged && (
                    <div>
                      <h3 className="text-lg font-semibold mb-3 text-gray-900">
                        Combined Summary
                      </h3>
                      <div className="prose max-w-none bg-blue-50 p-4 rounded-lg border border-blue-200">
                        <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                          {lecture.summary.merged}
                        </p>
                      </div>
                    </div>
                  )}

                  {lecture.summary.local && (
                    <div>
                      <h3 className="text-lg font-semibold mb-3 text-gray-900">
                        Local Model Summary
                      </h3>
                      <div className="prose max-w-none bg-gray-50 p-4 rounded-lg border">
                        <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                          {lecture.summary.local}
                        </p>
                      </div>
                    </div>
                  )}

                  {lecture.summary.ai && (
                    <div>
                      <h3 className="text-lg font-semibold mb-3 text-gray-900">
                        AI Summary
                      </h3>
                      <div className="prose max-w-none bg-green-50 p-4 rounded-lg border border-green-200">
                        <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                          {lecture.summary.ai}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8">
                  <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">
                    {lecture.status === "completed"
                      ? "No summary generated yet."
                      : "Summary will be available after processing completes."}
                  </p>
                  {lecture.status === "completed" && (
                    <Button
                      className="mt-4"
                      onClick={() =>
                        router.push(
                          `/dashboard/summaries?lecture=${lecture._id}`
                        )
                      }
                    >
                      Generate Summary
                    </Button>
                  )}
                </div>
              )}
            </TabsContent>

            {/* Transcript Tab */}
            <TabsContent value="transcript" className="space-y-4">
              {lecture.transcript?.length ? (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {lecture.transcript.map((line, index) => (
                    <div
                      key={index}
                      className="flex gap-4 p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                      <Badge variant="outline" className="shrink-0 h-fit">
                        {Math.floor(line.start)}s
                      </Badge>
                      <p className="text-sm text-gray-700 leading-relaxed flex-1">
                        {line.text}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">
                    {lecture.status === "completed"
                      ? "No transcript available."
                      : "Transcript will be available after processing completes."}
                  </p>
                </div>
              )}
            </TabsContent>

            {/* Slides Tab */}
            {lecture.pptUrl && (
              <TabsContent value="slides" className="text-center py-8">
                <Presentation className="h-16 w-16 text-blue-600 mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">
                  Presentation Slides
                </h3>
                <p className="text-gray-600 mb-6 max-w-md mx-auto">
                  Download or view the uploaded presentation slides for this
                  lecture.
                </p>
                <div className="flex justify-center gap-3">
                  <Button
                    onClick={() =>
                      window.open(getFullMediaUrl(lecture.pptUrl), "_blank")
                    }
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Download Slides
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      window.open(getFullMediaUrl(lecture.pptUrl), "_blank")
                    }
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    View Online
                  </Button>
                </div>
              </TabsContent>
            )}
          </CardContent>
        </Tabs>
      </Card>
    </div>
  );
}

// Helper function for media URLs
function getFullMediaUrl(path?: string): string {
  if (!path) return "";
  const base =
    process.env.NEXT_PUBLIC_API_BASE?.replace("/api", "") ||
    "http://localhost:5000";
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

// RefreshCw component for the error state
function RefreshCw(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}
