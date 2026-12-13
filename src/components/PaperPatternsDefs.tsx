import React from 'react';
import { PAPER_REGISTRY } from '../data/paperRegistry';

interface PaperPatternsDefsProps {
  /** Namespace prefix so multiple SVGs on the page never collide on pattern IDs */
  prefix?: string;
}

export function getPatternFillUrl(patternId: string, prefix = 'paper'): string {
  return `url(#${prefix}-${patternId})`;
}

/**
 * Reusable SVG <defs> providing all 6 procedural paper patterns
 * (or <image> tiles if a custom PNG textureUrl is configured in paperRegistry.ts).
 */
export const PaperPatternsDefs: React.FC<PaperPatternsDefsProps> = ({
  prefix = 'paper',
}) => {
  return (
    <defs>
      {PAPER_REGISTRY.map((pat) => {
        const id = `${prefix}-${pat.id}`;

        // Future PNG texture swap-in path
        if (pat.textureUrl) {
          return (
            <pattern
              key={id}
              id={id}
              patternUnits="userSpaceOnUse"
              width={pat.tileWidth}
              height={pat.tileHeight}
            >
              <image
                href={pat.textureUrl}
                x="0"
                y="0"
                width={pat.tileWidth}
                height={pat.tileHeight}
                preserveAspectRatio="xMidYMid slice"
              />
            </pattern>
          );
        }

        switch (pat.id) {
          case 'lavender-plaid':
            return (
              <pattern
                key={id}
                id={id}
                patternUnits="userSpaceOnUse"
                width={96}
                height={96}
              >
                {/* Soft lilac base */}
                <rect width="96" height="96" fill="#DDD3EC" />
                {/* Wide lavender vertical & horizontal tartan bands */}
                <rect x="26" y="0" width="30" height="96" fill="#AE99D1" fillOpacity="0.62" />
                <rect x="0" y="26" width="96" height="30" fill="#AE99D1" fillOpacity="0.62" />
                {/* Secondary subtle bands */}
                <rect x="0" y="0" width="12" height="96" fill="#C2B1DF" fillOpacity="0.45" />
                <rect x="0" y="0" width="96" height="12" fill="#C2B1DF" fillOpacity="0.45" />
                <rect x="74" y="0" width="10" height="96" fill="#C7B8E2" fillOpacity="0.4" />
                <rect x="0" y="74" width="96" height="10" fill="#C7B8E2" fillOpacity="0.4" />
                {/* Deep violet double threads */}
                <line x1="34" y1="0" x2="34" y2="96" stroke="#856BB3" strokeWidth="2" strokeOpacity="0.7" />
                <line x1="48" y1="0" x2="48" y2="96" stroke="#856BB3" strokeWidth="2" strokeOpacity="0.7" />
                <line x1="0" y1="34" x2="96" y2="34" stroke="#856BB3" strokeWidth="2" strokeOpacity="0.7" />
                <line x1="0" y1="48" x2="96" y2="48" stroke="#856BB3" strokeWidth="2" strokeOpacity="0.7" />
                {/* Crisp cream-white accent threads */}
                <line x1="41" y1="0" x2="41" y2="96" stroke="#F8F5FC" strokeWidth="1.5" strokeOpacity="0.9" />
                <line x1="0" y1="41" x2="96" y2="41" stroke="#F8F5FC" strokeWidth="1.5" strokeOpacity="0.9" />
                <line x1="18" y1="0" x2="18" y2="96" stroke="#8D75B8" strokeWidth="1" strokeOpacity="0.45" />
                <line x1="0" y1="18" x2="96" y2="18" stroke="#8D75B8" strokeWidth="1" strokeOpacity="0.45" />
                <line x1="88" y1="0" x2="88" y2="96" stroke="#F8F5FC" strokeWidth="1" strokeOpacity="0.6" />
                <line x1="0" y1="88" x2="96" y2="88" stroke="#F8F5FC" strokeWidth="1" strokeOpacity="0.6" />
              </pattern>
            );

          case 'sage-pink-stripes':
            return (
              <pattern
                key={id}
                id={id}
                patternUnits="userSpaceOnUse"
                width={72}
                height={120}
              >
                {/* Pastel blush pink base */}
                <rect width="72" height="120" fill="#F4C9D1" />
                {/* Soft brushstroke highlight in pink */}
                <path
                  d="M2,0 C4,35 1,80 3,120 L11,120 C12,82 9,36 11,0 Z"
                  fill="#F8D8DE"
                  fillOpacity="0.65"
                />
                {/* Hand-painted sage stripe 1 (organic edges) */}
                <path
                  d="M14,0 C12.5,24 15.5,48 13.8,76 C12.5,96 14.8,110 14,120 L31,120 C32.4,98 29.8,70 31.6,42 C32.6,22 30.2,8 31,0 Z"
                  fill="#7D9A67"
                />
                <path
                  d="M17,0 C16,32 18,75 17,120 L22,120 C23,78 21,34 22,0 Z"
                  fill="#8CA876"
                  fillOpacity="0.55"
                />
                {/* Hand-painted sage stripe 2 */}
                <path
                  d="M50,0 C51.6,28 48.8,56 50.6,86 C51.4,102 49.4,112 50,120 L67,120 C65.8,95 68.4,65 66.5,35 C65.6,18 67.8,6 67,0 Z"
                  fill="#7B9865"
                />
                <path
                  d="M55,0 C56,40 53.5,82 55,120 L60,120 C61,80 58.5,38 60,0 Z"
                  fill="#8AA674"
                  fillOpacity="0.5"
                />
              </pattern>
            );

          case 'navy-cream-checker':
            return (
              <pattern
                key={id}
                id={id}
                patternUnits="userSpaceOnUse"
                width={68}
                height={68}
              >
                <rect width="68" height="68" fill="#F8F2D6" />
                <rect x="0" y="0" width="34" height="34" fill="#0B3B66" />
                <rect x="34" y="34" width="34" height="34" fill="#0B3B66" />
              </pattern>
            );

          case 'maroon-polka':
            return (
              <pattern
                key={id}
                id={id}
                patternUnits="userSpaceOnUse"
                width={112}
                height={112}
              >
                <rect width="112" height="112" fill="#820917" />
                {/* Scattered tiny crisp warm-white polka dots */}
                {[
                  [14, 16, 2.5],
                  [44, 10, 2.2],
                  [78, 18, 2.6],
                  [102, 8, 2.1],
                  [26, 36, 2.3],
                  [62, 32, 2.5],
                  [94, 42, 2.4],
                  [10, 56, 2.2],
                  [42, 58, 2.6],
                  [74, 54, 2.2],
                  [104, 68, 2.5],
                  [22, 82, 2.6],
                  [56, 78, 2.2],
                  [86, 86, 2.5],
                  [12, 102, 2.3],
                  [40, 100, 2.4],
                  [68, 104, 2.6],
                  [98, 102, 2.1],
                  [32, 22, 1.9],
                  [84, 30, 1.9],
                  [50, 46, 2.0],
                  [18, 68, 2.0],
                  [70, 72, 2.0],
                ].map(([cx, cy, r], idx) => (
                  <circle key={idx} cx={cx} cy={cy} r={r} fill="#FAF7F0" />
                ))}
              </pattern>
            );

          case 'cream-blue-stars':
            return (
              <pattern
                key={id}
                id={id}
                patternUnits="userSpaceOnUse"
                width={132}
                height={132}
              >
                <rect width="132" height="132" fill="#FCF5E5" />
                {[
                  { x: 24, y: 24, rot: -14, s: 1.0 },
                  { x: 84, y: 18, rot: 22, s: 0.94 },
                  { x: 118, y: 54, rot: -26, s: 0.96 },
                  { x: 52, y: 56, rot: 12, s: 1.04 },
                  { x: 16, y: 80, rot: 28, s: 0.95 },
                  { x: 92, y: 86, rot: -10, s: 1.0 },
                  { x: 42, y: 112, rot: -20, s: 0.96 },
                  { x: 114, y: 118, rot: 16, s: 0.9 },
                ].map((star, idx) => (
                  <g
                    key={idx}
                    transform={`translate(${star.x}, ${star.y}) rotate(${star.rot}) scale(${star.s})`}
                  >
                    {/* Slightly quirky hand-drawn 5-point star */}
                    <path
                      d="M0,-12 L3.4,-3.8 L12.2,-3.2 L5.1,2.4 L7.6,11.2 L0,6.2 L-7.8,11.4 L-5.2,2.5 L-12.4,-2.8 L-3.6,-3.7 Z"
                      fill="#23307C"
                    />
                  </g>
                ))}
              </pattern>
            );

          case 'yellow-gingham':
          default:
            return (
              <pattern
                key={id}
                id={id}
                patternUnits="userSpaceOnUse"
                width={52}
                height={52}
              >
                {/* Warm cream base */}
                <rect width="52" height="52" fill="#FBF6E2" />
                {/* Vertical buttercup band */}
                <rect x="0" y="0" width="26" height="52" fill="#F5D867" fillOpacity="0.58" />
                {/* Horizontal buttercup band */}
                <rect x="0" y="0" width="52" height="26" fill="#F5D867" fillOpacity="0.58" />
                {/* Subtle deeper intersection tone */}
                <rect x="0" y="0" width="26" height="26" fill="#EFC83F" fillOpacity="0.42" />
                {/* Very subtle paper linen flecks */}
                <circle cx="14" cy="39" r="0.6" fill="#DFC467" fillOpacity="0.35" />
                <circle cx="40" cy="12" r="0.6" fill="#DFC467" fillOpacity="0.35" />
              </pattern>
            );
        }
      })}
    </defs>
  );
};
