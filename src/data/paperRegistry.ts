import { PaperPatternDef } from '../types/journal';

/**
 * Paper pattern registry.
 * Each pattern renders via procedural SVG in PaperPatternsDefs.tsx,
 * or automatically switches to an <image> fill if `textureUrl` is populated later.
 */
export const PAPER_REGISTRY: PaperPatternDef[] = [
  {
    id: 'lavender-plaid',
    name: 'Lavender Plaid',
    description: 'Soft lilac and violet woven tartan',
    tileWidth: 96,
    tileHeight: 96,
    accentColor: '#A992CF',
  },
  {
    id: 'sage-pink-stripes',
    name: 'Sage & Blush Stripes',
    description: 'Hand-painted sage green and pastel pink vertical stripes',
    tileWidth: 72,
    tileHeight: 120,
    accentColor: '#7F9E68',
  },
  {
    id: 'navy-cream-checker',
    name: 'Navy Checkerboard',
    description: 'Classic deep navy and warm cream checkerboard',
    tileWidth: 68,
    tileHeight: 68,
    accentColor: '#0F3C66',
  },
  {
    id: 'maroon-polka',
    name: 'Crimson Polka Dots',
    description: 'Deep maroon paper scattered with tiny cream polka dots',
    tileWidth: 112,
    tileHeight: 112,
    accentColor: '#820A19',
  },
  {
    id: 'cream-blue-stars',
    name: 'Midnight Stars',
    description: 'Warm cream paper with scattered hand-drawn indigo stars',
    tileWidth: 132,
    tileHeight: 132,
    accentColor: '#25317D',
  },
  {
    id: 'yellow-gingham',
    name: 'Buttercup Gingham',
    description: 'Warm yellow and cream picnic gingham plaid',
    tileWidth: 56,
    tileHeight: 56,
    accentColor: '#F3D25B',
  },
];

export const PAPER_MAP: Record<string, PaperPatternDef> = Object.fromEntries(
  PAPER_REGISTRY.map((p) => [p.id, p])
);

export function getPaperPattern(patternId: string): PaperPatternDef {
  return PAPER_MAP[patternId] ?? PAPER_REGISTRY[0];
}
