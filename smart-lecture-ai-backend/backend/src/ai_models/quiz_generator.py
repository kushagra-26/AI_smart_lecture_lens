# videos/utils/quiz_generator.py
from transformers import pipeline
import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))
MODEL_PATH = os.path.join(BASE_DIR, "models", "quiz_model")

def generate_quiz(text, summary):
    """
    Generates quiz questions from transcript or summary text.
    """
    try:
        print("🧠 Generating quiz using model at:", MODEL_PATH)

        quiz_generator = pipeline(
            "text2text-generation",
            model=MODEL_PATH,
            tokenizer=MODEL_PATH,
        )

        prompt = f"Generate 5 short quiz questions from the following lecture summary:\n\n{summary}"
        result = quiz_generator(prompt, max_length=512, num_return_sequences=1)
        quiz_text = result[0]["generated_text"]

        # Convert simple text output into list format
        quiz_list = [q.strip() for q in quiz_text.split("\n") if q.strip()]
        return quiz_list[:5]
    except Exception as e:
        print("❌ Quiz generation failed:", e)
        return ["Error generating quiz"]
import json
import sys
import torch
import re
from transformers import T5Tokenizer, T5ForConditionalGeneration

# Model path
MODEL_PATH = "D:\codes\ai_lecture_analyzer\Ai_Lecture_lens\smart-lecture-ai-backend\backend\src\ai_models\true_quiz_generator"

# Load once
tokenizer = T5Tokenizer.from_pretrained(MODEL_PATH)
model = T5ForConditionalGeneration.from_pretrained(MODEL_PATH, low_cpu_mem_usage=True)
device = "cuda" if torch.cuda.is_available() else "cpu"
model = model.to(device)
model.eval()


def parse_quiz_output(text):
    """Parse Q&A pairs robustly"""
    questions, answers = [], []
    pattern = r"(?:Q[:\.]?\s*(.*?)\s*A[:\.]?\s*(.*?))(?:\n|$)"
    matches = re.findall(pattern, text, flags=re.IGNORECASE | re.DOTALL)

    for q, a in matches:
        q, a = q.strip(), a.strip()
        if len(q) > 10 and len(a) > 2:
            if not q.endswith("?"):
                q += "?"
            questions.append(q)
            answers.append(a)
    return {"questions": questions, "answers": answers}


def generate_quiz(context, num_questions=5):
    """Generate quiz questions from given text"""
    prompt = f"""Generate {num_questions} quiz questions with answers from this text:

{context}

Q:"""

    inputs = tokenizer(prompt, return_tensors="pt", truncation=True, max_length=512).to(device)

    with torch.no_grad():
        outputs = model.generate(
            **inputs,
            max_new_tokens=150,
            do_sample=True,
            temperature=0.9,
            top_p=0.95,
            num_beams=3,
            repetition_penalty=1.1,
            no_repeat_ngram_size=2,
        )

    text_out = tokenizer.decode(outputs[0], skip_special_tokens=True)
    parsed = parse_quiz_output(text_out)

    # Limit to requested number
    questions = parsed["questions"][:num_questions]
    answers = parsed["answers"][:num_questions]

    return {"questions": questions, "answers": answers}


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No text provided"}))
        sys.exit(1)

    context = sys.argv[1]
    quiz = generate_quiz(context, 5)
    print(json.dumps(quiz))
