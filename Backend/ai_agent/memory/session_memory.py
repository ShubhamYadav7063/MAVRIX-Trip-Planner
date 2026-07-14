# Backend/ai_agent/memory/session_memory.py

conversation_store = {}

def get_conversation(session_id: str):

    if session_id not in conversation_store:
        conversation_store[session_id] = []

    return conversation_store[session_id]


def add_message(
    session_id: str,
    role: str,
    content: str
):

    if session_id not in conversation_store:
        conversation_store[session_id] = []

    conversation_store[session_id].append({
        "role": role,
        "content": content
    })


def format_conversation(
    session_id: str
):

    messages = get_conversation(session_id)

    formatted = ""

    for msg in messages:

        formatted += (
            f"{msg['role']}: "
            f"{msg['content']}\n"
        )

    return formatted