import React from 'react';

interface GenZTVLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showBackgroundBox?: boolean;
}

export const GenZTVLogo: React.FC<GenZTVLogoProps> = ({
  className = '',
  size = 'md',
  showBackgroundBox = true,
}) => {
  // Size mapping for header / footer / mobile
  const heightClass = size === 'sm' ? 'h-8' : size === 'lg' ? 'h-14' : 'h-10 sm:h-12';

  const logoSvg = (
    <svg
      viewBox="0 0 340 300"
      className={`${heightClass} w-auto drop-shadow-sm select-none transition-transform group-hover:scale-105 duration-200`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="GenZ TV News"
    >
      {/* Antennas */}
      {/* Left antenna */}
      <line
        x1="122"
        y1="115"
        x2="50"
        y2="10"
        stroke="#FF0000"
        strokeWidth="12"
        strokeLinecap="round"
      />
      {/* Right antenna */}
      <line
        x1="130"
        y1="115"
        x2="228"
        y2="5"
        stroke="#FF0000"
        strokeWidth="12"
        strokeLinecap="round"
      />

      {/* Retro TV Chassis Frame (Red Outline) */}
      {/* Antenna base cap */}
      <path
        d="M 102 118 C 102 98 152 98 152 118 Z"
        fill="#FF0000"
      />

      {/* Top nozzle pointed right */}
      <path
        d="M 100 115 
           L 225 135 
           C 228 136 215 142 185 142 
           L 90 142 
           C 40 142 20 170 18 200 
           C 15 240 38 270 90 275 
           C 140 280 175 255 175 255 
           L 110 262 
           C 70 262 48 242 45 208 
           C 42 172 65 142 100 140 Z"
        fill="#FF0000"
      />

      {/* Inner TV Content Text */}
      <g>
        {/* "Gen Z" in Heavy Black */}
        <text
          x="75"
          y="185"
          fill="#000000"
          fontFamily="Impact, 'Arial Black', sans-serif"
          fontSize="54"
          fontWeight="900"
          letterSpacing="-1"
        >
          Gen Z
        </text>

        {/* "TV" in Italic Red */}
        <text
          x="202"
          y="185"
          fill="#FF0000"
          fontFamily="Impact, 'Arial Black', sans-serif"
          fontSize="56"
          fontWeight="900"
          fontStyle="italic"
        >
          TV
        </text>

        {/* "News" Subtitle in Black */}
        <text
          x="100"
          y="230"
          fill="#000000"
          fontFamily="'Arial', sans-serif"
          fontSize="30"
          fontWeight="700"
          letterSpacing="2.5"
        >
          News
        </text>
      </g>
    </svg>
  );

  if (showBackgroundBox) {
    return (
      <div className={`bg-white/95 px-3 py-1 rounded-2xl border border-neutral-200/80 shadow-md inline-flex items-center ${className}`}>
        {logoSvg}
      </div>
    );
  }

  return <div className={`inline-flex items-center ${className}`}>{logoSvg}</div>;
};
