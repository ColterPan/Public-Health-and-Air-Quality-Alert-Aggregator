from __future__ import annotations

import pytest

from app.config import Settings
from app.models import AlertLevel
from app.services.alerts import evaluate_alert

OK = AlertLevel.OK
CAUTION = AlertLevel.CAUTION
WARNING = AlertLevel.WARNING


class TestAqiBoundaries:
    @pytest.mark.parametrize(
        "us_aqi,expected_level",
        [
            (0, OK),
            (50, OK),  # upper edge of "Good"
            (51, OK),  # lower edge of "Moderate" -- not yet caution
            (100, OK),  # upper edge of "Moderate", still below caution threshold
            (101, CAUTION),  # exact caution threshold
            (150, CAUTION),  # upper edge of "Unhealthy for Sensitive Groups"
            (151, WARNING),  # exact warning threshold
            (200, WARNING),
            (201, WARNING),
            (300, WARNING),
            (301, WARNING),
            (500, WARNING),
        ],
    )
    def test_aqi_level_boundaries(
        self, us_aqi: int, expected_level: AlertLevel, test_settings: Settings
    ) -> None:
        result = evaluate_alert(us_aqi, weather_code=0, wind_speed_kmh=0, settings=test_settings)
        assert result.level == expected_level

    def test_aqi_none_does_not_contribute(self, test_settings: Settings) -> None:
        result = evaluate_alert(None, weather_code=0, wind_speed_kmh=0, settings=test_settings)
        assert result.level == OK
        assert result.reasons == []


class TestWeatherCodeBoundaries:
    @pytest.mark.parametrize(
        "weather_code,expected_level",
        [
            (0, OK),
            (1, OK),
            (2, OK),
            (3, OK),
            (45, OK),
            (48, OK),
            (51, OK),
            (53, OK),
            (55, OK),
            (56, OK),  # freezing drizzle: not in the caution set per spec
            (57, OK),
            (61, CAUTION),  # exact lower boundary of caution set
            (63, CAUTION),
            (65, CAUTION),
            (66, CAUTION),
            (67, CAUTION),
            (71, CAUTION),
            (73, CAUTION),
            (75, CAUTION),
            (77, CAUTION),
            (79, OK),  # gap right below 80 -- not a real WMO code
            (80, WARNING),  # exact lower boundary of warning set
            (81, WARNING),
            (82, WARNING),
            (85, WARNING),
            (86, WARNING),
            (95, WARNING),
            (96, WARNING),
            (97, OK),  # undocumented/unused code
            (98, OK),
            (99, WARNING),
        ],
    )
    def test_weather_code_level_boundaries(
        self, weather_code: int, expected_level: AlertLevel, test_settings: Settings
    ) -> None:
        result = evaluate_alert(us_aqi=0, weather_code=weather_code, wind_speed_kmh=0, settings=test_settings)
        assert result.level == expected_level

    def test_weather_code_none_does_not_contribute(self, test_settings: Settings) -> None:
        result = evaluate_alert(us_aqi=0, weather_code=None, wind_speed_kmh=0, settings=test_settings)
        assert result.level == OK
        assert result.reasons == []


class TestWindSpeedBoundaries:
    @pytest.mark.parametrize(
        "wind_speed_kmh,expected_level",
        [
            (0, OK),
            (39.9, OK),
            (40.0, CAUTION),  # exact configured caution boundary
            (69.9, CAUTION),
            (70.0, WARNING),  # exact configured warning boundary
            (150.0, WARNING),
        ],
    )
    def test_wind_speed_level_boundaries(
        self, wind_speed_kmh: float, expected_level: AlertLevel, test_settings: Settings
    ) -> None:
        result = evaluate_alert(
            us_aqi=0, weather_code=0, wind_speed_kmh=wind_speed_kmh, settings=test_settings
        )
        assert result.level == expected_level

    def test_wind_none_does_not_contribute(self, test_settings: Settings) -> None:
        result = evaluate_alert(us_aqi=0, weather_code=0, wind_speed_kmh=None, settings=test_settings)
        assert result.level == OK
        assert result.reasons == []

    def test_negative_wind_does_not_contribute(self, test_settings: Settings) -> None:
        # Negative wind speed is not physically meaningful (never returned by
        # Open-Meteo); it must not spuriously trigger an alert.
        result = evaluate_alert(us_aqi=0, weather_code=0, wind_speed_kmh=-5, settings=test_settings)
        assert result.level == OK
        assert result.reasons == []


class TestPrecedenceAndReasons:
    def test_caution_aqi_alone_produces_one_reason(self, test_settings: Settings) -> None:
        result = evaluate_alert(us_aqi=120, weather_code=0, wind_speed_kmh=0, settings=test_settings)
        assert result.level == CAUTION
        assert len(result.reasons) == 1
        assert "Air quality" in result.reasons[0]

    def test_caution_weather_alone_produces_one_reason(self, test_settings: Settings) -> None:
        result = evaluate_alert(us_aqi=0, weather_code=61, wind_speed_kmh=0, settings=test_settings)
        assert result.level == CAUTION
        assert len(result.reasons) == 1
        assert "Weather" in result.reasons[0]

    def test_warning_signal_wins_precedence_but_all_reasons_surface(self, test_settings: Settings) -> None:
        # AQI is only caution-level (120); weather is warning-level (95,
        # thunderstorm). Overall level must escalate to warning, but the
        # caution-level AQI reason must still be listed for UI transparency.
        result = evaluate_alert(us_aqi=120, weather_code=95, wind_speed_kmh=0, settings=test_settings)
        assert result.level == WARNING
        assert len(result.reasons) == 2
        assert any("Air quality" in r for r in result.reasons)
        assert any("Severe weather" in r for r in result.reasons)

    def test_all_three_signals_at_warning_produce_three_reasons(self, test_settings: Settings) -> None:
        result = evaluate_alert(us_aqi=200, weather_code=95, wind_speed_kmh=100, settings=test_settings)
        assert result.level == WARNING
        assert len(result.reasons) == 3

    def test_all_signals_missing_gives_ok_and_no_false_alarm(self, test_settings: Settings) -> None:
        # A fully degraded upstream response (everything None) must never
        # fabricate a warning.
        result = evaluate_alert(us_aqi=None, weather_code=None, wind_speed_kmh=None, settings=test_settings)
        assert result.level == OK
        assert result.reasons == []
