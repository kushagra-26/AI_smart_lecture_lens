import os
import sys
import json
import tempfile
import subprocess
import whisper

def log(*msg):
    # Safe logging without Unicode emojis
    message = " ".join(str(m) for m in msg)
    print(f"[transcriber] {message}", file=sys.stderr, flush=True)

def extract_audio(video_path):
    """Extract audio track from video file using ffmpeg."""
    temp_dir = tempfile.mkdtemp(prefix="transcriber_")
    audio_path = os.path.join(temp_dir, "audio.wav")
    
    # Use ffmpeg from PATH
    ffmpeg_cmd = "ffmpeg"
    
    cmd = [ffmpeg_cmd, "-y", "-i", video_path, "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1", audio_path]
    
    log("Extracting audio from video...")
    # FIXED: Remove capture_output conflict
    result = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    
    if result.returncode != 0:
        log("FFmpeg error:", result.stderr)
        raise Exception(f"FFmpeg failed with return code {result.returncode}")
    
    if not os.path.exists(audio_path):
        raise Exception("Audio extraction failed - no output file created")
    
    log("Audio extracted successfully")
    return audio_path

def transcribe_locally(audio_path):
    """Use local Whisper model to transcribe."""
    try:
        log("Loading Whisper model...")
        model = whisper.load_model("base")
        log("Transcribing audio...")
        result = model.transcribe(audio_path)
        text = result["text"].strip()
        log(f"Transcription completed: {len(text)} characters")
        return text
    except Exception as e:
        log("Whisper transcription error:", str(e))
        raise

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: python transcriber.py <video_file>"}))
        sys.exit(1)

    video_path = sys.argv[1]
    if not os.path.exists(video_path):
        print(json.dumps({"error": f"File not found: {video_path}"}))
        sys.exit(1)

    try:
        log("Starting transcription process for:", video_path)
        audio_path = extract_audio(video_path)
        text = transcribe_locally(audio_path)
        
        # Clean up temporary files
        try:
            if os.path.exists(audio_path):
                os.remove(audio_path)
                temp_dir = os.path.dirname(audio_path)
                if os.path.exists(temp_dir):
                    os.rmdir(temp_dir)
        except Exception as cleanup_error:
            log("Cleanup warning:", cleanup_error)
            
        # OUTPUT ONLY JSON TO STDOUT
        result = {"text": text, "chunks": 1}
        print(json.dumps(result, ensure_ascii=False))
        
    except Exception as e:
        log("Error during transcription:", str(e))
        # OUTPUT ONLY JSON TO STDOUT
        print(json.dumps({"error": str(e)}))

if __name__ == "__main__":
    main()