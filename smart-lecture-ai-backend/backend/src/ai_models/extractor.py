import cv2
from PIL import Image
import imagehash
import pytesseract
from pathlib import Path
import json
import re
import sys
import os

# Configure Tesseract
try:
    pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
except:
    pass


def log(*msg):
    # Log to stderr so stdout only contains JSON
    message = " ".join(str(m) for m in msg)
    print(f"[extractor] {message}", file=sys.stderr, flush=True)


def clean_text(text: str) -> str:
    """
    Clean extracted text while keeping math-related symbols.
    - Keeps digits, letters, punctuation
    - Keeps common math operators: + - * / = < > ^ _ | { } [ ] ( )
    - Keeps some common math symbols: ∫, Σ, √, ∞, π, ±, ×, ÷
    - Collapses excessive spaces but preserves newlines for things like matrices.
    """
    if not text:
        return ""

    # Remove non-printable characters
    text = re.sub(r"[^\x09\x0A\x0D\x20-\x7E\u03A0-\u03C9\u2211\u221A\u221E\u222B]", " ", text)
    # Allowed characters regex (letters, digits, punctuation, math operators & some symbols)
    # You can extend this list if you see other characters being stripped.
    allowed_pattern = r"[^0-9a-zA-Z.,;:!?()\[\]\-+*/=<>^_|{}%±×÷√∞π∑∫\n ]+"
    text = re.sub(allowed_pattern, " ", text)

    # Collapse multiple spaces/tabs, but keep newlines (for multi-line formulas / matrices)
    # 1) Normalize spaces within lines
    lines = text.split("\n")
    cleaned_lines = []
    for line in lines:
        # Replace multiple spaces/tabs with a single space in each line
        line = re.sub(r"[ \t]+", " ", line).strip()
        if line:
            cleaned_lines.append(line)
    cleaned_text = "\n".join(cleaned_lines)

    return cleaned_text.strip()


def extract_text_from_video(video_path, frame_interval=30, hash_diff=5, debug=True):
    """
    Extracts unique slide text with approximate timestamps from video frames.
    Tries to keep math formulas (integrals, matrices, equations) by:
      - Using a slightly better Tesseract config
      - Preserving math symbols in clean_text
    """
    results = []
    video_path = Path(video_path)

    if not video_path.exists():
        log("ERROR: File not found:", video_path)
        return results

    try:
        cap = cv2.VideoCapture(str(video_path))
        if not cap.isOpened():
            log("ERROR: Cannot open video:", video_path)
            return results

        fps = cap.get(cv2.CAP_PROP_FPS)
        if fps <= 0:
            fps = 25
        prev_hash = None
        frame_id = 0

        if debug:
            log("Processing video:", video_path)
            log("FPS:", round(fps, 2))

        # Tesseract config tuned a bit for dense text/math
        # psm 6 = Assume a single uniform block of text
        # oem 3 = Default LSTM engine
        custom_config = r"--oem 3 --psm 6"

        while True:
            ret, frame = cap.read()
            if not ret:
                break

            if frame_id % frame_interval == 0:
                current_time = frame_id / fps
                try:
                    pil_image = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
                    frame_hash = imagehash.phash(pil_image)

                    # Only process visibly different frames (slide changes)
                    if prev_hash is None or abs(frame_hash - prev_hash) > hash_diff:
                        prev_hash = frame_hash

                        # OCR
                        text = pytesseract.image_to_string(pil_image, config=custom_config)
                        cleaned = clean_text(text)

                        # Basic filter to avoid tiny noise
                        if cleaned and len(cleaned) > 10:
                            results.append({
                                "time": round(current_time, 2),
                                "text": cleaned
                            })
                            if debug:
                                log(f"Time: {current_time:7.2f}s | Text: {len(cleaned)} chars")

                except Exception as e:
                    if debug:
                        log(f"Error processing frame {frame_id}: {str(e)}")

            frame_id += 1

        cap.release()
        if debug:
            log(f"Extraction completed. Found {len(results)} text slides.")

        return results

    except Exception as e:
        log("ERROR during video processing:", str(e))
        return results


if __name__ == "__main__":
    if len(sys.argv) < 2:
        # OUTPUT ONLY JSON TO STDOUT
        print(json.dumps({"error": "Usage: python extractor.py <path_to_video>"}))
        sys.exit(1)

    video_path = sys.argv[1]
    try:
        data = extract_text_from_video(video_path, frame_interval=20)
        # OUTPUT ONLY JSON TO STDOUT
        print(json.dumps(data, ensure_ascii=False))
    except Exception as e:
        # OUTPUT ONLY JSON TO STDOUT
        print(json.dumps({"error": str(e)}))
