from ai_agent.monitoring.weather_monitor import (
    get_weather_update
)

from ai_agent.state.itinerary_state import (
    get_itinerary,
    update_itinerary
)

from ai_agent.tools.replanner import (
    reshuffle_itinerary
)

# =====================================
# ALERT ENGINE
# =====================================

async def run_alert_engine(
    session_id: str
):

    weather_data = await (
        get_weather_update()
    )

    current_weather = (
        weather_data["condition"]
    )

    current_plan = (
        get_itinerary(session_id)
    )

    # =====================================
    # WEATHER RISK
    # =====================================

    if current_weather in [
        "Rainy",
        "Storm",
        "Heatwave"
    ]:

        reason = (
            f"Weather changed to "
            f"{current_weather}"
        )


    return {

        "alert": True,

        "requires_action": True,

        "reason":
            f"Weather changed to {current_weather}",

        "message":
            f"⚠ AI detected {current_weather} conditions. Replanning recommended.",

        "weather":
            weather_data
    }
