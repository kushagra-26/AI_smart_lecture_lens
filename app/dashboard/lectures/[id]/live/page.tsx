/**
 * Live Lecture Processing Page
 * 
 * Displays real-time processing status with WebSocket updates
 * Shows transcript, slides, and AI summary as they become available
 */

"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiService } from "@/lib/api";
import { useWebSocket } from "@/lib/hooks/useWebSocket";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  ArrowLeft,
  FileText,
  Brain,
  Loader2,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Presentation,
  Radio,
  Sparkles,
} from "lucide-react";

interface Lecture {
  _id: string;
  title: string;
  description?: string;
  status: string;
  progress?: string;
  transcript?: Array<{ start: number; end: number; text: string }>;
  frames?: Array<any>;
  summary?: {
    local?: string;
    ai?: string;
    merged?: string;
  };
  createdAt: string;
}

export default function LiveLecturePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [customPrompt, setCustomPrompt] = useState("");
  const [showPromptInput, setShowPromptInput] = useState(false);

  // Connect to WebSocket for real-time updates
  const { isConnected, statusUpdate } = useWebSocket(id as string);

  // Fetch lecture data
  useEffect(() => {
    const fetchLecture = async () => {
      if (!id) return;
      try {
        const data = await apiService.getLecture(id as string);
        setLecture(data);
        setError(null);
      } catch (err: any) {
        console.error("Failed to fetch lecture:", err);
        setError(err.message || "Failed to load lecture");
      } finally {
        setLoading(false);
      }
    };

    fetchLecture();
    // Poll for updates every 3 seconds as fallback
    const interval = setInterval(fetchLecture, 3000);
    return () => clearInterval(interval);
  }, [id]);

  // Update lecture when WebSocket status update is received
  useEffect(() => {
    if (statusUpdate && lecture) {
      setLecture((prev) => ({
        ...(prev || {}),
        status: statusUpdate.status,
        progress: statusUpdate.progress || prev?.progress,
      }));
      
      // Refetch full lecture data if status changed significantly
      if (statusUpdate.status === "completed" || statusUpdate.status === "error") {
        setTimeout(() => {
          apiService.getLecture(id as string).then(setLecture).catch(console.error);
        }, 1000);
      }
    }
  }, [statusUpdate, id, lecture]);

  const getStatusConfig = (status: string) => {
    switch (status) {
      case "completed":
        return { color: "bg-green-500", text: "Completed", icon: CheckCircle2 };
      case "transcribing":
        return { color: "bg-blue-500", text: "Transcribing", icon: Radio };
      case "extracting":
        return { color: "bg-purple-500", text: "Extracting", icon: Presentation };
      case "cleaning":
        return { color: "bg-yellow-500", text: "Cleaning", icon: FileText };
      case "summarizing":
        return { color: "bg-indigo-500", text: "Summarizing", icon: Sparkles };
      case "processing":
        return { color: "bg-blue-500", text: "Processing", icon: Loader2 };
      case "queued":
        return { color: "bg-gray-500", text: "Queued", icon: Loader2 };
      case "error":
        return { color: "bg-red-500", text: "Error", icon: AlertCircle };
      default:
        return { color: "bg-gray-500", text: "Uploaded", icon: FileText };
    }
  };

  const getProgressValue = (status: string) => {
    switch (status) {
      case "completed": return 100;
      case "summarizing": return 80;
      case "cleaning": return 60;
      case "extracting": return 40;
      case "transcribing": return 20;
      case "processing": return 10;
      case "queued": return 5;
      default: return 0;
    }
  };

  const handleReprocess = async () => {
    if (!id) return;
    
    // If no custom prompt, use default (empty string will use default in backend)
    const prompt = customPrompt.trim() || undefined;
    
    try {
      await apiService.processLecture(id as string, prompt);
      setShowPromptInput(false);
      setCustomPrompt("");
      // Reset status to show processing started
      setLecture((prev) => prev ? { ...prev, status: "queued" } : null);
    } catch (err: any) {
      alert(`Failed to reprocess: ${err.message}`);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <Loader2 className="h-12 w-12 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error || !lecture) {
    return (
      <div className="space-y-6 p-6">
        <Button variant="outline" onClick={() => router.push("/dashboard/lectures")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error || "Lecture not found"}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const statusConfig = getStatusConfig(lecture.status);
  const StatusIcon = statusConfig.icon;
  const isProcessing = ["queued", "processing", "transcribing", "extracting", "cleaning", "summarizing"].includes(
    lecture.status
  );

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={() => router.push("/dashboard/lectures")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold">{lecture.title}</h1>
            {lecture.description && <p className="text-gray-600 mt-1">{lecture.description}</p>}
          </div>
        </div>
        <Badge variant="outline" className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${statusConfig.color}`} />
          <StatusIcon className={`h-3 w-3 ${isProcessing ? "animate-spin" : ""}`} />
          {lecture.progress || statusConfig.text}
        </Badge>
      </div>

      {/* WebSocket Connection Status */}
      <Alert variant={isConnected ? "default" : "destructive"}>
        <Radio className="h-4 w-4" />
        <AlertDescription>
          {isConnected ? "🟢 Real-time updates connected" : "🔴 Real-time updates disconnected (polling fallback active)"}
        </AlertDescription>
      </Alert>

      {/* Processing Progress */}
      {isProcessing && (
        <Card>
          <CardHeader>
            <CardTitle>Processing Status</CardTitle>
            <CardDescription>{lecture.progress || "Processing lecture..."}</CardDescription>
          </CardHeader>
          <CardContent>
            <Progress value={getProgressValue(lecture.status)} className="h-2" />
            <div className="mt-4 grid grid-cols-4 gap-2 text-sm">
              <div className={`p-2 rounded ${lecture.status === "transcribing" ? "bg-blue-100" : ""}`}>
                Transcribing
              </div>
              <div className={`p-2 rounded ${lecture.status === "extracting" ? "bg-purple-100" : ""}`}>
                Extracting
              </div>
              <div className={`p-2 rounded ${lecture.status === "cleaning" ? "bg-yellow-100" : ""}`}>
                Cleaning
              </div>
              <div className={`p-2 rounded ${lecture.status === "summarizing" ? "bg-indigo-100" : ""}`}>
                Summarizing
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Custom Prompt Input */}
      {showPromptInput && (
        <Card>
          <CardHeader>
            <CardTitle>Custom Summary Prompt</CardTitle>
            <CardDescription>Enter a custom prompt for Cohere summarization</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <textarea
              className="w-full p-2 border rounded"
              rows={3}
              placeholder="e.g., Summarize this lecture focusing on key concepts and examples..."
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
            />
            <div className="flex gap-2">
              <Button onClick={handleReprocess}>Reprocess with Custom Prompt</Button>
              <Button variant="outline" onClick={() => setShowPromptInput(false)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Content Tabs */}
      <Card>
        <Tabs defaultValue="summary" className="w-full">
          <CardHeader>
            <TabsList>
              <TabsTrigger value="summary">
                <BookOpen className="mr-2 h-4 w-4" />
                Summary
              </TabsTrigger>
              <TabsTrigger value="transcript">
                <FileText className="mr-2 h-4 w-4" />
                Transcript
              </TabsTrigger>
              {lecture.frames && lecture.frames.length > 0 && (
                <TabsTrigger value="slides">
                  <Presentation className="mr-2 h-4 w-4" />
                  Slides
                </TabsTrigger>
              )}
            </TabsList>
          </CardHeader>

          <CardContent>
            {/* Summary Tab */}
            <TabsContent value="summary" className="space-y-4">
              {lecture.summary?.ai ? (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-semibold mb-2">AI Summary (Cohere)</h3>
                    <div className="prose max-w-none bg-blue-50 p-4 rounded-lg border">
                      <p className="whitespace-pre-line">{lecture.summary.ai}</p>
                    </div>
                  </div>
                  {lecture.status === "completed" && (
                    <Button onClick={() => setShowPromptInput(true)} variant="outline">
                      <Sparkles className="mr-2 h-4 w-4" />
                      Reprocess with Custom Prompt
                    </Button>
                  )}
                </div>
              ) : (
                <div className="text-center py-8">
                  <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">
                    {isProcessing ? "Summary will be available after processing completes." : "No summary available."}
                  </p>
                </div>
              )}
            </TabsContent>

            {/* Transcript Tab */}
            <TabsContent value="transcript" className="space-y-4">
              {lecture.transcript && lecture.transcript.length > 0 ? (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {lecture.transcript.map((line, index) => (
                    <div key={index} className="flex gap-4 p-3 rounded-lg bg-gray-50">
                      <Badge variant="outline" className="shrink-0">
                        {Math.floor(line.start)}s
                      </Badge>
                      <p className="text-sm flex-1">{line.text}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">
                    {isProcessing ? "Transcript will be available after transcription completes." : "No transcript available."}
                  </p>
                </div>
              )}
            </TabsContent>

            {/* Slides Tab */}
            {lecture.frames && lecture.frames.length > 0 && (
              <TabsContent value="slides" className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {lecture.frames.map((frame, index) => (
                    <Card key={index}>
                      <CardContent className="p-4">
                        <p className="text-sm font-medium mb-2">Slide {index + 1}</p>
                        {frame.text && <p className="text-xs text-gray-600">{frame.text.substring(0, 100)}...</p>}
                        {frame.imageUrl && (
                          <img src={frame.imageUrl} alt={`Slide ${index + 1}`} className="mt-2 rounded" />
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </TabsContent>
            )}
          </CardContent>
        </Tabs>
      </Card>
    </div>
  );
}
