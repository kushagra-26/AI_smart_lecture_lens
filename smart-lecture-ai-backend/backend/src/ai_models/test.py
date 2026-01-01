import os
import cohere
from dotenv import load_dotenv

load_dotenv()
api_key = os.getenv("COHERE_API_KEY")

if not api_key:
    print("❌ COHERE_API_KEY not found. Please add it to your .env file.")
    exit()

co = cohere.ClientV2(api_key)  # ✅ ClientV2 for v2 API

try:
    response = co.chat(
        model="command-a-03-2025",
        messages=[
            {"role": "user", "content": "Hello! Just testing if the API works."}
        ]
    )

    print("✅ Cohere Chat API working correctly!")
    print("Response:", response.message.content[0].text)

except Exception as e:
    print("❌ Cohere Chat API test failed:", e)
