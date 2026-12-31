import React from "react";

interface ToriiLogoProps {
  className?: string;
  iconOnly?: boolean;
  light?: boolean;
}

export default function ToriiLogo({ className = "", iconOnly = false, light = false }: ToriiLogoProps) {
  const goldColor = "#C9A648";
  const darkColor = "#1A1A1A";
  const textColor = light ? "#F2EEE3" : darkColor;

  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      {/* SVG Torii Gate Minimalist Icon */}
      <svg
        width="40"
        height="40"
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="flex-shrink-0 transition-transform duration-300 hover:scale-105"
      >
        {/* Top curved roof bar (Kasagi) */}
        <path
          d="M10 25 C30 20, 70 20, 90 25 L88 32 C70 28, 30 28, 12 32 Z"
          fill={goldColor}
        />
        {/* Second horizontal bar (Nuki) */}
        <rect x="20" y="42" width="60" height="6" rx="2" fill={textColor} />
        
        {/* Left pillar (Hashira) */}
        <path
          d="M32 42 L28 85 H34 L38 42 Z"
          fill={textColor}
        />
        {/* Right pillar (Hashira) */}
        <path
          d="M62 42 L66 85 H60 L56 42 Z"
          fill={textColor}
        />
        {/* Small center symbol (Japanese minimalist circle behind) */}
        <circle cx="50" cy="50" r="8" fill={goldColor} fillOpacity="0.2" />
      </svg>

      {!iconOnly && (
        <div className="flex flex-col">
          <span
            className="text-xl font-bold tracking-[0.25em] leading-none font-serif"
            style={{ color: textColor }}
          >
            KANE
          </span>
          <span
            className="text-[9px] tracking-[0.38em] font-medium mt-1 leading-none font-sans"
            style={{ color: goldColor }}
          >
            PROPERTY BALI
          </span>
        </div>
      )}
    </div>
  );
}
