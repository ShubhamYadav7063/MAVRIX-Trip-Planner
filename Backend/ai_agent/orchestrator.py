# Backend/ai_agent/orchestrator.py

import os
import json
import logging
import asyncio
from typing import Dict, Any, Callable
import time
import inspect
import urllib.request
import urllib.parse

from ai_agent.state.pending_actions import (
    save_pending_action,
    get_pending_action
)

LAST_API_CALL = 0

from ai_agent.state.itinerary_state import (
    save_itinerary,
    get_itinerary,
    update_itinerary,
    undo_itinerary,
    redo_itinerary
)

from ai_agent.memory.user_memory import (
    get_user_memory,
    update_user_memory,
    extract_preferences
)

from ai_agent.rag.retriever import (
    retrieve_context
)

from groq import Groq
from dotenv import load_dotenv
from fastapi import HTTPException
from ai_agent.memory.session_memory import (
    add_message,
    format_conversation
)
from ai_agent.tools.replanner import reshuffle_itinerary

# =====================================
# SETUP
# =====================================

load_dotenv(override=True)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("GROQ_API_KEY missing")

client = Groq(api_key=api_key)

# =====================================
# GROQ MODEL
# =====================================

model_name = "llama-3.3-70b-versatile"

# =====================================
# TOOLS
# =====================================

async def get_weather(location: str):
    try:
        # Nominatim geocoding
        url = f"https://nominatim.openstreetmap.org/search?q={urllib.parse.quote(location)}&format=json&limit=1"
        req = urllib.request.Request(url, headers={'User-Agent': 'Team-Mavrix-Travel-Planner'})
        with urllib.request.urlopen(req, timeout=5) as response:
            data = json.loads(response.read().decode())
            if not data:
                return {"location": location, "condition": "Clear", "temperature": 25, "advice": "Enjoy your trip!"}
            lat = data[0]["lat"]
            lon = data[0]["lon"]
            
        # Open-Meteo weather
        weather_url = f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current_weather=true"
        with urllib.request.urlopen(weather_url, timeout=5) as response:
            w_data = json.loads(response.read().decode())
            curr = w_data.get("current_weather", {})
            temp = curr.get("temperature", 25)
            code = curr.get("weathercode", 0)
            
            # Map code
            if code in [0, 1]:
                cond = "Clear"
                advice = "Perfect weather for outdoor sightseeing and walking tours!"
            elif code in [2, 3]:
                cond = "Cloudy"
                advice = "Good weather for sightseeing, maybe carry a light jacket."
            elif code in [45, 48]:
                cond = "Foggy"
                advice = "Drive safely and expect low visibility. Good day for museums."
            elif code in [51, 53, 55, 61, 63, 65, 80, 81, 82]:
                cond = "Rainy"
                advice = "Heavy rain expected. Prefer indoor activities, carry an umbrella!"
            elif code in [71, 73, 75, 77, 85, 86]:
                cond = "Snowy"
                advice = "Snowy weather. Great for winter sports or cozy indoor dining!"
            elif code in [95, 96, 99]:
                cond = "Thunderstorm"
                advice = "Thunderstorm warning! Avoid outdoor activities and stay safe indoors."
            else:
                cond = "Mild"
                advice = "Enjoy your day exploring!"
                
            return {
                "location": location,
                "condition": cond,
                "temperature": temp,
                "advice": advice
            }
    except Exception as e:
        logger.error(f"Error fetching weather for {location}: {e}")
        return {
            "location": location,
            "condition": "Mild",
            "temperature": 24,
            "advice": "Enjoy your day exploring!"
        }


async def optimize_budget(
    current_budget: int,
    reduction_percent: int
):

    reduced_budget = current_budget - (
        current_budget * reduction_percent / 100
    )

    return {
        "original_budget": current_budget,
        "new_budget": reduced_budget,
        "saved": current_budget - reduced_budget
    }


async def undo_itinerary_tool():
    return {"action": "undo"}

async def redo_itinerary_tool():
    return {"action": "redo"}


TOOLS: Dict[str, Callable] = {
    "getWeather": get_weather,
    "optimizeBudget": optimize_budget,
    "reshuffleItinerary": reshuffle_itinerary,
    "undoItinerary": undo_itinerary_tool,
    "redoItinerary": redo_itinerary_tool,
}

