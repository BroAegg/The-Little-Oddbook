import React from 'react';
import { DEFAULT_TAPE_THICKNESS, TAPE_REGISTRY } from '../data/tapeRegistry';

interface TapePatternsDefsProps {
  /** Namespace prefix so notebook & drawer SVGs never collide on pattern IDs */
  prefix?: string;
  /**
   * When true (default for live strips), anchors pattern vertically at y = -thickness/2
   * so tape drawn centered on y = 0 has top/bottom borders flush with the strip edges.
   * When false (e.g. drawer preview rect starting at y = 0), anchors at y = 0.
   */
  centeredY?: boolean;
  /** Strip thickness in SVG units */
  thickness?: number;
}

export function getTapeFillUrl(patternId: string, prefix = 'tape'): string {
  return `url(#${prefix}-${patternId})`;
}

/**
 * Reusable SVG <defs> for the 3 procedural washi tape patterns matching Tape_1..Tape_3.
 * Anchored at local x = 0 with userSpaceOnUse so pulling tape longer unrolls seamlessly
 * without ever stretching or distorting the texture.
 */
export const TapePatternsDefs: React.FC<TapePatternsDefsProps> = ({
  prefix = 'tape',
  centeredY = true,
  thickness = DEFAULT_TAPE_THICKNESS,
}) => {
  const yOrigin = centeredY ? -thickness / 2 : 0;
  // Scale factor relative to 46-unit canonical strip height
  const s = thickness / 46;

  return (
    <defs>
      {TAPE_REGISTRY.map((tape) => {
        const id = `${prefix}-${tape.id}`;

        if (tape.textureUrl) {
          return (
            <pattern
              key={id}
              id={id}
              patternUnits="userSpaceOnUse"
              x={0}
              y={yOrigin}
              width={tape.tileWidth * s}
              height={thickness}
            >
              <image
                href={tape.textureUrl}
                x="0"
                y="0"
                width={tape.tileWidth * s}
                height={thickness}
                preserveAspectRatio="xMidYMid slice"
              />
            </pattern>
          );
        }

        switch (tape.id) {
          case 'pastel-tartan': {
            const w = 112 * s;
            return (
              <pattern
                key={id}
                id={id}
                patternUnits="userSpaceOnUse"
                x={0}
                y={yOrigin}
                width={w}
                height={thickness}
              >
                <g transform={`scale(${s})`}>
                  {/* Warm cream washi base */}
                  <rect width="112" height="46" fill="#FBF6EA" />

                  {/* Vertical pastel plaid bands */}
                  <rect x="6" y="0" width="16" height="46" fill="#F6DF8E" fillOpacity="0.6" />
                  <rect x="34" y="0" width="18" height="46" fill="#AED5E4" fillOpacity="0.68" />
                  <rect x="60" y="0" width="13" height="46" fill="#9EC07C" fillOpacity="0.65" />
                  <rect x="86" y="0" width="16" height="46" fill="#F4B26E" fillOpacity="0.52" />

                  {/* Horizontal pastel plaid bands */}
                  <rect x="0" y="4" width="112" height="12" fill="#F4B26E" fillOpacity="0.46" />
                  <rect x="0" y="21" width="112" height="13" fill="#AED5E4" fillOpacity="0.42" />
                  <rect x="0" y="37" width="112" height="6" fill="#F6DF8E" fillOpacity="0.55" />

                  {/* Crisp orange tartan triple accent lines (vertical) */}
                  <line x1="11" y1="0" x2="11" y2="46" stroke="#EE8940" strokeWidth="1.6" strokeOpacity="0.85" />
                  <line x1="15" y1="0" x2="15" y2="46" stroke="#EE8940" strokeWidth="1.2" strokeOpacity="0.8" />
                  <line x1="91" y1="0" x2="91" y2="46" stroke="#EE8940" strokeWidth="1.6" strokeOpacity="0.85" />
                  <line x1="95" y1="0" x2="95" y2="46" stroke="#EE8940" strokeWidth="1.2" strokeOpacity="0.8" />

                  {/* Subtle cream-white & green-blue intersection threads */}
                  <line x1="43" y1="0" x2="43" y2="46" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.7" />
                  <line x1="66.5" y1="0" x2="66.5" y2="46" stroke="#7BA459" strokeWidth="1.2" strokeOpacity="0.6" />

                  {/* Horizontal tartan accent lines */}
                  <line x1="0" y1="8.5" x2="112" y2="8.5" stroke="#EE8940" strokeWidth="1.5" strokeOpacity="0.82" />
                  <line x1="0" y1="12.5" x2="112" y2="12.5" stroke="#EE8940" strokeWidth="1.1" strokeOpacity="0.75" />
                  <line x1="0" y1="27" x2="112" y2="27" stroke="#FFFFFF" strokeWidth="1.1" strokeOpacity="0.65" />
                  <line x1="0" y1="40" x2="112" y2="40" stroke="#8EB36C" strokeWidth="1.2" strokeOpacity="0.6" />
                </g>
              </pattern>
            );
          }

          case 'pink-floral-vine': {
            const w = 148 * s;
            const dotXs = Array.from({ length: 18 }, (_, i) => 4 + i * 8.2);
            return (
              <pattern
                key={id}
                id={id}
                patternUnits="userSpaceOnUse"
                x={0}
                y={yOrigin}
                width={w}
                height={thickness}
              >
                <g transform={`scale(${s})`}>
                  {/* Vintage ivory-cream base */}
                  <rect width="148" height="46" fill="#FAF2E8" />

                  {/* Top pink double-border with dotted trim */}
                  <rect x="0" y="0" width="148" height="2.2" fill="#E397AE" />
                  <line x1="0" y1="4.2" x2="148" y2="4.2" stroke="#D57392" strokeWidth="0.9" />
                  {dotXs.map((dx, idx) => (
                    <circle key={`td-${idx}`} cx={dx} cy={7.2} r="1.35" fill="#C96182" />
                  ))}
                  <line x1="0" y1="10.2" x2="148" y2="10.2" stroke="#E5A2B6" strokeWidth="0.85" />

                  {/* Bottom pink double-border with dotted trim */}
                  <line x1="0" y1="35.8" x2="148" y2="35.8" stroke="#E5A2B6" strokeWidth="0.85" />
                  {dotXs.map((dx, idx) => (
                    <circle key={`bd-${idx}`} cx={dx} cy={38.8} r="1.35" fill="#C96182" />
                  ))}
                  <line x1="0" y1="41.8" x2="148" y2="41.8" stroke="#D57392" strokeWidth="0.9" />
                  <rect x="0" y="43.8" width="148" height="2.2" fill="#E397AE" />

                  {/* Continuous gentle wavy olive-sage vine stem */}
                  <path
                    d="M0,23 C18,16 34,16 49,23 C65,30 82,30 98,23 C114,16 131,16 148,23"
                    fill="none"
                    stroke="#7E975B"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />

                  {/* Delicate paired sage leaves along the vine */}
                  {[
                    { x: 14, y: 19, rot: -32 },
                    { x: 24, y: 24, rot: 145 },
                    { x: 40, y: 20, rot: -20 },
                    { x: 58, y: 26, rot: 28 },
                    { x: 74, y: 24, rot: -145 },
                    { x: 88, y: 27, rot: 22 },
                    { x: 108, y: 19, rot: -34 },
                    { x: 122, y: 24, rot: 148 },
                    { x: 138, y: 20, rot: -18 },
                  ].map((leaf, idx) => (
                    <g
                      key={`lf-${idx}`}
                      transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.rot})`}
                    >
                      <path
                        d="M0,0 C3.5,-3 8.5,-2.5 11,0 C8.5,2.5 3.5,3 0,0 Z"
                        fill="#95AE6E"
                        stroke="#6C854B"
                        strokeWidth="0.45"
                      />
                    </g>
                  ))}

                  {/* Tiny repeating pink 5-petal vintage blossoms */}
                  {[
                    { x: 28, y: 16.5, sc: 0.95 },
                    { x: 52, y: 29.5, sc: 0.88 },
                    { x: 76, y: 18, sc: 1.0 },
                    { x: 102, y: 29.2, sc: 0.92 },
                    { x: 128, y: 16.8, sc: 0.96 },
                  ].map((fl, idx) => (
                    <g
                      key={`fl-${idx}`}
                      transform={`translate(${fl.x}, ${fl.y}) scale(${fl.sc})`}
                    >
                      <circle cx="0" cy="-2.8" r="2.1" fill="#EE87A7" />
                      <circle cx="2.7" cy="-0.9" r="2.1" fill="#EE87A7" />
                      <circle cx="1.7" cy="2.3" r="2.1" fill="#E67397" />
                      <circle cx="-1.7" cy="2.3" r="2.1" fill="#E67397" />
                      <circle cx="-2.7" cy="-0.9" r="2.1" fill="#EE87A7" />
                      <circle cx="0" cy="0" r="1.45" fill="#F8DE88" />
                    </g>
                  ))}
                </g>
              </pattern>
            );
          }

          case 'lime-gingham':
          default: {
            const cell = 15.333 * s; // 3 full gingham rows fit neatly across 46px height
            const tileW = cell * 2;
            const tileH = cell * 2;
            return (
              <pattern
                key={id}
                id={id}
                patternUnits="userSpaceOnUse"
                x={0}
                y={yOrigin}
                width={tileW}
                height={tileH}
              >
                <rect width={tileW} height={tileH} fill="#FFFFFF" />
                <rect x="0" y="0" width={cell} height={tileH} fill="#87C93B" fillOpacity="0.52" />
                <rect x="0" y="0" width={tileW} height={cell} fill="#87C93B" fillOpacity="0.52" />
                <rect x="0" y="0" width={cell} height={cell} fill="#76BC27" fillOpacity="0.48" />
              </pattern>
            );
          }
        }
      })}
    </defs>
  );
};
