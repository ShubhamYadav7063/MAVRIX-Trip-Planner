from fastapi import Request, HTTPException, APIRouter # <-- Import APIRouter
from dotenv import load_dotenv
import os
from groq import Groq
import json
import logging
import math 
from ai_agent.state.itinerary_state import (
            save_itinerary
        )

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

load_dotenv()

# --- Configure Groq ---

def get_client():
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        logger.error("GROQ_API_KEY not found in environment variables.")
        raise ValueError("GROQ_API_KEY not found in environment variables.")
    
    logger.info("Groq client configured successfully.")
    return Groq(api_key=api_key)

try:
    client = get_client()
    logger.info(f"Initialized Groq client")
except Exception as e:
    logger.error(f"Failed to initialize Groq client: {e}")
    raise

# -----------------------------

router = APIRouter() 


@router.post("/api/generate-itinerary")
async def generate_itinerary(request: Request):
    try:
        data = await request.json()
        mood = data.get("mood")
        location = data.get("location")
        # --- Get num_days and budget ---
        num_days = data.get("num_days", 3) 
        budget = data.get("budget") 

        # --- Input Validation ---
        if not mood:
            logger.warning("Request received without 'mood'.")
            raise HTTPException(status_code=400, detail="Mood is required")
        if not location:
            logger.warning("Request received without 'location'.")
            raise HTTPException(status_code=400, detail="Location is required")
        try:
            num_days = int(num_days)
            if not 1 <= num_days <= 7: 
                 raise ValueError("Number of days must be between 1 and 7.")
        except (ValueError, TypeError):
            logger.warning(f"Invalid 'num_days' received: {data.get('num_days')}")
            raise HTTPException(status_code=400, detail="Number of days must be a valid integer between 1 and 7.")

        logger.info(f"Received request: mood='{mood}', location='{location}', num_days={num_days}, budget='{budget}'")

        # --- Calculate desired activity count ---
        min_activities = num_days * 3
        max_activities = num_days * 5
        target_activities = num_days * 4 

        # --- Construct Budget Instruction ---
        budget_instruction = ""
        if budget:
            budget_str = str(budget).lower().strip()
            if budget_str.isdigit():
                 budget_instruction = f"Keep the overall estimated cost for the {num_days}-day trip around {budget_str} INR, balancing free and paid activities."
            elif "low" in budget_str or "cheap" in budget_str or "budget" in budget_str:
                 budget_instruction = f"Focus heavily on free or very low-cost activities suitable for a tight budget over {num_days} days."
            elif "mid" in budget_str or "moderate" in budget_str:
                 budget_instruction = f"Suggest a mix of free, low-cost, and moderately priced activities for a mid-range budget over {num_days} days."
            elif "high" in budget_str or "luxury" in budget_str:
                 budget_instruction = f"Include some high-end or luxury experiences suitable for a generous budget over {num_days} days, but still mix with other options."
            else: 
                 budget_instruction = f"Consider a budget preference described as '{budget}' when suggesting activities for the {num_days}-day trip."
        else:
            budget_instruction = f"Generate a diverse range of activities for {num_days} days without strict budget constraints, including free and paid options."

        # --- Construct the prompt for Gemini ---
        prompt = f"""
        Generate a list of unique and engaging itinerary activities in {location} suitable for someone feeling '{mood}'.
        The itinerary should cover {num_days} days. Generate a total of exactly {target_activities} activities for the entire duration (roughly 3-5 activities per day).
        Distribute the activities logically across morning, afternoon, and evening slots over the {num_days} days.
        {budget_instruction}

        Return ONLY a valid JSON array of exactly {target_activities} objects. Do NOT include ```json markdown formatting or any introductory text.
        Each object in the array MUST have the following keys and value types EXACTLY:
        - "time": string (e.g., "9:00 AM", "2:00 PM", "7:00 PM", appropriate for the activity and time slot)
        - "title": string (max 60 characters)
        - "description": string (max 150 characters)
        - "duration": string (e.g., "1 hour", "2.5 hours")
        - "type": string (choose ONE from: 'wellness', 'food', 'leisure', 'adventure', 'culture', 'nature', 'local', 'mixed', 'social')
        - "price": number (estimated price in INR, considering the budget if specified, use 0 if free)
        - "location": string (specific place or area in {location})
        - "rating": number (estimated rating between 3.5 and 5.0)
        - "bookable": boolean (always set to true for this example)
        - "coordinates": array of two numbers [latitude, longitude] (estimated coordinates for the location, must be valid numbers)

        Ensure activities are varied and specific to {location}. Ensure the total number of activities in the returned JSON array is exactly {target_activities}. Assign appropriate times throughout the {num_days} days.
        Keep responses concise.
Do not generate long descriptions.
        """
        
        # --- Call Groq ---
        logger.info(f"Sending prompt to Groq requesting {target_activities} activities...")
        try:
            completion = client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {"role": "user", "content": prompt}
                ],
                temperature=1,
                max_tokens=8192,
                top_p=0.95,
                response_format={"type": "json_object"}
            )
            response_text = completion.choices[0].message.content
            logger.info("Received response from Groq.")
        except Exception as e:
            logger.error(f"Groq API call failed: {e}")
            raise HTTPException(status_code=500, detail="Groq API call failed.")

        # --- Process the response ---
        if not response_text:
             logger.warning("Groq returned an empty response.")
             raise HTTPException(status_code=500, detail="Groq returned an empty response.")

        try:

            raw_text = response_text.strip()

            # Remove markdown wrappers

            cleaned_text = (
                raw_text
                .replace("```json", "")
                .replace("```", "")
                .strip()
            )

            # Find JSON array safely

            start_index = cleaned_text.find("[")
            end_index = cleaned_text.rfind("]") + 1

            if start_index == -1 or end_index == 0:

                raise ValueError(
                    "No valid JSON array found"
                )

            json_text = cleaned_text[
                start_index:end_index
            ]

            activities = json.loads(
                json_text
            )

            if not isinstance(
                activities,
                list
            ):

                raise ValueError(
                    "Response is not a JSON list"
                )

            activity_count = len(
                activities
            )

            logger.info(
                f"Successfully parsed {activity_count} activities"
            )

        except Exception as parse_error:

            logger.error(
                f"JSON Parse Failed: {parse_error}"
            )

            logger.error(
                f"RAW GROQ RESPONSE:\n{response_text}"
            )

            raise HTTPException(
                status_code=500,
                detail="Failed to parse Groq response as JSON."
            )

        except json.JSONDecodeError:
             logger.error(f"Failed to parse Groq response as JSON. Raw response: {response_text}")
             raise HTTPException(status_code=500, detail="Failed to parse Groq response as JSON.")
        except ValueError as ve:
             logger.error(f"Invalid JSON structure/count received: {ve}. Raw response: {response_text}")
             raise HTTPException(status_code=500, detail=f"Invalid JSON structure/count received: {ve}")


        session_id = data.get("session_id", "demo-user")

        save_itinerary(
            session_id,
            activities,
            location=location,
            budget=budget,
            mood=mood,
            num_days=num_days
        )
        return activities

    except HTTPException as http_exc:
        logger.error(f"HTTP Exception: {http_exc.status_code} - {http_exc.detail}")
        raise http_exc
    except Exception as e:
        logger.exception(f"An unexpected error occurred: {e}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")