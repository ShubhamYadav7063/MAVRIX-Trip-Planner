# Backend/ai_agent/memory/user_memory.py

user_memories = {}

# =====================================
# GET MEMORY
# =====================================

def get_user_memory(
    user_id: str
):

    return user_memories.get(
        user_id,
        {}
    )

# =====================================
# UPDATE MEMORY
# =====================================

def update_user_memory(
    user_id: str,
    memory_data: dict
):

    if user_id not in user_memories:

        user_memories[user_id] = {}

    user_memories[user_id].update(
        memory_data
    )

# =====================================
# EXTRACT PREFERENCES
# =====================================

def extract_preferences(
    message: str
):

    message = message.lower()

    memory = {}

    # Budget

    if "luxury" in message:

        memory["travel_style"] = (
            "luxury"
        )

    elif "budget" in message:

        memory["travel_style"] = (
            "budget"
        )

    # Food

    if "veg" in message:

        memory["food_preference"] = (
            "vegetarian"
        )

    if "non veg" in message:

        memory["food_preference"] = (
            "non-vegetarian"
        )

    # Nightlife

    if (
        "nightlife" in message
        or "party" in message
    ):

        memory["nightlife"] = True

    # Pace

    if (
        "relaxed" in message
    ):

        memory["pace"] = (
            "relaxed"
        )

    if (
        "fast-paced" in message
    ):

        memory["pace"] = (
            "fast"
        )

    return memory