# =====================================
# SYSTEM PROMPT
# =====================================

SYSTEM_PROMPT = """
You are MAVRIX AI Travel Copilot.

Your job:
- Help users travel smarter and optimize their trips
- Modify itineraries based on user requests (partial updates like move, add, remove, replace activities, change budget, adjust days)
- Suggest alternatives and react dynamically (e.g., suggest indoor activities if weather is rainy or thunderstorm)
- Support group travel preferences (preferences per traveler like vegan food, adventure, relaxing)
- Provide travel insights, weather-aware tips, cost breakdown per day, and transportation suggestions between activities

ALWAYS return valid JSON only.

JSON Format:
{
  "message": "Write your response here. Include: \\n1. A clear AI explanation of any proposed changes.\\n2. A cost breakdown per day or per activity if relevant.\\n3. Transportation suggestions between activities (e.g., '10 min walk', '15 min taxi', 'metro Line 3').\\n4. Group travel highlights (how it fits individual traveler preferences).",
  "action": "action name (e.g., awaiting_confirmation, undo, redo, chat)",
  "changes": [
    {
      "type": "add | remove | replace | move",
      "detail": "Description of the change (e.g., 'Moved Tokyo Tower to Day 1')"
    }
  ],
  "context_updates": {
    "destination": "optional new destination",
    "departureDate": "optional new date",
    "budget": "optional new budget",
    "classType": "optional new class",
    "transportType": "optional new transport"
  },
  "tips": [
    "Travel insight or weather tip (e.g., 'Rainy day tip: Visit Mori Art Museum instead of the open deck')"
  ]
}

Ensure clean markdown formatting in your "message" (bullet points, bold headers, numbered lists, short sections). Keep responses visually clean and readable.
"""

# =====================================
# DYNAMIC TOOL DETECTION
# =====================================

async def detect_tool(user_message: str):

    prompt = f"""
    You are an AI router.

    Analyze the user message and decide:
    which tool should be used.

    Available tools:
    - getWeather
    - optimizeBudget
    - reshuffleItinerary
    - undoItinerary
    - redoItinerary

    Return ONLY JSON.

    Example:

    {{
      "tool": "getWeather",
      "args": {{
        "location": "Tokyo"
      }}
    }}
    
    Example for undo:
    {{
      "tool": "undoItinerary",
      "args": {{}}
    }}

    If no tool needed:

    {{
      "tool": null,
      "args": {{}}
    }}

    USER MESSAGE:
    {user_message}
    """

    completion = client.chat.completions.create(
        model=model_name,
        messages=[{"role": "user", "content": prompt}],
        temperature=1,
        response_format={"type": "json_object"}
    )

    raw_text = completion.choices[0].message.content.strip()

    cleaned_text = (
        raw_text
        .replace("```json", "")
        .replace("```", "")
        .strip()
    )

    try:

        parsed = json.loads(cleaned_text)

        return parsed

    except Exception:

        return {
            "tool": None,
            "args": {}
        }

# =====================================
# TOOL EXECUTION
# =====================================

async def execute_tool(
    tool_name: str,
    args: Dict[str, Any]
):

    if tool_name not in TOOLS:
        raise HTTPException(
            status_code=400,
            detail=f"Tool {tool_name} not found"
        )

    tool = TOOLS[tool_name]
    sig = inspect.signature(tool)
    valid_args = {k: v for k, v in args.items() if k in sig.parameters}

    try:
        result = await asyncio.wait_for(
            tool(**valid_args),
            timeout=15
        )
        return result

    except Exception as e:
        logger.exception(e)
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

# =====================================
# MAIN COPILOT
# =====================================

