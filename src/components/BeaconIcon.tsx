import React from "react";

interface BeaconIconProps {
  size?: number;
  arcColor?: string;
  dotColor?: string;
  className?: string;
}

export function BeaconIcon({
  size = 32,
  arcColor = "currentColor",
  dotColor = "white",
  className = "",
}: BeaconIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Dot at origin (bottom-left) */}
      <circle cx="8" cy="24" r="3" fill={dotColor} />
      {/* Arc 1 - innermost */}
      <path
        d="M12 20a8 8 0 0 0 0-11.31"
        stroke={arcColor}
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* Arc 2 - middle */}
      <path
        d="M16.5 24.5a16 16 0 0 0 0-22.63"
        stroke={arcColor}
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />
      {/* Arc 3 - outermost */}
      <path
        d="M21.5 29a24 24 0 0 0 0-33.94"
        stroke={arcColor}
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.4"
      />
    </svg>
  );
}
