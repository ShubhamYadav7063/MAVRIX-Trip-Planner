from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import os
from ai_agent.orchestrator import run_copilot
from pydantic import BaseModel
from groq import Groq
from ai_agent.state.itinerary_state import (
    get_itinerary,
    update_itinerary,
    save_itinerary,
    get_full_state
)
from ai_agent.tools.patch_engine import apply_itinerary_patches

from ai_agent.state.pending_actions import (
    get_pending_action,
    clear_pending_action,
    save_pending_action
)

from ai_agent.state.itinerary_state import (
    undo_itinerary,
    redo_itinerary
)

from ai_agent.tools.replanner import (
    reshuffle_itinerary
)
from itinerary import router as itinerary_router  # <-- 1. Import the router
from ai_agent.state.itinerary_state import (
    get_itinerary,
    save_itinerary
)
from ai_agent.monitoring.alert_engine import (
    run_alert_engine
)

load_dotenv(override=True)

# --- Configure Groq ---
api_key = os.getenv("GROQ_API_KEY")
if not api_key:
    raise ValueError("GROQ_API_KEY not found in environment variables.")

# Initialize the client
client = Groq(api_key=api_key)
model_name = "llama-3.3-70b-versatile"

app = FastAPI()



# Allow React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- 2. Include the router from itinerary.py ---
app.include_router(itinerary_router)
# ---------------------------------------------

@app.get("/")
async def root():
    return {"message": "FastAPI backend is running"}

@app.post("/api/generate")
async def generate_text(request: Request):
    try:
        data = await request.json()
        prompt = data.get("prompt", "")
        if not prompt:
            return {"response": "No prompt provided"}

        completion = client.chat.completions.create(
            model=model_name,
            messages=[{"role": "user", "content": prompt}]
        )
        return {"response": completion.choices[0].message.content}

    except Exception as e:
        return {"error": str(e)}

class CopilotRequest(BaseModel):
    message: str
    session_id: str
    context: dict | None = None

@app.post("/api/copilot/chat")
async def copilot_chat(data: CopilotRequest):

    try:

        result = await run_copilot(
            data.message,
            data.session_id,
            data.context
        )
        return result

    except Exception as e:

        return {
            "success": False,
            "error": str(e)
        }

@app.get("/api/itinerary/{session_id}")
async def fetch_itinerary(
    session_id: str
):
    state = get_full_state(session_id)
    return {
        "success": True,
        "itinerary": state.get("itinerary", []),
        "location": state.get("location", ""),
        "budget": state.get("budget", ""),
        "mood": state.get("mood", ""),
        "num_days": state.get("num_days", 3)
    }

@app.get("/api/pending-replan/{session_id}")
async def get_pending_replan(session_id: str):
    pending = get_pending_action(session_id)
    if not pending:
        return {"success": False, "message": "No pending replan"}
    return {"success": True, "pending": pending}

class ReplanRequest(BaseModel):
    session_id: str
    actionType: str | None = None
    activityId: int | None = None
    sourceDay: int | None = None
    targetDay: int | None = None
    budget: int | None = None
    mood: str | None = None
    newActivity: dict | None = None
    reason: str | None = "User requested update"
    location: str | None = None

class SessionRequest(BaseModel):
    session_id: str

@app.get("/api/alerts/{session_id}")
async def get_alerts(
    session_id: str
):

    result = await run_alert_engine(
        session_id
    )

    return result