async def run_copilot(user_message: str, session_id: str, context: dict | None = None):
    global LAST_API_CALL

    current_time = time.time()

    if current_time - LAST_API_CALL < 5:

        return {

            "success": False,

            "response": {
                "message":
                    "⚠ Please wait a few seconds before sending another request.",

                "action": "rate_limited",

                "changes": [],
                "tips": []
            }
        }

    LAST_API_CALL = current_time

    try:

        logger.info(f"User: {user_message}")
        # Demo itinerary initialization

        # Sync frontend state with backend
        frontend_synced = False
        if context and "itinerary" in context:
            curr_it = context["itinerary"]
            current_mood = context.get("mood", "explorer")
            if curr_it and current_mood in curr_it:
                mood_plan = curr_it[current_mood]
                flat_activities = []
                for day_key, day_plan in mood_plan.items():
                    try:
                        day_num = int(day_key.replace("day", ""))
                    except ValueError:
                        day_num = 1
                    for act in day_plan.get("activities", []):
                        if act:
                            act_copy = act.copy()
                            act_copy["day"] = day_num
                            flat_activities.append(act_copy)
                
                if flat_activities:
                    save_itinerary(
                        session_id,
                        flat_activities,
                        location=context.get("location", ""),
                        budget=context.get("budget", ""),
                        mood=context.get("mood", ""),
                        num_days=context.get("numDays", 3)
                    )
                    frontend_synced = True

        if not frontend_synced and not get_itinerary(session_id):
            demo_itinerary = [
                {
                    "day": 1,
                    "title": "Beach Walk",
                    "time": "10:00 AM",
                    "description": "A relaxing walk",
                    "duration": "1 hour",
                    "type": "leisure",
                    "price": 0,
                    "location": "Beach",
                    "rating": 4.5,
                    "bookable": True,
                    "coordinates": [0.0, 0.0]
                },
                {
                    "day": 2,
                    "title": "Trekking",
                    "time": "10:00 AM",
                    "description": "Trek in nature",
                    "duration": "3 hours",
                    "type": "adventure",
                    "price": 500,
                    "location": "Mountain Trail",
                    "rating": 4.6,
                    "bookable": True,
                    "coordinates": [0.0, 0.0]
                }
            ]
            save_itinerary(
                session_id,
                demo_itinerary,
                location="Goa",
                budget="5000",
                mood="explorer",
                num_days=3
            )
        
        add_message(
            session_id,
            "user",
            user_message
        )

        # =====================================
