"use client";

export function BrandLogo({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="ng-orbit" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#724ce8" />
          <stop offset="35%" stopColor="#26f4d0" />
          <stop offset="70%" stopColor="#f8cf3e" />
          <stop offset="100%" stopColor="#fc6756" />
        </linearGradient>
      </defs>
      {/* Event horizon outer ring */}
      <ellipse
        cx="16"
        cy="16"
        rx="13.5"
        ry="5.5"
        transform="rotate(-24 16 16)"
        stroke="url(#ng-orbit)"
        strokeWidth="2"
      />
      {/* Blackhole core */}
      <circle cx="16" cy="16" r="7" fill="currentColor" />
      <circle cx="16" cy="16" r="3" fill="var(--bg)" />
      {/* Orbit node */}
      <circle cx="27.2" cy="11" r="2.2" fill="#26f4d0" />
    </svg>
  );
}
