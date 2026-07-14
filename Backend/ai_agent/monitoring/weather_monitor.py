import random
import asyncio

# =====================================
# MOCK WEATHER MONITOR
# =====================================

async def get_weather_update():

    possible_conditions = [

        "Sunny",
        "Rainy",
        "Storm",
        "Cloudy",
        "Heatwave"

    ]

    weather = random.choice(
        possible_conditions
    )

    temperature = random.randint(
        24,
        38
    )

    return {

        "condition": weather,
        "temperature": temperature
    }