import React, { useRef } from 'react';

interface RainbowColorSliderProps {
  color: string;
  onChangeColor: (hex: string) => void;
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hexToHueRatio(hex: string): number | null {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d < 0.05) return null; // grayscale (black/white)

  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h = (h * 60 + 360) % 360;

  // Gradient runs top (360° red/magenta) down to bottom (0° red):
  // t = 0 => 360° (red-magenta top), t = 0.5 => 180° (cyan middle), t = 1 => 0° (red bottom)
  return 1 - h / 360;
}

/**
 * Right-edge vertical white capsule rainbow hue slider matching Marker_3..Marker_10,
 * plus 2 subtle quick-ink dots (Charcoal Black & Paper White) right underneath.
 */
export const RainbowColorSlider: React.FC<RainbowColorSliderProps> = ({
  color,
  onChangeColor,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const pickFromClientY = (clientY: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    // Top = 355° (red/magenta) -> purple -> blue -> cyan (0.5) -> green -> yellow -> orange -> bottom = 0° (red)
    const hue = (1 - t) * 355;
    onChangeColor(hslToHex(hue, 92, 50));
  };

  const hueRatio = hexToHueRatio(color);
  const thumbTopPct = hueRatio !== null ? Math.max(0, Math.min(100, hueRatio * 100)) : 50;
  const isBlack = color.toLowerCase() === '#1e1e1e';
  const isWhite = color.toLowerCase() === '#ffffff';

  return (
    <div
      className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 z-[60] flex flex-col items-center gap-2.5 pointer-events-auto"
      aria-label="Ink color picker"
    >
      {/* White capsule container matching Marker_3..10 */}
      <div className="bg-white px-2.5 py-3 shadow-[0_3px_12px_rgba(60,45,30,0.14)] flex flex-col items-center">
        <div
          ref={trackRef}
          onPointerDown={(e) => {
            e.stopPropagation();
            draggingRef.current = true;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            pickFromClientY(e.clientY);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            e.stopPropagation();
            pickFromClientY(e.clientY);
          }}
          onPointerUp={(e) => {
            draggingRef.current = false;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // ignore
            }
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className="relative w-[8px] h-[230px] sm:h-[268px] rounded-full cursor-pointer touch-none"
          style={{
            background:
              'linear-gradient(to bottom, #FF1F3D 0%, #FF00C8 14%, #8A00FF 28%, #0066FF 41%, #00E5FF 52%, #1FE63B 65%, #FFE600 79%, #FF7B00 90%, #E61919 100%)',
          }}
        >
          {/* Draggable horizontal pill thumb reflecting active color */}
          <div
            className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-[22px] h-[8px] rounded-full border-2 border-white shadow-[0_1px_4px_rgba(0,0,0,0.3)] pointer-events-none transition-[background-color] duration-75"
            style={{
              top: `${thumbTopPct}%`,
              backgroundColor: hueRatio !== null ? color : '#18E0D8',
              opacity: hueRatio !== null ? 1 : 0.45,
            }}
          />
        </div>
      </div>

      {/* Subtle quick-ink dots: Charcoal Black (#1E1E1E) and Paper White (#FFFFFF) */}
      <div className="flex flex-col items-center gap-1.5 bg-white/90 px-2 py-2 rounded-full shadow-[0_2px_8px_rgba(60,45,30,0.12)]">
        <button
          type="button"
          onClick={() => onChangeColor('#1E1E1E')}
          title="Charcoal Black ink"
          aria-label="Charcoal Black ink"
          aria-pressed={isBlack}
          className={`w-4 h-4 rounded-full bg-[#1E1E1E] cursor-pointer transition-transform hover:scale-110 ${
            isBlack ? 'ring-2 ring-[#7A89E6] ring-offset-1 scale-110' : ''
          }`}
        />
        <button
          type="button"
          onClick={() => onChangeColor('#FFFFFF')}
          title="Paper White ink"
          aria-label="Paper White ink"
          aria-pressed={isWhite}
          className={`w-4 h-4 rounded-full bg-[#FFFFFF] border border-[#C6BEB0] cursor-pointer transition-transform hover:scale-110 ${
            isWhite ? 'ring-2 ring-[#7A89E6] ring-offset-1 scale-110' : ''
          }`}
        />
      </div>
    </div>
  );
};
