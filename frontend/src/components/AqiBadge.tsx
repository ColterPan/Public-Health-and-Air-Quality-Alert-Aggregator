import { resolveAqiColor } from "../constants/aqi";

interface AqiBadgeProps {
  usAqi: number | null;
  category: string | null;
  categoryColor: string | null;
}

export function AqiBadge({ usAqi, category, categoryColor }: AqiBadgeProps) {
  const color = resolveAqiColor(categoryColor);

  return (
    <div className="aqi-badge" style={{ backgroundColor: color }}>
      <span className="aqi-badge__value">{usAqi ?? "--"}</span>
      <span className="aqi-badge__label">{category ?? "Unknown"}</span>
    </div>
  );
}
