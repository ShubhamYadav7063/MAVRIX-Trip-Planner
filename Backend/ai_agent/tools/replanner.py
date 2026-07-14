import os
import json
from groq import Groq
from dotenv import load_dotenv
from ai_agent.tools.patch_engine import apply_itinerary_patches

load_dotenv(override=True)

client = Groq(
    api_key=os.getenv("GROQ_API_KEY")
)

model_name = "llama-3.3-70b-versatile"

# =====================================
# AI REPLANNER
# =====================================

async def reshuffle_itinerary(

    reason: str,
    current_plan: list,
    location: str = "the destination"

):

    # Inject index to make it easier for LLM to output patches
    plan_with_indices = []
    for i, activity in enumerate(current_plan):
        act_copy = activity.copy()
        act_copy["_index"] = i
        plan_with_indices.append(act_copy)

    prompt = f"""
    You are an expert AI travel replanner.

    A user wants to modify their itinerary.

    REASON FOR CHANGE:
    {reason}

    LOCATION:
    {location}

    CURRENT ITINERARY:
    {json.dumps(plan_with_indices, indent=2)}

    TASK:
    Intelligently UPDATE the CURRENT ITINERARY based on the REASON FOR CHANGE.
    DO NOT regenerate the entire itinerary.
    Instead, output a series of JSON patches that specify exactly which activities to modify, remove, or add.
    
    The CURRENT ITINERARY contains objects that each have an implicitly assigned index in the array (0, 1, 2...).
    Use these indices to target your patches.

    RULES:
    - actionType MUST be one of: "replace", "add", "remove", "move".
    - For "replace", provide the 'activityIndex' and 'newActivity' object (with title, description, time, duration, type, price, location, rating, bookable, coordinates).
    - For "remove", provide only the 'activityIndex'.
    - For "add", provide 'targetDay' (integer 1-7) and 'newActivity' object.
    - For "move", provide 'activityIndex' and 'targetDay' (integer 1-7).
    - If optimizing budget, find expensive activities and 'replace' them with cheaper/free alternatives.
    - Use REAL places in {location}.
    - CRITICAL: If the user just wants to ADD an activity, ONLY output an "add" patch. DO NOT output "remove" patches for existing activities unless the user explicitly asks to remove or replace them.
    - DO NOT generate a completely new itinerary from scratch.

    Return ONLY a valid JSON object with a 'patches' key containing the array of patch operations.

    Format:

    {{
      "patches": [
        {{
          "actionType": "replace",
          "activityIndex": 0,
          "newActivity": {{
            "title": "...",
            "description": "...",
            "time": "...",
            "duration": "...",
            "type": "...",
            "price": 1200,
            "location": "...",
            "rating": 4.5,
            "bookable": true
          }}
        }}
      ]
    }}
    """

    completion = client.chat.completions.create(
        model=model_name,
        messages=[{"role": "user", "content": prompt}],
        temperature=1,
        response_format={"type": "json_object"}
    )

    raw_text = (
        completion.choices[0].message.content
        .replace("```json", "")
        .replace("```", "")
        .strip()
    )

    try:

        parsed_json = json.loads(
            raw_text
        )
        
        patches = parsed_json.get("patches", [])
        
        # Determine num_days from current_plan length (rough estimate, 4 activities per day)
        num_days = max(1, len(current_plan) // 4)
        
        updated_plan = apply_itinerary_patches(current_plan, patches, num_days)
            
        if not isinstance(updated_plan, list):
            updated_plan = []

        normalized = []

        for item in updated_plan:

            normalized.append({

                "time":
                    item.get("time", "10:00 AM"),

                "title":
                    item.get("title", "AI Activity"),

                "description":
                    item.get("description", ""),

                "duration":
                    item.get("duration", "2 hours"),

                "type":
                    item.get("type", "explorer"),

                "price":
                    item.get("price", 1000),

                "location":
                    item.get("location", location),

                "rating":
                    item.get("rating", 4.5),

                "bookable":
                    item.get("bookable", True),

                "coordinates":
                    item.get(
                        "coordinates",
                        [0, 0]
                    ),
                "day":
                    item.get("day")
            })

        updated_plan = normalized

    except Exception:

        updated_plan = current_plan

    return {
        "updated_plan": updated_plan
    }