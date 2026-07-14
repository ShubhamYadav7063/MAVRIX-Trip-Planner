# Backend/ai_agent/state/itinerary_state.py

import copy

active_itineraries = {}
history_itineraries = {}
history_pointers = {}

MAX_HISTORY = 10

# =========================
# CREATE / SAVE ITINERARY
# =========================

def save_itinerary(
    session_id: str,
    itinerary: list,
    location: str = "",
    budget: str = "",
    mood: str = "",
    num_days: int = 3
):
    state = {
        "itinerary": copy.deepcopy(itinerary),
        "location": location,
        "budget": budget,
        "mood": mood,
        "num_days": num_days
    }
    active_itineraries[session_id] = copy.deepcopy(state)
    history_itineraries[session_id] = [copy.deepcopy(state)]
    history_pointers[session_id] = 0


# =========================
# GET ITINERARY
# =========================

def get_itinerary(
    session_id: str
) -> list:
    val = active_itineraries.get(session_id, {})
    if isinstance(val, dict) and "itinerary" in val:
        return val["itinerary"]
    if isinstance(val, list):
        return val
    return []


def get_full_state(
    session_id: str
) -> dict:
    val = active_itineraries.get(session_id, {})
    if isinstance(val, dict) and "itinerary" in val:
        return val
    # Fallback to wrapping list if active_itineraries had a raw list stored
    return {
        "itinerary": val if isinstance(val, list) else [],
        "location": "",
        "budget": "",
        "mood": "",
        "num_days": 3
    }


# =========================
# UPDATE ITINERARY
# =========================

def update_itinerary(
    session_id: str,
    updated_itinerary: list,
    location: str = None,
    budget: str = None,
    mood: str = None,
    num_days: int = None
):
    current_state = get_full_state(session_id)
    
    new_state = {
        "itinerary": copy.deepcopy(updated_itinerary),
        "location": location if location is not None else current_state.get("location", ""),
        "budget": budget if budget is not None else current_state.get("budget", ""),
        "mood": mood if mood is not None else current_state.get("mood", ""),
        "num_days": num_days if num_days is not None else current_state.get("num_days", 3)
    }

    if session_id not in history_itineraries:
        active_itineraries[session_id] = copy.deepcopy(new_state)
        history_itineraries[session_id] = [copy.deepcopy(new_state)]
        history_pointers[session_id] = 0
        return

    # Truncate future history if we are updating from an older state
    pointer = history_pointers[session_id]
    history_itineraries[session_id] = history_itineraries[session_id][:pointer + 1]

    active_itineraries[session_id] = copy.deepcopy(new_state)
    history_itineraries[session_id].append(copy.deepcopy(new_state))
    
    if len(history_itineraries[session_id]) > MAX_HISTORY:
        history_itineraries[session_id].pop(0)
    else:
        history_pointers[session_id] += 1


# =========================
# UNDO ITINERARY
# =========================

def undo_itinerary(
    session_id: str
) -> bool:
    if session_id in history_pointers and history_pointers[session_id] > 0:
        history_pointers[session_id] -= 1
        pointer = history_pointers[session_id]
        active_itineraries[session_id] = copy.deepcopy(history_itineraries[session_id][pointer])
        return True
    return False

# =========================
# REDO ITINERARY
# =========================

def redo_itinerary(
    session_id: str
) -> bool:
    if session_id in history_pointers and history_pointers[session_id] < len(history_itineraries[session_id]) - 1:
        history_pointers[session_id] += 1
        pointer = history_pointers[session_id]
        active_itineraries[session_id] = copy.deepcopy(history_itineraries[session_id][pointer])
        return True
    return False


# =========================
# CLEAR ITINERARY
# =========================

def clear_itinerary(
    session_id: str
):
    if session_id in active_itineraries:
        del active_itineraries[session_id]
    if session_id in history_itineraries:
        del history_itineraries[session_id]
    if session_id in history_pointers:
        del history_pointers[session_id]