from __future__ import annotations

from app.config import Settings
from app.models import AlertLevel, AlertResult
from app.services.air_quality import classify_us_aqi
from app.services.weather import describe_weather_code

# WMO weather codes considered a moderate concern (rain/snow), taken verbatim
# from the documented Open-Meteo code table -- do not pad with undocumented
# codes (e.g. 62/64/72/74/76 do not exist in the spec and are deliberately
# excluded).
CAUTION_WEATHER_CODES: frozenset[int] = frozenset({61, 63, 65, 66, 67, 71, 73, 75, 77})

# WMO weather codes considered severe (violent showers, thunderstorms).
WARNING_WEATHER_CODES: frozenset[int] = frozenset({80, 81, 82, 85, 86, 95, 96, 99})

_OK, _CAUTION, _WARNING = 0, 1, 2


def evaluate_alert(
    us_aqi: int | None,
    weather_code: int | None,
    wind_speed_kmh: float | None,
    settings: Settings,
) -> AlertResult:
    """Pure function, no I/O: decide the overall alert level from the latest
    conditions.

    Precedence is WARNING > CAUTION > OK -- a single warning-level signal is
    enough to elevate the whole result, even if the other signals are OK or
    missing. Missing values (``None``) never contribute, so a degraded/partial
    upstream response never fabricates a false alarm. ``reasons`` collects
    every contributing signal (not just the one that decided the final
    level), so the UI can always show the full picture.
    """
    reasons: list[str] = []
    severity = _OK

    if us_aqi is not None:
        if us_aqi >= settings.aqi_warning_threshold:
            category, _color = classify_us_aqi(us_aqi)
            reasons.append(f"Air quality is {category} (AQI {us_aqi})")
            severity = max(severity, _WARNING)
        elif us_aqi >= settings.aqi_caution_threshold:
            category, _color = classify_us_aqi(us_aqi)
            reasons.append(f"Air quality is {category} (AQI {us_aqi})")
            severity = max(severity, _CAUTION)

    if weather_code is not None:
        if weather_code in WARNING_WEATHER_CODES:
            reasons.append(f"Severe weather expected: {describe_weather_code(weather_code)}")
            severity = max(severity, _WARNING)
        elif weather_code in CAUTION_WEATHER_CODES:
            reasons.append(f"Weather may be a concern: {describe_weather_code(weather_code)}")
            severity = max(severity, _CAUTION)

    # Negative wind speed is not physically meaningful; treat as absent data
    # rather than let a malformed value spuriously trigger (or suppress) an
    # alert.
    if wind_speed_kmh is not None and wind_speed_kmh >= 0:
        if wind_speed_kmh >= settings.wind_warning_kmh:
            reasons.append(f"Strong winds ({wind_speed_kmh:.0f} km/h)")
            severity = max(severity, _WARNING)
        elif wind_speed_kmh >= settings.wind_caution_kmh:
            reasons.append(f"Breezy conditions ({wind_speed_kmh:.0f} km/h)")
            severity = max(severity, _CAUTION)

    level = {_OK: AlertLevel.OK, _CAUTION: AlertLevel.CAUTION, _WARNING: AlertLevel.WARNING}[severity]
    return AlertResult(level=level, reasons=reasons)
