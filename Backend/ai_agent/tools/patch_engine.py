import copy
import logging

logger = logging.getLogger(__name__)

def apply_itinerary_patches(current_plan: list, patches: list, num_days: int) -> list:
    """
    Deterministically apply a list of JSON patches to a flat array of activities.
    This guarantees we never drop activities we didn't mean to,
    and preserves the backend flat-list structure while supporting explicit "day" overrides.
    """
    if not isinstance(current_plan, list):
        current_plan = []
        
    updated_plan = copy.deepcopy(current_plan)

    # First, make sure all items have an explicit 'day' to prevent modulo shifts
    for index, activity in enumerate(updated_plan):
        if "day" not in activity:
            activity["day"] = (index % num_days) + 1

    for patch in patches:
        action = patch.get("actionType")
        
        if action == "replace":
            idx = patch.get("activityIndex")
            if idx is not None and 0 <= idx < len(updated_plan) and updated_plan[idx] is not None:
                new_act = patch.get("newActivity")
                if new_act:
                    # Keep the original day if not explicitly provided
                    if "day" not in new_act:
                        new_act["day"] = updated_plan[idx]["day"]
                    updated_plan[idx].update(new_act)
                    
        elif action == "remove":
            idx = patch.get("activityIndex")
            if idx is not None and 0 <= idx < len(updated_plan):
                updated_plan[idx] = None
                
        elif action == "add":
            new_act = patch.get("newActivity")
            target_day = patch.get("targetDay", 1)
            if new_act:
                new_act["day"] = target_day
                updated_plan.append(new_act)
                
        elif action == "move":
            idx = patch.get("activityIndex")
            target_day = patch.get("targetDay")
            if idx is not None and target_day is not None and 0 <= idx < len(updated_plan) and updated_plan[idx] is not None:
                updated_plan[idx]["day"] = target_day
                
        elif action == "updateBudget":
            # Budget optimization is usually just a full rewrite or specific replacements.
            # If handled here, it could be a price multiplier, but usually LLM does 'replace' patches for budget.
            pass

    # Filter out removed items (None)
    updated_plan = [act for act in updated_plan if act is not None]

    return updated_plan
