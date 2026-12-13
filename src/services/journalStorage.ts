import {
  JournalBook,
  JournalPreferences,
  NotebookSpread,
  PageLayer,
} from '../types/journal';
import { generateId, nowIso } from '../utils/id';

const BOOK_STORAGE_KEY = 'the-little-oddbook:book:v3';
const PREFS_STORAGE_KEY = 'the-little-oddbook:prefs:v2';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function ensureUuid(id: unknown): string {
  return typeof id === 'string' && UUID_REGEX.test(id) ? id : generateId();
}

function ensureIso(ts: unknown, fallback: string): string {
  if (typeof ts === 'string' && !Number.isNaN(Date.parse(ts))) {
    return ts;
  }
  if (typeof ts === 'number' && Number.isFinite(ts)) {
    return new Date(ts).toISOString();
  }
  return fallback;
}

export function createDefaultBook(spreadCount = 5): JournalBook {
  const timestamp = nowIso();
  const spreads: NotebookSpread[] = Array.from(
    { length: spreadCount },
    (_, idx) => ({
      id: generateId(),
      orderIndex: idx,
      layers: [],
      createdAt: timestamp,
      updatedAt: timestamp,
    })
  );

  return {
    id: generateId(),
    title: 'My Little Oddbook',
    currentSpreadIndex: 0,
    spreads,
    createdAt: timestamp,
    updatedAt: timestamp,
    schemaVersion: 2,
  };
}

/**
 * Async persistence contract for journal data.
 * Swap `LocalJournalStorageAdapter` for a `SupabaseJournalStorageAdapter`
 * (using `@supabase/supabase-js`) without touching canvas, store, or UI code.
 */
export interface JournalStorageAdapter {
  loadBook(bookId?: string): Promise<JournalBook | null>;
  saveBook(book: JournalBook): Promise<void>;
  deleteBook(bookId: string): Promise<void>;
  loadPreferences(): Promise<JournalPreferences>;
  savePreferences(prefs: JournalPreferences): Promise<void>;
}

function getSafeStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function normalizeLayer(raw: unknown, fallbackTs: string): PageLayer | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const createdAt = ensureIso(obj.createdAt, fallbackTs);
  const updatedAt = ensureIso(obj.updatedAt, createdAt);
  const id = ensureUuid(obj.id);

  if (
    obj.type === 'paper' &&
    typeof obj.patternId === 'string' &&
    Array.isArray(obj.vertices) &&
    typeof obj.x === 'number' &&
    typeof obj.y === 'number' &&
    typeof obj.rotation === 'number'
  ) {
    const rawHoles = Array.isArray(obj.holes) ? obj.holes : undefined;
    const holes = rawHoles
      ? rawHoles
          .filter((ring): ring is unknown[] => Array.isArray(ring) && ring.length >= 3)
          .map((ring) =>
            ring.map((v) => ({
              x: Number((v as { x?: number }).x ?? 0),
              y: Number((v as { y?: number }).y ?? 0),
            }))
          )
      : undefined;

    return {
      id,
      type: 'paper',
      patternId: obj.patternId,
      vertices: obj.vertices.map((v) => ({
        x: Number((v as { x?: number }).x ?? 0),
        y: Number((v as { y?: number }).y ?? 0),
      })),
      ...(holes && holes.length > 0 ? { holes } : {}),
      x: obj.x,
      y: obj.y,
      rotation: obj.rotation,
      createdAt,
      updatedAt,
    };
  }

  if (
    (obj.type === 'markerStroke' || obj.kind === 'markerStroke') &&
    typeof obj.color === 'string' &&
    Array.isArray(obj.points)
  ) {
    const tool =
      obj.tool === 'pen' || obj.tool === 'pencil' ? obj.tool : 'marker';
    const strokeWidth =
      typeof obj.strokeWidth === 'number'
        ? obj.strokeWidth
        : typeof obj.width === 'number'
        ? obj.width
        : 14;
    return {
      id,
      type: 'markerStroke',
      kind: 'markerStroke',
      tool,
      color: obj.color,
      strokeWidth,
      points: obj.points.map((p) => ({
        x: Number((p as { x?: number }).x ?? 0),
        y: Number((p as { y?: number }).y ?? 0),
      })),
      zIndex: typeof obj.zIndex === 'number' ? obj.zIndex : 30,
      createdAt,
      updatedAt,
    };
  }

  if (
    (obj.type === 'markerText' || obj.kind === 'markerText') &&
    typeof obj.text === 'string' &&
    typeof obj.fontFamily === 'string' &&
    typeof obj.color === 'string' &&
    typeof obj.x === 'number' &&
    typeof obj.y === 'number'
  ) {
    const tool =
      obj.tool === 'pen' || obj.tool === 'pencil' ? obj.tool : 'marker';
    return {
      id,
      type: 'markerText',
      kind: 'markerText',
      text: obj.text,
      tool,
      fontFamily: obj.fontFamily,
      color: obj.color,
      x: obj.x,
      y: obj.y,
      fontSize: typeof obj.fontSize === 'number' ? obj.fontSize : 32,
      rotation: typeof obj.rotation === 'number' ? obj.rotation : 0,
      zIndex: typeof obj.zIndex === 'number' ? obj.zIndex : 30,
      createdAt,
      updatedAt,
    };
  }

  if (
    (obj.type === 'tape' || obj.kind === 'tape') &&
    (typeof obj.patternId === 'string' || typeof obj.tapeId === 'string') &&
    obj.start &&
    obj.end
  ) {
    const start = obj.start as { x?: number; y?: number };
    const end = obj.end as { x?: number; y?: number };
    const endStyle = obj.endStyle === 'zigzag' ? 'zigzag' : 'straight';
    const thickness =
      typeof obj.thickness === 'number'
        ? obj.thickness
        : typeof obj.width === 'number'
        ? obj.width
        : 46;
    return {
      id,
      type: 'tape',
      kind: 'tape',
      patternId:
        typeof obj.patternId === 'string'
          ? obj.patternId
          : String(obj.tapeId),
      start: { x: Number(start.x ?? 0), y: Number(start.y ?? 0) },
      end: { x: Number(end.x ?? 0), y: Number(end.y ?? 0) },
      thickness,
      endStyle,
      zIndex: typeof obj.zIndex === 'number' ? obj.zIndex : 10,
      createdAt,
      updatedAt,
    };
  }

  if (
    obj.type === 'memorabilia' &&
    typeof obj.itemId === 'string' &&
    typeof obj.x === 'number' &&
    typeof obj.y === 'number' &&
    typeof obj.rotation === 'number' &&
    typeof obj.scale === 'number'
  ) {
    return {
      id,
      type: 'memorabilia',
      itemId: obj.itemId,
      x: obj.x,
      y: obj.y,
      rotation: obj.rotation,
      scale: obj.scale,
      createdAt,
      updatedAt,
    };
  }

  return null;
}

