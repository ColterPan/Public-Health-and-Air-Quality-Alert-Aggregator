// EPA US AQI category colors (https://www.airnow.gov/aqi/aqi-basics/).
// The backend already computes a color name per response; this map converts
// that name to a concrete, themeable color and provides a safe fallback if
// the field is ever missing or unrecognized.
const AQI_COLOR_HEX: Record<string, string> = {
  green: "#2e9e4f",
  yellow: "#d9a900",
  orange: "#e07b1a",
  red: "#d43d3d",
  purple: "#8e44ad",
  maroon: "#7b241c",
};

const UNKNOWN_AQI_COLOR = "#8a8f98";

export function resolveAqiColor(colorName: string | null): string {
  if (colorName && colorName in AQI_COLOR_HEX) {
    return AQI_COLOR_HEX[colorName];
  }
  return UNKNOWN_AQI_COLOR;
}
