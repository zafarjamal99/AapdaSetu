"""Current weather, daily forecasts and a separate modelled river discharge series."""

from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime, timedelta
from threading import BoundedSemaphore, Lock
from time import monotonic
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field, FiniteFloat

from ..security import User
from . import provider

router = APIRouter()
Nonnegative = Annotated[FiniteFloat, Field(ge=0)]


class DailyWeather(BaseModel):
    date: date
    min_c: FiniteFloat | None
    max_c: FiniteFloat | None
    rain_mm: Nonnegative | None


class Flow(BaseModel):
    date: date
    discharge_m3s: Nonnegative | None


class Flood(BaseModel):
    source: str
    daily: list[Flow]
    change_m3s: FiniteFloat | None
    grid_lat: FiniteFloat
    grid_lng: FiniteFloat


class Weather(BaseModel):
    source: str
    fetched_at: datetime
    observed_at: datetime
    stale: bool
    temperature_c: FiniteFloat
    rain_mm: Nonnegative
    interval_minutes: Nonnegative
    wind_kmh: Nonnegative
    elevation_m: FiniteFloat | None
    forecast: list[DailyWeather]
    flood: Flood | None


def discharge(params, today):
    try:
        base = provider.endpoint("FLOOD")
        data = provider.get_json(
            "FLOOD",
            base,
            "/v1/flood",
            {**params, "daily": "river_discharge", "past_days": 2},
        )
        daily = data["daily"]
        series = [
            Flow(date=day, discharge_m3s=flow)
            for day, flow in zip(daily["time"], daily["river_discharge"], strict=True)
        ]
        if len(series) != 5 or any(
            item.date != today + timedelta(days=i - 2) for i, item in enumerate(series)
        ):
            return None
        if not any(item.discharge_m3s is not None for item in series):
            return None
        previous, current = series[1].discharge_m3s, series[2].discharge_m3s
        return Flood(
            source="GloFAS via Open-Meteo · modelled river discharge",
            daily=series,
            grid_lat=data["latitude"],
            grid_lng=data["longitude"],
            change_m3s=None
            if previous is None or current is None
            else round(current - previous, 3),
        )
    except (HTTPException, KeyError, ValueError, TypeError, OverflowError):
        # Weather remains usable if the separate GloFAS data source fails.
        return None


def forecast(base, params):
    try:
        data = provider.get_json(
            "WEATHER",
            base,
            "/v1/forecast",
            {
                **params,
                "current": "temperature_2m,rain,wind_speed_10m",
                "daily": "temperature_2m_min,temperature_2m_max,rain_sum",
            },
        )
        current = data["current"]
        valid = datetime.strptime(current["time"], "%Y-%m-%dT%H:%M").replace(tzinfo=UTC)
        daily = data["daily"]
        days = [
            DailyWeather(date=day, min_c=low, max_c=high, rain_mm=rain)
            for day, low, high, rain in zip(
                daily["time"],
                daily["temperature_2m_min"],
                daily["temperature_2m_max"],
                daily["rain_sum"],
                strict=True,
            )
        ]
        if (
            len(days) != 3
            or not 0 < current["interval"] <= 86400
            or any(day.date != valid.date() + timedelta(days=i) for i, day in enumerate(days))
        ):
            raise ValueError
        return Weather(
            source="Open-Meteo · weather model",
            fetched_at=datetime.now(UTC),
            observed_at=valid,
            stale=False,
            temperature_c=current["temperature_2m"],
            rain_mm=current["rain"],
            interval_minutes=current["interval"] / 60,
            wind_kmh=current["wind_speed_10m"],
            elevation_m=data.get("elevation"),
            forecast=days,
            flood=None,
        )
    except (KeyError, ValueError, TypeError, OverflowError):
        raise HTTPException(502, "The weather provider returned incomplete data.") from None


cache = OrderedDict()
cache_lock = Lock()
# Leave request workers available for reporting and dispatch during an upstream outage.
weather_slots = BoundedSemaphore(8)
# Limit simultaneous cache misses, coalescing concurrent requests for the same cell.
cell_locks = [Lock() for _ in range(4)]
pool = ThreadPoolExecutor(max_workers=4, thread_name_prefix="discharge")


def lookup(key, params):
    with cache_lock:
        if key in cache:
            expiry, value = cache[key]
            if monotonic() < expiry:
                cache.move_to_end(key)
                return value
            del cache[key]
    with cell_locks[hash(key) % len(cell_locks)]:
        with cache_lock:
            if key in cache and monotonic() < cache[key][0]:
                return cache[key][1]
        future = pool.submit(discharge, params, datetime.now(UTC).date())
        try:
            result = forecast(key[0], params)
        finally:
            # Bound background work even when the forecast endpoint fails first.
            flood = future.result()
        result.flood = flood
        with cache_lock:
            cache[key] = (monotonic() + (600 if result.flood else 120), result)
            if len(cache) > 256:
                cache.popitem(last=False)
        return result


@router.get("/weather")
def weather(
    user: User,
    lat: Annotated[float, Query(ge=-90, le=90)],
    lng: Annotated[float, Query(ge=-180, le=180)],
) -> Weather:
    """Model estimates at a rounded grid point, with optional GloFAS context. UTC."""
    base = provider.endpoint("WEATHER")
    lat, lng = round(lat, 2), round(lng, 2)
    params = {"latitude": lat, "longitude": lng, "forecast_days": 3, "timezone": "GMT"}
    key = (base, lat, lng, datetime.now(UTC).date())
    if not weather_slots.acquire(blocking=False):
        raise HTTPException(503, "Weather requests are busy. Retry shortly.")
    try:
        value = lookup(key, params)
    finally:
        weather_slots.release()
    age = datetime.now(UTC) - value.observed_at
    return value.model_copy(
        update={"stale": not -timedelta(minutes=15) <= age <= timedelta(hours=1)}
    )