function normalizeBook(raw: unknown): JournalBook | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.spreads) || obj.spreads.length === 0) return null;

  const fallbackTs = nowIso();
  const createdAt = ensureIso(obj.createdAt, fallbackTs);
  const updatedAt = ensureIso(obj.updatedAt, createdAt);

  const spreads: NotebookSpread[] = obj.spreads.map((sp, idx) => {
    const spObj = (sp && typeof sp === 'object' ? sp : {}) as Record<string, unknown>;
    const spCreated = ensureIso(spObj.createdAt, createdAt);
    const spUpdated = ensureIso(spObj.updatedAt, spCreated);
    const rawLayers = Array.isArray(spObj.layers) ? spObj.layers : [];
    const layers = rawLayers
      .map((l) => normalizeLayer(l, spCreated))
      .filter((l): l is PageLayer => l !== null);

    return {
      id: ensureUuid(spObj.id),
      orderIndex: typeof spObj.orderIndex === 'number' ? spObj.orderIndex : idx,
      layers,
      createdAt: spCreated,
      updatedAt: spUpdated,
    };
  });

  const currentSpreadIndex = Math.max(
    0,
    Math.min(
      spreads.length - 1,
      typeof obj.currentSpreadIndex === 'number' ? obj.currentSpreadIndex : 0
    )
  );

  return {
    id: ensureUuid(obj.id),
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title : 'My Little Oddbook',
    currentSpreadIndex,
    spreads,
    createdAt,
    updatedAt,
    schemaVersion: 2,
  };
}

/**
 * Browser `localStorage` implementation of `JournalStorageAdapter`.
 * Keeps all persistence strictly JSON-serializable and build/SSR safe.
 */
export class LocalJournalStorageAdapter implements JournalStorageAdapter {
  async loadBook(bookId?: string): Promise<JournalBook | null> {
    const storage = getSafeStorage();
    if (!storage) return null;

    try {
      const raw = storage.getItem(BOOK_STORAGE_KEY);
      if (raw) {
        const parsed = normalizeBook(JSON.parse(raw));
        if (parsed && (!bookId || parsed.id === bookId)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('[journalStorage] Failed to load book:', err);
      return null;
    }

    return null;
  }

  async saveBook(book: JournalBook): Promise<void> {
    const storage = getSafeStorage();
    if (!storage) return;
    try {
      const payload: JournalBook = {
        ...book,
        updatedAt: book.updatedAt || nowIso(),
        schemaVersion: 2,
      };
      storage.setItem(BOOK_STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      console.error('[journalStorage] Failed to save book:', err);
    }
  }

  async deleteBook(bookId: string): Promise<void> {
    const storage = getSafeStorage();
    if (!storage) return;
    try {
      const current = await this.loadBook();
      if (current && current.id === bookId) {
        storage.removeItem(BOOK_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }

  async loadPreferences(): Promise<JournalPreferences> {
    const storage = getSafeStorage();
    if (!storage) return { muted: false };
    try {
      const raw = storage.getItem(PREFS_STORAGE_KEY);
      if (!raw) return { muted: false };
      const parsed = JSON.parse(raw) as Partial<JournalPreferences>;
      return { muted: Boolean(parsed.muted) };
    } catch {
      return { muted: false };
    }
  }

  async savePreferences(prefs: JournalPreferences): Promise<void> {
    const storage = getSafeStorage();
    if (!storage) return;
    try {
      storage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ muted: Boolean(prefs.muted) })
      );
    } catch {
      // Ignore storage errors
    }
  }
}

/**
 * Active storage adapter singleton.
 * To migrate to Supabase later, export a `SupabaseJournalStorageAdapter` here
 * implementing `JournalStorageAdapter` (e.g., reading VITE_SUPABASE_URL/ANON_KEY).
 */
export const journalStorage: JournalStorageAdapter =
  new LocalJournalStorageAdapter();
