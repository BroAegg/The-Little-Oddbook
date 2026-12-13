import { MarkerToolId } from '../types/journal';

export interface MarkerFontDef {
  id: string;
  label: string;
  fontFamily: string;
  /** CSS font weight for crisp rendering */
  fontWeight?: number;
}

export interface MarkerToolDef {
  id: MarkerToolId;
  name: string;
  description: string;
  /** Optional PNG asset URL if replacing the illustrated SVG instrument later */
  imageUrl?: string;
  /** Default brush stroke width in SVG logical units */
  strokeWidth: number;
  /** Brush opacity in Freehand Draw mode */
  opacity: number;
  /** Whether to apply the textured graphite SVG filter */
  textured?: boolean;
  /** Tool-specific font choices for Text Mode */
  fonts: MarkerFontDef[];
}

export const MARKER_TOOLS: MarkerToolDef[] = [
  {
    id: 'marker',
    name: 'Marker',
    description: 'Bold smooth felt-tip permanent marker',
    strokeWidth: 16,
    opacity: 0.9,
    fonts: [
      { id: 'climate-crisis', label: 'Climate Crisis', fontFamily: '"Climate Crisis", sans-serif', fontWeight: 400 },
      { id: 'dangrek', label: 'Dangrek', fontFamily: '"Dangrek", sans-serif', fontWeight: 400 },
      { id: 'knewave', label: 'Knewave', fontFamily: '"Knewave", cursive', fontWeight: 400 },
      { id: 'sour-gummy', label: 'Sour Gummy', fontFamily: '"Sour Gummy", sans-serif', fontWeight: 500 },
    ],
  },
  {
    id: 'pen',
    name: 'Pen',
    description: 'Crisp fine black & gold ballpoint pen',
    strokeWidth: 3.2,
    opacity: 1.0,
    fonts: [
      { id: 'chivo', label: 'Chivo', fontFamily: '"Chivo", sans-serif', fontWeight: 400 },
      { id: 'cormorant', label: 'Cormorant', fontFamily: '"Cormorant", serif', fontWeight: 500 },
      { id: 'inconsolata', label: 'Inconsolata', fontFamily: '"Inconsolata", monospace', fontWeight: 500 },
      { id: 'rubik', label: 'Rubik', fontFamily: '"Rubik", sans-serif', fontWeight: 400 },
      { id: 'open-sans', label: 'Open Sans', fontFamily: '"Open Sans", sans-serif', fontWeight: 400 },
    ],
  },
  {
    id: 'pencil',
    name: 'Pencil',
    description: 'Classic #2 wooden pencil with textured graphite',
    strokeWidth: 4.6,
    opacity: 0.78,
    textured: true,
    fonts: [
      { id: 'caveat', label: 'Caveat', fontFamily: '"Caveat", cursive', fontWeight: 600 },
      { id: 'patrick-hand', label: 'Patrick Hand', fontFamily: '"Patrick Hand", cursive', fontWeight: 400 },
      { id: 'shadows-into-light', label: 'Shadows Into Light', fontFamily: '"Shadows Into Light", cursive', fontWeight: 400 },
      { id: 'indie-flower', label: 'Indie Flower', fontFamily: '"Indie Flower", cursive', fontWeight: 400 },
      { id: 'gaegu', label: 'Gaegu', fontFamily: '"Gaegu", cursive', fontWeight: 700 },
    ],
  },
];

export const MARKER_TOOL_MAP: Record<MarkerToolId, MarkerToolDef> = {
  marker: MARKER_TOOLS[0],
  pen: MARKER_TOOLS[1],
  pencil: MARKER_TOOLS[2],
};

export function getMarkerTool(toolId: MarkerToolId): MarkerToolDef {
  return MARKER_TOOL_MAP[toolId] ?? MARKER_TOOLS[0];
}
