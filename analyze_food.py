"""
NutriAI — Standalone Indian Food Calorie & Nutrient Vision Analyzer
Powered by Google Gemini Vision API
"""

import sys
import os
import json
import base64
import urllib.request
import urllib.error

# Configured Gemini API key
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

# Model cascade (tried in order)
CANDIDATE_MODELS = [
    "gemini-flash-lite-latest",
    "gemini-3.8-flash",
    "gemini-flash-latest",
]

INDIAN_FOOD_VISION_PROMPT = """You are an expert AI food vision and nutrition specialist with deep knowledge of Indian dishes (such as Roti, Naan, Paratha, Dal Makhani, Dal Tadka, Paneer Butter Masala, Chole Bhature, Idli, Dosa, Vada, Sambar, Biryani, Pulao, Jeera Rice, Curd Rice, Rajma, Tandoori, Curries) as well as global cuisines.
Analyze this meal image carefully. Identify all items on the plate or thali, estimate portion sizes based on visible plate geometry and depth, and calculate calories, protein, carbs, fat, and fiber (accounting for ghee, butter, and oil preparation).

Return strictly JSON with this structure:
{
  "items": [
    {
      "food_name": "String (e.g. 'Phulka / Roti', 'Dal Makhani', 'Jeera Rice')",
      "estimated_quantity": 2,
      "estimated_unit": "pieces",
      "estimated_grams": 70,
      "estimated_calories": 160,
      "estimated_protein_g": 5.2,
      "estimated_carbs_g": 30.0,
      "estimated_fat_g": 2.1,
      "estimated_fiber_g": 3.0,
      "confidence": 0.95,
      "assumptions": "Visual portion & cooking assumptions (ghee/oil, preparation style)"
    }
  ],
  "analysis_summary": "1-2 sentence overview of plate items and calorie estimate"
}
Return raw JSON only."""


def analyze_image(image_path: str):
    if not os.path.exists(image_path):
        print(f"Error: Image file '{image_path}' not found.")
        sys.exit(1)

    # Read and encode image to base64
    with open(image_path, "rb") as f:
        img_bytes = f.read()
    b64_data = base64.b64encode(img_bytes).decode("utf-8")

    # Determine mime type
    mime_type = "image/jpeg"
    ext = os.path.splitext(image_path)[1].lower()
    if ext in [".png"]:
        mime_type = "image/png"
    elif ext in [".webp"]:
        mime_type = "image/webp"

    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"text": INDIAN_FOOD_VISION_PROMPT},
                    {
                        "inlineData": {
                            "mimeType": mime_type,
                            "data": b64_data,
                        }
                    },
                ],
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
        },
    }
    payload_json = json.dumps(payload).encode("utf-8")

    print(f"Analyzing '{image_path}' with Gemini Vision...")

    last_error = None
    for model in CANDIDATE_MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={GEMINI_API_KEY}"
        req = urllib.request.Request(
            url,
            data=payload_json,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                cleaned = text.strip()
                if cleaned.startswith("```json"):
                    cleaned = cleaned.replace("```json", "").replace("```", "").strip()
                elif cleaned.startswith("```"):
                    cleaned = cleaned.replace("```", "").strip()
                result = json.loads(cleaned)
                print(f"✓ Success with model [{model}]!\n")
                print(json.dumps(result, indent=2))
                return result
        except urllib.error.HTTPError as e:
            err_msg = e.read().decode("utf-8")
            last_error = err_msg
            if e.code in [503, 404, 429]:
                print(f"Model [{model}] returned status {e.code}, trying next model...")
                continue
            else:
                print(f"API Error ({e.code}): {err_msg}")
                sys.exit(1)
        except Exception as e:
            last_error = str(e)
            print(f"Model [{model}] error: {e}, trying next model...")
            continue

    print(f"Failed to analyze image: {last_error}")
    sys.exit(1)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python analyze_food.py <path_to_food_image>")
        print("Example: python analyze_food.py chole_bhature.jpg")
    else:
        analyze_image(sys.argv[1])