@app.post("/api/replan-itinerary")
async def replan_itinerary(req: ReplanRequest):

    current_plan = get_itinerary(
        req.session_id
    )

    if req.actionType == "updateBudget":
        save_pending_action(req.session_id, {
            "reason": f"Update budget to {req.budget}",
            "location": req.location,
            "budget": req.budget,
            "updated_plan": current_plan
        })
    elif req.actionType == "updateMood":
        save_pending_action(req.session_id, {
            "reason": f"Update mood to {req.mood}",
            "location": req.location,
            "mood": req.mood,
            "updated_plan": current_plan
        })
    elif req.actionType:
        # Deterministic UI Patch
        patches = [{"actionType": req.actionType}]
        if req.activityId is not None:
            patches[0]["activityIndex"] = req.activityId
        if req.targetDay is not None:
            patches[0]["targetDay"] = req.targetDay
        if req.newActivity is not None:
            patches[0]["newActivity"] = req.newActivity
            
        num_days = max(1, len(current_plan) // 4)
        updated_plan = apply_itinerary_patches(current_plan, patches, num_days)
        save_pending_action(req.session_id, {
            "reason": req.reason,
            "location": req.location,
            "updated_plan": updated_plan
        })
    else:
        # AI Replan
        result = await reshuffle_itinerary(
            reason=req.reason,
            current_plan=current_plan,
            location=req.location
        )
        updated_plan = result["updated_plan"]
        save_pending_action(req.session_id, {
            "reason": req.reason,
            "location": req.location,
            "updated_plan": updated_plan
        })

    return {
        "success": True,
        "message": "I have created a new itinerary proposal. Please review and apply changes."
    }

# Duplicate route removed

@app.post("/api/confirm-replan")
async def confirm_replan(req: SessionRequest):

    pending = get_pending_action(
        req.session_id
    )

    if not pending:
        return {
            "success": False,
            "message":
                "No pending itinerary change"
        }

    if "updated_plan" in pending:
        update_itinerary(
            req.session_id,
            pending["updated_plan"],
            location=pending.get("location"),
            budget=pending.get("budget"),
            mood=pending.get("mood"),
            num_days=pending.get("num_days")
        )
    else:
        current_plan = get_itinerary(req.session_id)
        result = await reshuffle_itinerary(
            reason=pending["reason"],
            current_plan=current_plan,
            location=pending["location"]
        )
        update_itinerary(
            req.session_id,
            result["updated_plan"],
            location=pending.get("location"),
            budget=pending.get("budget"),
            mood=pending.get("mood"),
            num_days=pending.get("num_days")
        )

    clear_pending_action(
        req.session_id
    )

    return {
        "success": True,
        "message":
            "Itinerary updated successfully"
    }

@app.post("/api/copilot/undo")
async def copilot_undo(req: SessionRequest):
    success = undo_itinerary(req.session_id)
    return {"success": success, "message": "Undo successful" if success else "Nothing to undo"}

@app.post("/api/copilot/redo")
async def copilot_redo(req: SessionRequest):
    success = redo_itinerary(req.session_id)
    return {"success": success, "message": "Redo successful" if success else "Nothing to redo"}




@app.post("/api/cancel-replan")
async def cancel_replan(req: SessionRequest):

    clear_pending_action(
        req.session_id
    )

    return {
        "success": True,
        "message":
            "Request cancelled"
    }

import json

@app.get("/api/hotels/{city}")
async def get_hotels_for_city(city: str, budget: int = None):
    try:
        budget_context = f" The user has a maximum budget of {budget} INR per night. Ensure prices are below or close to this." if budget else ""
        prompt = f"""
        You are a travel AI. Provide a list of exactly 4 hotel recommendations for {city}.{budget_context}
        Return ONLY a JSON object with a "hotels" key containing an array of objects in this format:
        {{
          "hotels": [
            {{
                "id": 1,
                "name": "Hotel Name",
                "location": "Neighborhood, City",
                "rating": 4.5,
                "reviews": 120,
                "image": "https://images.unsplash.com/photo-1566073771259-6a8506099945?ixlib=rb-4.0.3&auto=format&fit=crop&w=1080&q=80",
                "amenities": ["Free WiFi", "Pool", "Restaurant"],
                "price": 5000,
                "originalPrice": 6000,
                "discount": "15% off today"
            }}
          ]
        }}
        Make sure the prices are in INR (numbers only for price). 
        CRITICAL: For the "image" field, provide a highly diverse, realistic, and working Unsplash photo URL that perfectly matches the hotel's vibe (e.g., luxury resort, budget hostel, boutique room). Ensure absolutely NO TWO HOTELS have the same image URL.
        """
        completion = client.chat.completions.create(
            model=model_name,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.7,
            response_format={"type": "json_object"}
        )
        
        raw_text = completion.choices[0].message.content
        data = json.loads(raw_text)
        hotels = data.get("hotels", [])
        # Assign IDs just in case
        for i, h in enumerate(hotels):
            h["id"] = i + 1
            
        return {"success": True, "hotels": hotels}
    except Exception as e:
        print(f"Error fetching hotels: {e}")
        return {"success": False, "hotels": [], "error": str(e)}