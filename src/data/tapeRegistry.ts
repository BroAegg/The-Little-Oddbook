export interface TapePatternDef {
  id: string;
  name: string;
  description: string;
  /** Optional PNG/WebP texture URL (e.g. Supabase Storage) for future swap-in */
  textureUrl?: string;
  /** Seamless horizontal tile length in SVG logical units */
  tileWidth: number;
  /** Default tape strip thickness in SVG logical units */
  defaultThickness: number;
  accentColor: string;
}

export const DEFAULT_TAPE_THICKNESS = 46;

/**
 * Modular Washi Tape pattern registry.
 * Custom PNG textures can be swapped in via `textureUrl` without touching canvas logic.
 */
export const TAPE_REGISTRY: TapePatternDef[] = [
  {
    id: 'pastel-tartan',
    name: 'Warm Pastel Tartan',
    description: 'Warm orange, soft sky blue, sage green, and cream tartan plaid',
    tileWidth: 112,
    defaultThickness: DEFAULT_TAPE_THICKNESS,
    accentColor: '#F29F58',
  },
  {
    id: 'pink-floral-vine',
    name: 'Vintage Pink Floral Vine',
    description: 'Cream washi with pink dotted borders and repeating leafy floral vines',
    tileWidth: 148,
    defaultThickness: DEFAULT_TAPE_THICKNESS,
    accentColor: '#DE7A99',
  },
  {
    id: 'lime-gingham',
    name: 'Fresh Lime Gingham',
    description: 'Vibrant lime green and white classic picnic gingham',
    tileWidth: 36,
    defaultThickness: DEFAULT_TAPE_THICKNESS,
    accentColor: '#86C938',
  },
];

export const TAPE_MAP: Record<string, TapePatternDef> = Object.fromEntries(
  TAPE_REGISTRY.map((t) => [t.id, t])
);

export function getTapePattern(patternId: string): TapePatternDef {
  return TAPE_MAP[patternId] ?? TAPE_REGISTRY[0];
}
