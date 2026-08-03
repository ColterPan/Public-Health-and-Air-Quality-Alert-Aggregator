from __future__ import annotations

from app.config import Settings, get_settings


def test_settings_defaults_do_not_require_env_file() -> None:
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    assert settings.fallback_location_name == "Singapore"
    assert settings.fallback_latitude == 1.3521
    assert settings.fallback_longitude == 103.8198
    assert settings.aqi_caution_threshold == 101
    assert settings.aqi_warning_threshold == 151
    assert settings.frontend_origin == "http://localhost:5173"


def test_get_settings_is_cached() -> None:
    assert get_settings() is get_settings()
