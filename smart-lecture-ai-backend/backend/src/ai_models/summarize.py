# summarize.py
"""
Gemini-based summarization script
Replaces Flan-T5 with Google's Gemini model (free-tier friendly)
"""

import os
import sys
import re
import nltk
import google.generativeai as genai
from nltk.tokenize import sent_tokenize

# -------------------- Setup --------------------
nltk.download("punkt", quiet=True)

# Load Gemini API key from environment
api_key = os.getenv("GEMINI_API_KEY")
if not api_key:
    print("❌ GEMINI_API_KEY missing in environment", file=sys.stderr)
    sys.exit(1)

# Configure Gemini
genai.configure(api_key=api_key)

# ---- Auto Model Detection ----
def pick_gemini_model():
    """
    Returns first available Gemini model automatically.
    Falls back safely to flash model.
    """
    try:
        models = genai.list_models()
        names = [m.name for m in models if "gemini" in m.name.lower()]
        preferred = [
            "gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash",
            "gemini-2.0-pro", "gemini-1.5-pro"
        ]
        for p in preferred:
            for n in names:
                if p in n.lower():
                    return n
        return names[0] if names else "gemini-1.5-flash"
    except:
        return "gemini-1.5-flash"


# -------------------- Text Preprocessing --------------------
def preprocess_transcript(text: str) -> str:
    """
    Cleans and deduplicates transcript text.
    Removes filler phrases, timestamps, and noise.
    """
    text = re.sub(r"\[?\d+(\.\d+)?[-–]\d+(\.\d+)?s\]?", " ", text)
    text = re.sub(r"\d+(\.\d+)?s", " ", text)
    text = re.sub(
        r"\b(hello everyone|welcome|thank you|subscribe|like and share)\b.*",
        " ",
        text,
        flags=re.I,
    )
    text = re.sub(
        r"\b(activity\s*time|choose an option|comment below|watch the video|follow us|quiz)\b",
        " ",
        text,
        flags=re.I,
    )

    # Remove short or duplicate lines
    lines = [l.strip() for l in text.splitlines() if len(l.strip().split()) > 3]
    seen, filtered = set(), []
    for line in lines:
        if line.lower() not in seen:
            filtered.append(line)
            seen.add(line.lower())

    cleaned_text = " ".join(filtered)
    cleaned_text = re.sub(r"\s+", " ", cleaned_text).strip()
    print(f"[DEBUG] Preprocessed text length: {len(cleaned_text)}", file=sys.stderr)
    return cleaned_text

# -------------------- Video Duration Helper --------------------
def get_duration_minutes(video_path: str) -> float:
    """
    Optional helper — returns video length in minutes if file exists.
    Used to adjust summary size heuristically.
    """
    import cv2
    if not video_path or not os.path.exists(video_path):
        return 10
    cap = cv2.VideoCapture(video_path)
    frames = cap.get(cv2.CAP_PROP_FRAME_COUNT)
    fps = cap.get(cv2.CAP_PROP_FPS)
    cap.release()
    duration = frames / fps / 60 if fps > 0 else 10
    return duration

# -------------------- Chunking Helper --------------------
def chunk_sentences(text: str, max_chars=6000):
    """
    Split long text into smaller chunks for Gemini.
    """
    sentences = sent_tokenize(text)
    chunks, current = [], ""
    for sent in sentences:
        if len(current) + len(sent) < max_chars:
            current += " " + sent
        else:
            chunks.append(current.strip())
            current = sent
    if current:
        chunks.append(current.strip())
    return chunks

# -------------------- Main Summarization --------------------
def summarize_text(text: str, video_path: str = None) -> str:
    """
    Summarizes the given text using Google's Gemini API.
    Automatically handles long inputs by chunking.
    """
    text = preprocess_transcript(text)
    if not text:
        return "No content to summarize."

    # Adjust number of paragraphs based on duration
    duration = get_duration_minutes(video_path)
    if duration < 8:
        para_count = 2
    elif duration < 15:
        para_count = 3
    else:
        para_count = 4

    chunks = chunk_sentences(text)
    summaries = []

    model = genai.GenerativeModel(pick_gemini_model())
  # ✅ free-tier compatible

    for i, chunk in enumerate(chunks):
        if len(chunk.strip()) < 50:
            summaries.append(chunk)
            continue

        prompt = f"""
You are an academic summarizer. Read the following lecture text carefully and produce
a concise, structured summary of approximately {para_count} paragraphs.
Avoid repetition, filler phrases, and unimportant details.

Lecture content:
{chunk}
"""

        try:
            response = model.generate_content(prompt)
            summary_text = response.text.strip()
            print(f"[DEBUG] Chunk {i+1}/{len(chunks)} summarized ({len(summary_text)} chars)", file=sys.stderr)
            summaries.append(summary_text)
        except Exception as e:
            print(f"[ERROR] Gemini summarization failed for chunk {i+1}: {e}", file=sys.stderr)
            summaries.append(chunk)

    # Combine partial summaries
    merged_summary = " ".join(summaries)
    sentences = sent_tokenize(merged_summary)
    per_para = max(1, len(sentences) // para_count)
    structured = "\n\n".join(
        [" ".join(sentences[i:i + per_para]) for i in range(0, len(sentences), per_para)]
    )

    return structured.strip()

# -------------------- CLI Mode --------------------
if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python summarize.py <text_file> [video_path]", file=sys.stderr)
        sys.exit(1)

    text_path = sys.argv[1]
    video_path = sys.argv[2] if len(sys.argv) > 2 else None

    if not os.path.exists(text_path):
        print(f"❌ File not found: {text_path}", file=sys.stderr)
        sys.exit(1)

    with open(text_path, "r", encoding="utf-8") as f:
        input_text = f.read()

    summary = summarize_text(input_text, video_path)
    print(summary)  # Output final summary to stdout
