import { useId } from "react";
import { FAMILY_COLORS } from "../domain/families";
export function ShopToken({ family }: { family: string }) {
  const id = useId().replaceAll(":", ""),
    colors = FAMILY_COLORS[family] ?? FAMILY_COLORS.razor,
    count =
      family === "razor"
        ? 3
        : family === "bulwark"
          ? 8
          : family === "vector"
            ? 4
            : family === "needle"
              ? 3
              : 6,
    r = family === "gyro" ? 39 : family === "needle" ? 29 : 35;
  return (
    <svg className="shop-token" viewBox="0 0 120 90" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2=".8" y2="1">
          <stop stopColor={colors[1]} />
          <stop offset=".35" stopColor={colors[0]} />
          <stop offset="1" stopColor="#101c27" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="68" rx="42" ry="7" fill="#000" opacity=".3" />
      <g transform="translate(60 43) scale(1 .65)">
        <circle cy="15" r={r} fill="#111d29" stroke="#56656a" strokeWidth="3" />
        <circle
          cy="8"
          r={r + 3}
          fill="#637078"
          stroke="#a1a9a3"
          strokeWidth="2"
        />
        <circle
          r={r - 2}
          fill={"url(#" + id + ")"}
          stroke="#172a34"
          strokeWidth="3"
        />
        {Array.from({ length: count }, (_, i) => (
          <g key={i} transform={"rotate(" + (i * 360) / count + ")"}>
            <path
              d={`M 12 -12 L ${r + 7} -18 L ${r + 3} 3 L 16 10 Z`}
              fill={"url(#" + id + ")"}
              stroke="#829396"
              strokeWidth="1.4"
            />
            <path
              d={`M ${r - 4} -10 L ${r + 5} -14 L ${r + 2} -5 Z`}
              fill={colors[1]}
            />
          </g>
        ))}
        <circle r="19" fill="#1a2b35" stroke="#b1b4a6" strokeWidth="2" />
        <path
          d="M0 -13 11 -6 11 6 0 13 -11 6 -11 -6Z"
          fill={colors[0]}
          stroke={colors[1]}
          strokeWidth="2"
        />
        <circle r="4" fill={colors[1]} />
      </g>
    </svg>
  );
}
