from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables / .env.

    No secrets are required for the MVP: Open-Meteo and ipapi.co are used
    without API keys for non-commercial use.
    """

    model_config = SettingsConfigDict(env_file=".env", env_prefix="APP_", extra="ignore")

    frontend_origin: str = "http://localhost:5173"

    cache_ttl_seconds: int = 300
    http_timeout_seconds: float = 5.0

    # Fallback location used only if both browser geolocation and IP
    # geolocation fail.
    fallback_latitude: float = 1.3521
    fallback_longitude: float = 103.8198
    fallback_location_name: str = "Singapore"

    # Alert thresholds -- named config, not magic numbers scattered in code.
    aqi_caution_threshold: int = 101
    aqi_warning_threshold: int = 151
    wind_caution_kmh: float = 40.0
    wind_warning_kmh: float = 70.0

    open_meteo_weather_url: str = "https://api.open-meteo.com/v1/forecast"
    open_meteo_air_quality_url: str = "https://air-quality-api.open-meteo.com/v1/air-quality"
    open_meteo_geocoding_url: str = "https://geocoding-api.open-meteo.com/v1/search"
    ip_geolocation_url: str = "https://ipapi.co/json/"

    location_search_result_count: int = 8


@lru_cache
def get_settings() -> Settings:
    """Cached settings singleton. Overridden per-test via FastAPI
    ``app.dependency_overrides[get_settings]`` rather than mutating this cache.
    """
    return Settings()
