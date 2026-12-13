import React from 'react';
import { MarkerToolId } from '../types/journal';

interface MarkerToolIllustrationProps {
  toolId: MarkerToolId;
  imageUrl?: string;
}

/**
 * Cleanly illustrated vertical writing instruments matching Marker_1, Marker_3, Marker_5, Marker_8:
 * 1. Chunky white & black permanent Marker
 * 2. Sleek black & gold executive Pen
 * 3. Classic yellow #2 wooden Pencil with pink eraser
 */
export const MarkerToolIllustration: React.FC<MarkerToolIllustrationProps> = ({
  toolId,
  imageUrl,
}) => {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={toolId}
        className="w-full h-full object-contain pointer-events-none select-none"
      />
    );
  }

  if (toolId === 'marker') {
    return (
      <svg
        viewBox="0 0 90 420"
        className="w-full h-full max-h-[82vh] block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mk-body" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#D7D9DF" />
            <stop offset="28%" stopColor="#F8F9FB" />
            <stop offset="72%" stopColor="#EEF0F5" />
            <stop offset="100%" stopColor="#BFC3CC" />
          </linearGradient>
          <linearGradient id="mk-cap" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#141416" />
            <stop offset="35%" stopColor="#383A40" />
            <stop offset="75%" stopColor="#1B1C20" />
            <stop offset="100%" stopColor="#0C0C0E" />
          </linearGradient>
        </defs>

        {/* Felt bullet tip */}
        <path
          d="M36 42 C36 22 41 14 45 14 C49 14 54 22 54 42 Z"
          fill="#26272B"
        />
        <path d="M40 38 C41 25 43 18 45 18" stroke="#52545C" strokeWidth="2" strokeLinecap="round" fill="none" />

        {/* Upper nib collar */}
        <path d="M31 40 H59 L62 76 H28 Z" fill="url(#mk-cap)" />
        <rect x="24" y="74" width="42" height="10" rx="2" fill="#2A2C32" />

        {/* Ribbed grip collar */}
        <rect x="17" y="82" width="56" height="36" rx="5" fill="url(#mk-cap)" />
        {[24, 32, 40, 48, 56, 64].map((rx) => (
          <line
            key={rx}
            x1={rx}
            y1="86"
            x2={rx}
            y2="114"
            stroke="#4B4E56"
            strokeWidth="1.5"
            strokeOpacity="0.45"
          />
        ))}

        {/* White marker barrel */}
        <path
          d="M17 118 H73 V390 C73 402 64 408 45 408 C26 408 17 402 17 390 Z"
          fill="url(#mk-body)"
          stroke="#C2C5CE"
          strokeWidth="1"
        />

        {/* Subtle barrel label */}
        <rect x="20" y="164" width="50" height="22" rx="2" fill="#1C1D20" />
        <text
          x="45"
          y="179"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="11.5"
          fontWeight="800"
          letterSpacing="0.8"
          fontFamily="DM Sans, sans-serif"
        >
          MARKER
        </text>
        <text
          x="45"
          y="228"
          textAnchor="middle"
          fill="#2B2D33"
          fontSize="7.2"
          fontWeight="600"
          fontFamily="DM Sans, sans-serif"
        >
          MARKS ON
        </text>
        <text
          x="45"
          y="238"
          textAnchor="middle"
          fill="#2B2D33"
          fontSize="7.2"
          fontWeight="600"
          fontFamily="DM Sans, sans-serif"
        >
          ANY SURFACE
        </text>
        {/* Soft glossy edge highlight */}
        <rect x="24" y="124" width="6" height="264" rx="3" fill="#FFFFFF" fillOpacity="0.55" />
      </svg>
    );
  }

  if (toolId === 'pen') {
    return (
      <svg
        viewBox="0 0 90 420"
        className="w-full h-full max-h-[82vh] block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="pen-body" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#121215" />
            <stop offset="32%" stopColor="#3B3D44" />
            <stop offset="68%" stopColor="#1A1B1F" />
            <stop offset="100%" stopColor="#09090B" />
          </linearGradient>
          <linearGradient id="pen-gold" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#9A7634" />
            <stop offset="38%" stopColor="#F6DFA0" />
            <stop offset="72%" stopColor="#C89F4E" />
            <stop offset="100%" stopColor="#7C5C24" />
          </linearGradient>
        </defs>

        {/* Fine steel ballpoint nib */}
        <polygon points="45,8 41.5,24 48.5,24" fill="#B5BCC7" />
        {/* Tapered metallic gold cone */}
        <polygon points="41.5,24 48.5,24 58,74 32,74" fill="url(#pen-gold)" />

        {/* Upper glossy black barrel */}
        <path d="M32 74 H58 L61 218 H29 Z" fill="url(#pen-body)" />

        {/* Double center gold rings */}
        <rect x="28.5" y="218" width="33" height="6" fill="url(#pen-gold)" />
        <rect x="28.5" y="224" width="33" height="5" fill="#17171B" />
        <rect x="28.5" y="229" width="33" height="7" fill="url(#pen-gold)" />

        {/* Lower glossy black cap barrel */}
        <path
          d="M29 236 H61 L58 386 C57 401 51 410 45 410 C39 410 33 401 32 386 Z"
          fill="url(#pen-body)"
        />

        {/* Bottom gold trim band */}
        <rect x="32.5" y="384" width="25" height="5.5" rx="2" fill="url(#pen-gold)" />

        {/* Metallic gold pocket clip on right side */}
        <path
          d="M57 386 C65 386 68 378 68 366 L69 276 C69 266 64 262 61 266 L61 278 C63 278 64 282 64 288 L63 364 C63 374 60 379 56 380 Z"
          fill="url(#pen-gold)"
        />

        {/* Glossy specular streak along barrel */}
        <path
          d="M38 82 L36 212 M36 244 L38 378"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeOpacity="0.22"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Classic yellow wooden #2 Pencil
  return (
    <svg
      viewBox="0 0 90 420"
      className="w-full h-full max-h-[82vh] block"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pc-wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#D6A468" />
          <stop offset="45%" stopColor="#F3D2A2" />
          <stop offset="100%" stopColor="#C89254" />
        </linearGradient>
        <linearGradient id="pc-ferrule" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3B9B4E" />
          <stop offset="35%" stopColor="#7FD868" />
          <stop offset="68%" stopColor="#4CAF50" />
          <stop offset="100%" stopColor="#2B7A3B" />
        </linearGradient>
      </defs>

      {/* Sharpened wood cone */}
      <polygon points="45,22 36,64 54,64" fill="url(#pc-wood)" />
      {/* Graphite tip */}
      <polygon points="45,22 41.8,37 48.2,37" fill="#32312E" />
      {/* Scalloped wood collar */}
      <path d="M36 64 Q39 60 42 64 Q45 60 48 64 Q51 60 54 64 L54 68 H36 Z" fill="#F3D2A2" />

      {/* 3-facet hexagonal yellow pencil body */}
      <rect x="36" y="64" width="5.5" height="292" fill="#F2BA00" />
      <rect x="41.5" y="64" width="7" height="292" fill="#FFDC1A" />
      <rect x="48.5" y="64" width="5.5" height="292" fill="#E6A900" />

      {/* Green & gold ribbed metal ferrule */}
      <rect x="35.5" y="356" width="19" height="26" rx="1.5" fill="url(#pc-ferrule)" />
      <rect x="35.5" y="362" width="19" height="3" fill="#F5D352" />
      <rect x="35.5" y="371" width="19" height="3" fill="#F5D352" />

      {/* Soft pink rubber eraser */}
      <path
        d="M36.5 382 H53.5 V395 C53.5 398.5 50.5 401 45 401 C39.5 401 36.5 398.5 36.5 395 Z"
        fill="#F28FA1"
      />
      <rect x="39" y="384" width="3" height="12" rx="1.5" fill="#F9B8C4" fillOpacity="0.65" />
    </svg>
  );
};