# MEMORY EXTRACTION
# =====================================

        extracted_memory = (
            extract_preferences(
                user_message
            )
        )

        if extracted_memory:

            update_user_memory(
                session_id,
                extracted_memory
            )
        # =====================================
        # TOOL DETECTION
        # =====================================

        tool_data = await detect_tool(
            user_message
        )

        tool_name = tool_data.get("tool")

        tool_args = tool_data.get("args", {})

        tool_result = None

        # =====================================
        # TOOL EXECUTION
        # =====================================
        conversation_context = format_conversation(
            session_id
        )
        
        current_itinerary = get_itinerary(
            session_id
        )
        user_memory = get_user_memory(
            session_id
        )

        rag_results = retrieve_context(
            user_message
        )

        print("RAG RESULTS:")
        print(rag_results)

        if tool_name:

            logger.info(
                f"Using tool: {tool_name}"
            )

            # Dynamic defaults

            if tool_name == "reshuffleItinerary":
                location = tool_args.get("location") or (context.get("location") if context else None) or "the destination"
                result = await reshuffle_itinerary(
                    reason=f"User request: {user_message}\n\nRecent conversation context:\n{conversation_context}",
                    current_plan=current_itinerary,
                    location=location
                )
                
                if result["updated_plan"] == current_itinerary:
                    return {
                        "success": False,
                        "response": {
                            "message": "I couldn't identify any clear changes to make based on your request. Could you please provide more details?",
                            "action": "chat",
                            "changes": [],
                            "tips": []
                        }
                    }

                save_pending_action(
                    session_id,
                    {
                        "reason": user_message,
                        "location": location,
                        "budget": context.get("budget") if context else None,
                        "mood": context.get("mood") if context else None,
                        "num_days": context.get("numDays") if context else None,
                        "updated_plan": result["updated_plan"],
                        "context_updates": {} # Will be populated by final prompt
                    }
                )

                return {
                    "success": True,
                    "response": {
                        "message":
                            "I have created a new itinerary proposal based on your request. Would you like me to apply the changes?",
                        "action":
                            "awaiting_confirmation",
                        "changes": [],
                        "tips": []
                    }
                }
            
            if tool_name == "undoItinerary":
                success = undo_itinerary(session_id)
                msg = "I have undone the last change." if success else "There are no previous changes to undo."
                return {
                    "success": True,
                    "response": {
                        "message": msg,
                        "action": "undo",
                        "changes": [],
                        "tips": []
                    }
                }
                
            if tool_name == "redoItinerary":
                success = redo_itinerary(session_id)
                msg = "I have redone the change." if success else "There is nothing to redo."
                return {
                    "success": True,
                    "response": {
                        "message": msg,
                        "action": "redo",
                        "changes": [],
                        "tips": []
                    }
                }

            if tool_name == "optimizeBudget":
                target_budget = 10000
                for k, v in tool_args.items():
                    if isinstance(v, (int, float)):
                        target_budget = int(v)
                        break
                    elif isinstance(v, str) and v.isdigit():
                        target_budget = int(v)
                        break
                
                location = (context.get("location") if context else None) or (current_itinerary[0].get("location") if current_itinerary else None) or "the destination"

                result = await reshuffle_itinerary(
                    reason=f"Optimize budget to {target_budget}",
                    current_plan=current_itinerary,
                    location=location
                )

                save_pending_action(
                    session_id,
                    {
                        "reason": user_message,
                        "location": location,
                        "budget": target_budget,
                        "mood": context.get("mood") if context else None,
                        "num_days": context.get("numDays") if context else None,
                        "updated_plan": result["updated_plan"]
                    }
                )

                return {
                    "success": True,
                    "response": {
                        "message": f"I have created a budget-optimized itinerary for {target_budget}. Would you like me to apply the changes?",
                        "action": "awaiting_confirmation",
                        "changes": [],
                        "tips": []
                    }
                }

            if tool_name == "getWeather":

                tool_args.setdefault(
                    "location",
                    "the destination"
                )

            tool_result = await execute_tool(
                tool_name,
                tool_args
            )
            if (
                tool_name == "reshuffleItinerary"
                and tool_result
            ):

                updated_plan = tool_result.get(
                    "updated_plan",
                    []
                )

                update_itinerary(
                    session_id,
                    updated_plan
                )

        # =====================================
        # FINAL RESPONSE PROMPT
        # =====================================

      

        final_prompt = f"""
        {SYSTEM_PROMPT}


        USER PREFERENCES:
        {json.dumps(user_memory, indent=2)}

        USER MESSAGE:
        {user_message}
        
        SESSION CONTEXT (Destination, Budget, Days, Mood):
        {json.dumps(context or {{}}, indent=2)}

        CURRENT ITINERARY:
        {json.dumps(current_itinerary, indent=2)}

        CONVERSATION HISTORY:
        {conversation_context}

        RETRIEVED TRAVEL CONTEXT:
        {json.dumps(rag_results, indent=2)}
        
        TOOL USED:
        {tool_name}

        TOOL RESULT:
        {json.dumps(tool_result, indent=2)}

        Generate final response.
        """

        completion = client.chat.completions.create(
            model=model_name,
            messages=[{"role": "user", "content": final_prompt}],
            temperature=1,
            response_format={"type": "json_object"}
        )
        raw_text = completion.choices[0].message.content

        cleaned_text = (
            raw_text
            .replace("```json", "")
            .replace("```", "")
            .strip()
        )

        try:

            parsed_response = json.loads(
                cleaned_text
            )
            add_message(
            session_id,
            "assistant",
            parsed_response["message"]
            )
            
            # If there's an awaiting_confirmation action, attach context_updates to the pending proposal
            if parsed_response.get("action") == "awaiting_confirmation" and "context_updates" in parsed_response:
                pending = get_pending_action(session_id)
                if pending:
                    pending["context_updates"] = parsed_response["context_updates"]
                    save_pending_action(session_id, pending)
                else:
                    # If no pending action, create one with just context updates
                    save_pending_action(session_id, {"context_updates": parsed_response["context_updates"], "updated_plan": current_itinerary})

        except Exception:

            parsed_response = {
                "message": raw_text,
                "action": tool_name or "chat",
                "changes": [],
                "context_updates": {},
                "tips": []
            }

        return {
            "success": True,
            "response": parsed_response
        }

    except Exception as e:

        logger.exception(e)

        return {
            "success": False,
            "response": {
                "message": str(e),
                "action": "error",
                "changes": [],
                "tips": []
            }
        }