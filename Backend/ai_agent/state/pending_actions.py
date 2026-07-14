pending_actions = {}

def save_pending_action(session_id, action):
    pending_actions[session_id] = action

def get_pending_action(session_id):
    return pending_actions.get(session_id)

def clear_pending_action(session_id):
    pending_actions.pop(session_id, None)