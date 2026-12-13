import { create } from 'zustand';
import { getMarkerTool } from '../data/markerRegistry';
import {
  DEFAULT_TAPE_THICKNESS,
  getTapePattern,
} from '../data/tapeRegistry';
import {
  createDefaultBook,
  journalStorage,
} from '../services/journalStorage';
import {
  CropMarquee,
  CutInteractionMode,
  GluedPaperLayer,
  JournalBook,
  MarkerEditorSession,
  MarkerMode,
  MarkerStrokeLayer,
  MarkerTextDraft,
  MarkerTextLayer,
  MarkerToolId,
  NotebookSpread,
  PaperEditorSession,
  PaperPiece,
  PaperToolId,
  PenPath,
  Point,
  SidebarTabId,
  TapeEditorSession,
  TapeEndStyle,
  TapeLayer,
} from '../types/journal';
import { generateId, nowIso } from '../utils/id';
import {
  computeGlueCoverage,
  createCirclePenPath,
  createRectVertices,
  cropPieceWithMarquee,
  cutPieceWithPenPath,
  getBoundingBox,
  getWorldPolygon,
  polygonCentroid,
} from '../utils/polygonMath';
import { sfx } from '../utils/soundEffects';

const GLUE_COVERAGE_THRESHOLD = 0.36;

function createEmptyPenPath(): PenPath {
  return { anchors: [], closed: false };
}

function clonePiece(p: PaperPiece): PaperPiece {
  return {
    ...p,
    vertices: p.vertices.map((v) => ({ x: v.x, y: v.y })),
    ...(p.holes
      ? { holes: p.holes.map((ring) => ring.map((v) => ({ x: v.x, y: v.y }))) }
      : {}),
  };
}

function createEmptyEditor(): PaperEditorSession {
  return {
    active: false,
    tool: 'glue',
    pieces: [],
    selectedPieceId: null,
    isScribblingGlue: false,
    glueStrokes: [],
    glueCoverage: 0,
    settlingPieceId: null,
    cropMarquee: null,
    penPath: createEmptyPenPath(),
    cutMode: 'pen',
    history: [],
  };
}

function createEmptyTapeEditor(endStyle: TapeEndStyle = 'straight'): TapeEditorSession {
  return {
    active: false,
    patternId: 'lime-gingham',
    endStyle,
    draft: null,
    isPulling: false,
  };
}

function createEmptyMarkerEditor(
  tool: MarkerToolId = 'marker',
  color = '#18E0D8'
): MarkerEditorSession {
  return {
    active: false,
    mode: null,
    tool,
    color,
    drawerOpen: false,
    drawerView: 'tools',
    fontPickerTool: tool,
    textModalOpen: false,
    draftText: null,
    draftStrokes: [],
    modeHintPulse: 0,
  };
}

function makeDefaultMarquee(piece: PaperPiece | undefined): CropMarquee {
  if (!piece) {
    return { x: 760, y: 340, width: 260, height: 220, rotation: -18 };
  }
  const worldPoly = getWorldPolygon(piece);
  const center = polygonCentroid(worldPoly);
  const bbox = getBoundingBox(worldPoly);
  return {
    x: center.x - Math.min(40, bbox.width * 0.1),
    y: center.y - Math.min(45, bbox.height * 0.12),
    width: Math.max(120, Math.min(280, bbox.width * 0.62)),
    height: Math.max(110, Math.min(240, bbox.height * 0.44)),
    rotation: -24,
  };
}

/**
 * Serialize async saves sequentially, while starting immediately when idle
 * so synchronous localStorage adapters flush before any fast page reload.
 */
let activeSavePromise: Promise<void> | null = null;
let queuedBookSnapshot: JournalBook | null = null;

function flushBookSave(book: JournalBook) {
  const run = async () => {
    try {
      await journalStorage.saveBook(book);
    } catch {
      // Storage errors are non-fatal for active play
    } finally {
      activeSavePromise = null;
      if (queuedBookSnapshot) {
        const next = queuedBookSnapshot;
        queuedBookSnapshot = null;
        flushBookSave(next);
      }
    }
  };
  activeSavePromise = run();
}

function queueBookSave(book: JournalBook) {
  const snapshot: JournalBook = {
    ...book,
    updatedAt: book.updatedAt,
  };
  if (activeSavePromise) {
    queuedBookSnapshot = snapshot;
    return;
  }
  flushBookSave(snapshot);
}

let hydrateInFlight: Promise<void> | null = null;

function buildBookFromState(
  state: Pick<
    JournalStore,
    'bookId' | 'bookTitle' | 'bookCreatedAt' | 'currentSpreadIndex' | 'spreads'
  >,
  updatedAt: string
): JournalBook {
  return {
    id: state.bookId,
    title: state.bookTitle,
    currentSpreadIndex: state.currentSpreadIndex,
    spreads: state.spreads,
    createdAt: state.bookCreatedAt,
    updatedAt,
    schemaVersion: 2,
  };
}

interface JournalStore {
  hydrated: boolean;
  bookId: string;
  bookTitle: string;
  bookCreatedAt: string;
  bookUpdatedAt: string;
  spreads: NotebookSpread[];
  currentSpreadIndex: number;
  pastSpreads: NotebookSpread[][];
  futureSpreads: NotebookSpread[][];
  openTab: SidebarTabId | null;
  muted: boolean;
  editor: PaperEditorSession;
  tapeEditor: TapeEditorSession;
  markerEditor: MarkerEditorSession;
  toastMessage: string | null;

  // Async storage hydration
  hydrate: () => Promise<void>;

  // Navigation & global controls
  toggleTab: (tab: SidebarTabId) => void;
  closeDrawer: () => void;
  goToSpread: (index: number) => void;
  nextSpread: () => void;
  prevSpread: () => void;
  addSpread: () => void;
  toggleMute: () => void;
  undoSpread: () => void;
  redoSpread: () => void;
  clearCurrentSpread: () => void;
  clearToast: () => void;

  // Paper editor lifecycle
  spawnPaper: (patternId: string) => void;
  setTool: (tool: PaperToolId) => void;
  selectPiece: (pieceId: string | null) => void;
  pushEditorHistory: () => void;
  movePiece: (pieceId: string, x: number, y: number) => void;
  rotatePiece: (pieceId: string, rotation: number) => void;
  bringPieceToFront: (pieceId: string) => void;
  deletePiece: (pieceId: string) => void;

  // Crop tool
  setCropMarquee: (marquee: CropMarquee | null) => void;
  applyCrop: () => void;

  // Cut tool (Figma Pen Tool)
  setCutMode: (mode: CutInteractionMode) => void;
  setPenPath: (path: PenPath) => void;
  clearPenPath: () => void;
  stampCirclePenPath: () => void;
  applyCut: () => void;

  // Glue tool
  startGlueScribble: () => void;
  beginGlueStroke: (pt: Point) => void;
  appendGlueStrokePoint: (pt: Point) => void;
  finishGlueStroke: () => void;
  commitSettlingPiece: () => void;

  // Cancel & Back/Undo (Paper)
  handleCancel: () => void;
  handleBackOrUndo: () => void;

  // Tape editor lifecycle
  startTapeMode: (patternId: string) => void;
  beginPullTape: (start: Point) => void;
  updateTapeDraftEndpoints: (start: Point, end: Point) => void;
  finishPullTape: () => void;
  setTapeEndStyle: (endStyle: TapeEndStyle) => void;
  commitTape: () => void;
  cancelTape: () => void;
  handleTapeBackOrUndo: () => void;

  // Marker editor lifecycle (Text & Freehand Draw)
  openMarkerSession: () => void;
  toggleMarkerDrawer: () => void;
  closeMarkerDrawer: () => void;
  pickMarkerMode: (mode: MarkerMode) => void;
  selectMarkerToolInDrawer: (tool: MarkerToolId) => void;
  backToMarkerToolsInDrawer: () => void;
  selectMarkerFont: (tool: MarkerToolId, fontFamily: string) => void;
  setMarkerColor: (color: string) => void;
  openTextModal: () => void;
  cancelTextModal: () => void;
  confirmTextModal: (text: string) => void;
  updateDraftTextTransform: (
    patch: Partial<Pick<MarkerTextDraft, 'x' | 'y' | 'fontSize' | 'rotation'>>
  ) => void;
  discardDraftText: () => void;
  commitMarkerText: () => void;
  beginMarkerStroke: (pt: Point) => void;
  appendMarkerStrokePoint: (pt: Point) => void;
  commitMarkerStrokes: () => void;
  cancelMarkerMode: () => void;
  handleMarkerBackOrUndo: () => void;
}

const initialBook = createDefaultBook(5);

export const useJournalStore = create<JournalStore>((set, get) => ({
  hydrated: false,
  bookId: initialBook.id,
  bookTitle: initialBook.title,
  bookCreatedAt: initialBook.createdAt,
  bookUpdatedAt: initialBook.updatedAt,
  spreads: initialBook.spreads,
  currentSpreadIndex: initialBook.currentSpreadIndex,
  pastSpreads: [],
  futureSpreads: [],
  openTab: null,
  muted: false,
  editor: createEmptyEditor(),
  tapeEditor: createEmptyTapeEditor(),
  markerEditor: createEmptyMarkerEditor(),
  toastMessage: null,

  hydrate: async () => {
    if (get().hydrated) return;
    if (hydrateInFlight) return hydrateInFlight;

    hydrateInFlight = (async () => {
      const [savedBook, prefs] = await Promise.all([
        journalStorage.loadBook(),
        journalStorage.loadPreferences(),
      ]);

      sfx.setMuted(prefs.muted);

      if (savedBook) {
        set({
          hydrated: true,
          bookId: savedBook.id,
          bookTitle: savedBook.title,
          bookCreatedAt: savedBook.createdAt,
          bookUpdatedAt: savedBook.updatedAt,
          spreads: savedBook.spreads,
          currentSpreadIndex: savedBook.currentSpreadIndex,
          muted: prefs.muted,
        });
      } else {
        const fresh = buildBookFromState(get(), nowIso());
        set({ hydrated: true, muted: prefs.muted });
        queueBookSave(fresh);
      }
    })().finally(() => {
      hydrateInFlight = null;
    });

    return hydrateInFlight;
  },

  toggleTab: (tab) => {
    if (tab === 'marker') {
      get().openMarkerSession();
      return;
    }
    sfx.playTap();
    set((s) => ({ openTab: s.openTab === tab ? null : tab }));
  },

  closeDrawer: () => {
    if (get().openTab !== null) {
      sfx.playTap();
      set({ openTab: null });
    }
  },

  goToSpread: (index) => {
    const state = get();
    const clamped = Math.max(0, Math.min(state.spreads.length - 1, index));
    if (clamped === state.currentSpreadIndex) return;
    sfx.playPageTurn();
    const updatedAt = nowIso();
    set({
      currentSpreadIndex: clamped,
      bookUpdatedAt: updatedAt,
      openTab: null,
    });
    queueBookSave(
      buildBookFromState({ ...state, currentSpreadIndex: clamped }, updatedAt)
    );
  },

  nextSpread: () => {
    const { currentSpreadIndex, spreads } = get();
    if (currentSpreadIndex < spreads.length - 1) {
      get().goToSpread(currentSpreadIndex + 1);
    }
  },

  prevSpread: () => {
    const { currentSpreadIndex } = get();
    if (currentSpreadIndex > 0) {
      get().goToSpread(currentSpreadIndex - 1);
    }
  },

  addSpread: () => {
    const state = get();
    const ts = nowIso();
    const newSpread: NotebookSpread = {
      id: generateId(),
      orderIndex: state.spreads.length,
      layers: [],
      createdAt: ts,
      updatedAt: ts,
    };
    const nextSpreads = [...state.spreads, newSpread];
    const nextIndex = nextSpreads.length - 1;
    sfx.playPageTurn();
    set({
      spreads: nextSpreads,
      currentSpreadIndex: nextIndex,
      bookUpdatedAt: ts,
      openTab: null,
    });
    queueBookSave(
      buildBookFromState(
        { ...state, spreads: nextSpreads, currentSpreadIndex: nextIndex },
        ts
      )
    );
  },

  toggleMute: () => {
    const nextMuted = !get().muted;
    sfx.setMuted(nextMuted);
    if (!nextMuted) sfx.playTap();
    set({ muted: nextMuted });
    journalStorage.savePreferences({ muted: nextMuted }).catch(() => {});
  },

  undoSpread: () => {
    const state = get();
    if (state.pastSpreads.length === 0) return;
    const previous = state.pastSpreads[state.pastSpreads.length - 1];
    const nextPast = state.pastSpreads.slice(0, -1);
    const nextFuture = [state.spreads, ...state.futureSpreads].slice(0, 40);
    const nextIndex = Math.min(state.currentSpreadIndex, previous.length - 1);
    const updatedAt = nowIso();
    sfx.playPaperRustle();
    set({
      spreads: previous,
      pastSpreads: nextPast,
      futureSpreads: nextFuture,
      currentSpreadIndex: nextIndex,
      bookUpdatedAt: updatedAt,
    });
    queueBookSave(
      buildBookFromState(
        { ...state, spreads: previous, currentSpreadIndex: nextIndex },
        updatedAt
      )
    );
  },

  redoSpread: () => {
    const state = get();
    if (state.futureSpreads.length === 0) return;
    const next = state.futureSpreads[0];
    const nextFuture = state.futureSpreads.slice(1);
    const nextPast = [...state.pastSpreads, state.spreads].slice(-40);
    const nextIndex = Math.min(state.currentSpreadIndex, next.length - 1);
    const updatedAt = nowIso();
    sfx.playPaperRustle();
    set({
      spreads: next,
      pastSpreads: nextPast,
      futureSpreads: nextFuture,
      currentSpreadIndex: nextIndex,
      bookUpdatedAt: updatedAt,
    });
    queueBookSave(
      buildBookFromState(
        { ...state, spreads: next, currentSpreadIndex: nextIndex },
        updatedAt
      )
    );
  },

  clearCurrentSpread: () => {
    const state = get();
    const activeSpread = state.spreads[state.currentSpreadIndex];
    if (!activeSpread || activeSpread.layers.length === 0) return;
    const ts = nowIso();
    const nextPast = [...state.pastSpreads, state.spreads].slice(-40);
    const nextSpreads = state.spreads.map((sp, idx) =>
      idx === state.currentSpreadIndex
        ? { ...sp, layers: [], updatedAt: ts }
        : sp
    );
    sfx.playTrashCrumple();
    set({
      spreads: nextSpreads,
      pastSpreads: nextPast,
      futureSpreads: [],
      bookUpdatedAt: ts,
    });
    queueBookSave(
      buildBookFromState({ ...state, spreads: nextSpreads }, ts)
    );
  },

  clearToast: () => set({ toastMessage: null }),

  spawnPaper: (patternId) => {
    sfx.playPaperRustle();
    const initialPiece: PaperPiece = {
      id: generateId(),
      patternId,
      vertices: createRectVertices(456, 574),
      x: 808,
      y: 380,
      rotation: 0,
    };
    set({
      openTab: null,
      editor: {
        active: true,
        tool: 'glue',
        pieces: [initialPiece],
        selectedPieceId: null,
        isScribblingGlue: false,
        glueStrokes: [],
        glueCoverage: 0,
        settlingPieceId: null,
        cropMarquee: null,
        penPath: createEmptyPenPath(),
        cutMode: 'pen',
        history: [],
      },
    });
  },

  setTool: (tool) => {
    const { editor } = get();
    if (!editor.active) return;
    sfx.playTap();

    const targetPiece =
      editor.pieces.find((p) => p.id === editor.selectedPieceId) ??
      editor.pieces[editor.pieces.length - 1];

    if (tool === 'crop') {
      set({
        editor: {
          ...editor,
          tool: 'crop',
          isScribblingGlue: false,
          glueStrokes: [],
          glueCoverage: 0,
          penPath: createEmptyPenPath(),
          cropMarquee: editor.cropMarquee ?? makeDefaultMarquee(targetPiece),
        },
      });
    } else if (tool === 'cut') {
      set({
        editor: {
          ...editor,
          tool: 'cut',
          isScribblingGlue: false,
          glueStrokes: [],
          glueCoverage: 0,
          cropMarquee: null,
          cutMode: 'pen',
        },
      });
    } else {
      set({
        editor: {
          ...editor,
          tool: 'glue',
          selectedPieceId: null,
          isScribblingGlue: false,
          glueStrokes: [],
          glueCoverage: 0,
          cropMarquee: null,
          penPath: createEmptyPenPath(),
        },
      });
    }
  },

  selectPiece: (pieceId) => {
    const { editor } = get();
    if (!editor.active || editor.isScribblingGlue || editor.settlingPieceId) return;
    if (pieceId && pieceId !== editor.selectedPieceId) {
      sfx.playPaperRustle();
    }
    set({
      editor: {
        ...editor,
        selectedPieceId: pieceId,
      },
    });
  },

  pushEditorHistory: () => {
    set((s) => ({
      editor: {
        ...s.editor,
        history: [
          ...s.editor.history.slice(-24),
          {
            pieces: s.editor.pieces.map(clonePiece),
            selectedPieceId: s.editor.selectedPieceId,
          },
        ],
      },
    }));
  },

  movePiece: (pieceId, x, y) => {
    set((s) => ({
      editor: {
        ...s.editor,
        pieces: s.editor.pieces.map((p) =>
          p.id === pieceId ? { ...p, x, y } : p
        ),
      },
    }));
  },

  rotatePiece: (pieceId, rotation) => {
    set((s) => ({
      editor: {
        ...s.editor,
        pieces: s.editor.pieces.map((p) =>
          p.id === pieceId ? { ...p, rotation } : p
        ),
      },
    }));
  },

  bringPieceToFront: (pieceId) => {
    set((s) => {
      const idx = s.editor.pieces.findIndex((p) => p.id === pieceId);
      if (idx === -1 || idx === s.editor.pieces.length - 1) return s;
      const piece = s.editor.pieces[idx];
      const rest = s.editor.pieces.filter((p) => p.id !== pieceId);
      return {
        editor: {
          ...s.editor,
          pieces: [...rest, piece],
        },
      };
    });
  },

  deletePiece: (pieceId) => {
    const { editor } = get();
    const target = editor.pieces.find((p) => p.id === pieceId);
    if (!target) return;
    sfx.playTrashCrumple();

    const snapshot = {
      pieces: editor.pieces.map(clonePiece),
      selectedPieceId: editor.selectedPieceId,
    };

    const remaining = editor.pieces.filter((p) => p.id !== pieceId);
    if (remaining.length === 0) {
      set({ editor: createEmptyEditor() });
      return;
    }

    set({
      editor: {
        ...editor,
        pieces: remaining,
        selectedPieceId:
          editor.selectedPieceId === pieceId ? null : editor.selectedPieceId,
        history: [...editor.history.slice(-24), snapshot],
      },
    });
  },

  setCropMarquee: (marquee) => {
    set((s) => ({
      editor: {
        ...s.editor,
        cropMarquee: marquee,
      },
    }));
  },

  applyCrop: () => {
    const { editor } = get();
    if (!editor.active) return;

    if (!editor.cropMarquee) {
      const target =
        editor.pieces.find((p) => p.id === editor.selectedPieceId) ??
        editor.pieces[editor.pieces.length - 1];
      sfx.playTap();
      set({
        editor: {
          ...editor,
          cropMarquee: makeDefaultMarquee(target),
        },
      });
      return;
    }

    const marquee = editor.cropMarquee;
    const selected = editor.pieces.find((p) => p.id === editor.selectedPieceId);

    const nextPieces: PaperPiece[] = [];
    let didCrop = false;

    if (selected) {
      const croppedSel = cropPieceWithMarquee(selected, marquee, generateId);
      if (croppedSel.length > 0) {
        didCrop = true;
        for (const p of editor.pieces) {
          if (p.id === selected.id) {
            nextPieces.push(...croppedSel);
          } else {
            nextPieces.push(p);
          }
        }
      }
    }

    if (!didCrop) {
      for (const p of editor.pieces) {
        const cropped = cropPieceWithMarquee(p, marquee, generateId);
        if (cropped.length > 0) {
          didCrop = true;
          nextPieces.push(...cropped);
        } else {
          nextPieces.push(p);
        }
      }
    }

    if (!didCrop) {
      set({ toastMessage: 'Place the dashed box over the paper to crop' });
      return;
    }

    sfx.playCrop();
    const snapshot = {
      pieces: editor.pieces.map(clonePiece),
      selectedPieceId: editor.selectedPieceId,
    };

    set({
      toastMessage: null,
      editor: {
        ...editor,
        pieces: nextPieces,
        selectedPieceId: null,
        cropMarquee: null,
        history: [...editor.history.slice(-24), snapshot],
      },
    });
  },

  setCutMode: (mode) => {
    sfx.playTap();
    set((s) => ({
      editor: {
        ...s.editor,
        cutMode: mode,
      },
    }));
  },

  setPenPath: (path) => {
    set((s) => ({
      editor: {
        ...s.editor,
        penPath: path,
      },
    }));
  },

  clearPenPath: () => {
    sfx.playTap();
    set((s) => ({
      editor: {
        ...s.editor,
        penPath: createEmptyPenPath(),
        cutMode: 'pen',
      },
    }));
  },

  stampCirclePenPath: () => {
    const { editor } = get();
    if (!editor.active) return;
    sfx.playTap();

    const target =
      editor.pieces.find((p) => p.id === editor.selectedPieceId) ??
      editor.pieces[editor.pieces.length - 1];

    let cx = 800;
    let cy = 380;
    let radius = 115;

    if (target) {
      const worldPoly = getWorldPolygon(target);
      const center = polygonCentroid(worldPoly);
      const bbox = getBoundingBox(worldPoly);
      cx = center.x;
      cy = center.y;
      radius = Math.max(54, Math.min(130, Math.min(bbox.width, bbox.height) * 0.3));
    }

    set({
      toastMessage: null,
      editor: {
        ...editor,
        tool: 'cut',
        cutMode: 'pen',
        penPath: createCirclePenPath(cx, cy, radius, generateId),
      },
    });
  },

  applyCut: () => {
    const { editor } = get();
    if (!editor.active) return;

    const { penPath } = editor;
    if (penPath.anchors.length < 2) {
      set({
        editor: { ...editor, cutMode: 'pen' },
        toastMessage: 'Click to place Pen points (drag for curves) or tap Circle',
      });
      return;
    }

    const nextPieces: PaperPiece[] = [];
    let didCut = false;
    let focusCutoutId: string | null = null;

    for (const p of editor.pieces) {
      const res = cutPieceWithPenPath(p, penPath, generateId, 16);
      if (res.didCut) {
        didCut = true;
        if (res.cutoutPieceId) focusCutoutId = res.cutoutPieceId;
      }
      nextPieces.push(...res.pieces);
    }

    if (!didCut) {
      set({
        toastMessage: penPath.closed
          ? 'Place the closed Pen shape over the paper to cut it out'
          : 'Draw the Pen path across a paper piece to slice it',
      });
      return;
    }

    sfx.playSnip();
    const snapshot = {
      pieces: editor.pieces.map(clonePiece),
      selectedPieceId: editor.selectedPieceId,
    };

    set({
      toastMessage: null,
      editor: {
        ...editor,
        pieces: nextPieces,
        selectedPieceId: focusCutoutId,
        penPath: createEmptyPenPath(),
        // Automatically switch to Move right after cutting so pieces can be dragged/trashed immediately
        cutMode: 'move',
        history: [...editor.history.slice(-24), snapshot],
      },
    });
  },

  startGlueScribble: () => {
    const { editor } = get();
    if (!editor.active || !editor.selectedPieceId) return;
    sfx.playTap();
    set({
      editor: {
        ...editor,
        isScribblingGlue: true,
        glueStrokes: [],
        glueCoverage: 0,
      },
    });
  },

  beginGlueStroke: (pt) => {
    const { editor } = get();
    if (!editor.isScribblingGlue || editor.settlingPieceId) return;
    sfx.playGlueBrush();
    const nextStrokes = [...editor.glueStrokes, { points: [pt] }];
    const piece = editor.pieces.find((p) => p.id === editor.selectedPieceId);
    const coverage = piece ? computeGlueCoverage(piece, nextStrokes) : 0;
    set({
      editor: {
        ...editor,
        glueStrokes: nextStrokes,
        glueCoverage: coverage,
      },
    });
  },

  appendGlueStrokePoint: (pt) => {
    const { editor } = get();
    if (!editor.isScribblingGlue || editor.settlingPieceId) return;
    if (editor.glueStrokes.length === 0) return;

    const lastStroke = editor.glueStrokes[editor.glueStrokes.length - 1];
    const lastPt = lastStroke.points[lastStroke.points.length - 1];
    if (lastPt && Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y) < 5) {
      return;
    }

    sfx.playGlueBrush();
    const updatedLast = { points: [...lastStroke.points, pt] };
    const nextStrokes = [...editor.glueStrokes.slice(0, -1), updatedLast];
    const piece = editor.pieces.find((p) => p.id === editor.selectedPieceId);
    const coverage = piece ? computeGlueCoverage(piece, nextStrokes) : 0;

    set({
      editor: {
        ...editor,
        glueStrokes: nextStrokes,
        glueCoverage: coverage,
      },
    });
  },

  finishGlueStroke: () => {
    const { editor } = get();
    if (!editor.isScribblingGlue || editor.settlingPieceId) return;
    const piece = editor.pieces.find((p) => p.id === editor.selectedPieceId);
    if (!piece) return;

    const coverage = computeGlueCoverage(piece, editor.glueStrokes);
    if (coverage >= GLUE_COVERAGE_THRESHOLD) {
      sfx.playPaperStick();
      set({
        editor: {
          ...editor,
          glueCoverage: 1,
          settlingPieceId: piece.id,
        },
      });
    }
  },

  commitSettlingPiece: () => {
    const state = get();
    const { editor, spreads, currentSpreadIndex, pastSpreads } = state;
    const pieceId = editor.settlingPieceId;
    if (!pieceId) return;

    const piece = editor.pieces.find((p) => p.id === pieceId);
    if (!piece) return;

    const ts = nowIso();
    const newLayer: GluedPaperLayer = {
      id: generateId(),
      type: 'paper',
      patternId: piece.patternId,
      vertices: piece.vertices.map((v) => ({ x: v.x, y: v.y })),
      ...(piece.holes && piece.holes.length > 0
        ? { holes: piece.holes.map((r) => r.map((v) => ({ x: v.x, y: v.y }))) }
        : {}),
      x: piece.x,
      y: piece.y,
      rotation: piece.rotation,
      createdAt: ts,
      updatedAt: ts,
    };

    const nextPast = [...pastSpreads, spreads].slice(-40);
    const nextSpreads = spreads.map((sp, idx) =>
      idx === currentSpreadIndex
        ? { ...sp, layers: [...sp.layers, newLayer], updatedAt: ts }
        : sp
    );

    const remainingPieces = editor.pieces.filter((p) => p.id !== pieceId);

    set({
      spreads: nextSpreads,
      pastSpreads: nextPast,
      futureSpreads: [],
      bookUpdatedAt: ts,
      editor:
        remainingPieces.length === 0
          ? createEmptyEditor()
          : {
              ...editor,
              pieces: remainingPieces,
              selectedPieceId: null,
              isScribblingGlue: false,
              glueStrokes: [],
              glueCoverage: 0,
              settlingPieceId: null,
              tool: 'glue',
            },
    });

    queueBookSave(
      buildBookFromState({ ...state, spreads: nextSpreads }, ts)
    );
  },

  handleCancel: () => {
    const { editor } = get();
    if (!editor.active) return;
    sfx.playTap();

    if (editor.isScribblingGlue) {
      set({
        editor: {
          ...editor,
          isScribblingGlue: false,
          glueStrokes: [],
          glueCoverage: 0,
          settlingPieceId: null,
        },
      });
      return;
    }

    if (editor.tool === 'crop' && editor.cropMarquee) {
      set({
        editor: {
          ...editor,
          cropMarquee: null,
        },
      });
      return;
    }

    if (editor.tool === 'cut' && editor.penPath.anchors.length > 0) {
      set({
        editor: {
          ...editor,
          penPath: createEmptyPenPath(),
          cutMode: 'pen',
        },
      });
      return;
    }

    set({ editor: createEmptyEditor(), toastMessage: null });
  },

  handleBackOrUndo: () => {
    const { editor } = get();
    if (!editor.active) return;

    if (editor.isScribblingGlue) {
      sfx.playTap();
      set({
        editor: {
          ...editor,
          isScribblingGlue: false,
          glueStrokes: [],
          glueCoverage: 0,
          settlingPieceId: null,
        },
      });
      return;
    }

    // While drawing a Pen path, Undo removes the last placed anchor (or re-opens closed loop)
    if (editor.tool === 'cut' && editor.penPath.anchors.length > 0) {
      sfx.playTap();
      if (editor.penPath.closed) {
        set({
          editor: {
            ...editor,
            penPath: { ...editor.penPath, closed: false },
            cutMode: 'pen',
          },
        });
      } else {
        set({
          editor: {
            ...editor,
            penPath: {
              anchors: editor.penPath.anchors.slice(0, -1),
              closed: false,
            },
            cutMode: 'pen',
          },
        });
      }
      return;
    }

    if (editor.history.length > 0) {
      sfx.playPaperRustle();
      const last = editor.history[editor.history.length - 1];
      set({
        editor: {
          ...editor,
          pieces: last.pieces,
          selectedPieceId: last.selectedPieceId,
          cropMarquee: null,
          penPath: createEmptyPenPath(),
          history: editor.history.slice(0, -1),
        },
      });
      return;
    }

    sfx.playTap();
    set({ editor: createEmptyEditor(), toastMessage: null });
  },

  startTapeMode: (patternId) => {
    sfx.playPaperRustle();
    const prevEndStyle = get().tapeEditor.endStyle;
    set({
      openTab: null,
      toastMessage: null,
      editor: createEmptyEditor(),
      tapeEditor: {
        active: true,
        patternId,
        endStyle: prevEndStyle,
        draft: null,
        isPulling: false,
      },
    });
  },

  beginPullTape: (start) => {
    const { tapeEditor } = get();
    if (!tapeEditor.active) return;
    const def = getTapePattern(tapeEditor.patternId);
    set({
      tapeEditor: {
        ...tapeEditor,
        isPulling: true,
        draft: {
          patternId: tapeEditor.patternId,
          start: { x: start.x, y: start.y },
          end: { x: start.x, y: start.y },
          thickness: def.defaultThickness ?? DEFAULT_TAPE_THICKNESS,
          endStyle: tapeEditor.endStyle,
        },
      },
    });
  },

  updateTapeDraftEndpoints: (start, end) => {
    set((s) => {
      if (!s.tapeEditor.draft) return s;
      return {
        tapeEditor: {
          ...s.tapeEditor,
          draft: {
            ...s.tapeEditor.draft,
            start: { x: start.x, y: start.y },
            end: { x: end.x, y: end.y },
          },
        },
      };
    });
  },

  finishPullTape: () => {
    const { tapeEditor } = get();
    if (!tapeEditor.active || !tapeEditor.draft) return;
    const { start, end } = tapeEditor.draft;
    const len = Math.hypot(end.x - start.x, end.y - start.y);

    if (len < 16) {
      // Ignore accidental micro-taps
      set({
        tapeEditor: {
          ...tapeEditor,
          isPulling: false,
          draft: null,
        },
      });
      return;
    }

    if (tapeEditor.isPulling) {
      sfx.playTapeTear();
    }

    set({
      tapeEditor: {
        ...tapeEditor,
        isPulling: false,
      },
    });
  },

  setTapeEndStyle: (endStyle) => {
    sfx.playTap();
    set((s) => ({
      tapeEditor: {
        ...s.tapeEditor,
        endStyle,
        draft: s.tapeEditor.draft
          ? { ...s.tapeEditor.draft, endStyle }
          : null,
      },
    }));
  },

  commitTape: () => {
    const state = get();
    const { tapeEditor, spreads, currentSpreadIndex, pastSpreads } = state;
    if (!tapeEditor.active || !tapeEditor.draft) return;

    const { start, end, thickness, endStyle, patternId } = tapeEditor.draft;
    if (Math.hypot(end.x - start.x, end.y - start.y) < 12) return;

    const activeSpread = spreads[currentSpreadIndex];
    const maxTapeZ = (activeSpread?.layers ?? []).reduce((max, layer) => {
      if (layer.type === 'tape') return Math.max(max, layer.zIndex);
      return max;
    }, 9);

    const ts = nowIso();
    const newTape: TapeLayer = {
      id: generateId(),
      type: 'tape',
      kind: 'tape',
      patternId,
      start: { x: start.x, y: start.y },
      end: { x: end.x, y: end.y },
      thickness,
      endStyle,
      zIndex: maxTapeZ + 1,
      createdAt: ts,
      updatedAt: ts,
    };

    const nextPast = [...pastSpreads, spreads].slice(-40);
    const nextSpreads = spreads.map((sp, idx) =>
      idx === currentSpreadIndex
        ? { ...sp, layers: [...sp.layers, newTape], updatedAt: ts }
        : sp
    );

    sfx.playTapePress();

    set({
      spreads: nextSpreads,
      pastSpreads: nextPast,
      futureSpreads: [],
      bookUpdatedAt: ts,
      tapeEditor: createEmptyTapeEditor(tapeEditor.endStyle),
    });

    queueBookSave(
      buildBookFromState({ ...state, spreads: nextSpreads }, ts)
    );
  },

  cancelTape: () => {
    const { tapeEditor } = get();
    if (!tapeEditor.active) return;
    sfx.playTap();
    set({
      tapeEditor: createEmptyTapeEditor(tapeEditor.endStyle),
      toastMessage: null,
    });
  },

  handleTapeBackOrUndo: () => {
    const { tapeEditor } = get();
    if (!tapeEditor.active) return;
    sfx.playTap();

    if (tapeEditor.draft) {
      set({
        tapeEditor: {
          ...tapeEditor,
          draft: null,
          isPulling: false,
        },
      });
      return;
    }

    set({
      tapeEditor: createEmptyTapeEditor(tapeEditor.endStyle),
      toastMessage: null,
    });
  },

  // -------------------------------------------------------------------------
  // Phase 3: Marker Sidebar (Dual Text & Freehand Drawing Mode)
  // -------------------------------------------------------------------------

  openMarkerSession: () => {
    sfx.playTap();
    const prev = get().markerEditor;
    set({
      openTab: null,
      toastMessage: null,
      editor: createEmptyEditor(),
      tapeEditor: createEmptyTapeEditor(get().tapeEditor.endStyle),
      markerEditor: {
        ...createEmptyMarkerEditor(prev.tool, prev.color),
        active: true,
        mode: null,
        drawerOpen: true,
        drawerView: 'tools',
      },
    });
  },

  toggleMarkerDrawer: () => {
    const { markerEditor } = get();
    if (!markerEditor.active) return;
    sfx.playTap();
    if (markerEditor.mode === null) {
      set({
        markerEditor: createEmptyMarkerEditor(
          markerEditor.tool,
          markerEditor.color
        ),
      });
      return;
    }
    set({
      markerEditor: {
        ...markerEditor,
        drawerOpen: !markerEditor.drawerOpen,
        drawerView: 'tools',
      },
    });
  },

  closeMarkerDrawer: () => {
    const { markerEditor } = get();
    if (!markerEditor.active || !markerEditor.drawerOpen) return;
    sfx.playTap();
    if (markerEditor.mode === null) {
      set({
        markerEditor: createEmptyMarkerEditor(
          markerEditor.tool,
          markerEditor.color
        ),
      });
      return;
    }
    set({
      markerEditor: {
        ...markerEditor,
        drawerOpen: false,
        drawerView: 'tools',
      },
    });
  },

  pickMarkerMode: (mode) => {
    const { markerEditor } = get();
    if (!markerEditor.active) return;
    sfx.playTap();

    if (mode === 'text') {
      const hasDraft = markerEditor.draftText !== null;
      set({
        markerEditor: {
          ...markerEditor,
          mode: 'text',
          drawerOpen: false,
          drawerView: 'tools',
          textModalOpen: !hasDraft,
          color: hasDraft ? markerEditor.draftText!.color : '#1E1E1E',
        },
      });
    } else {
      set({
        markerEditor: {
          ...markerEditor,
          mode: 'draw',
          drawerOpen: false,
          drawerView: 'tools',
          textModalOpen: false,
          // Keep vibrant cyan default when switching freshly into Draw mode if color was untouched black
          color:
            markerEditor.mode === null || markerEditor.color === '#1E1E1E'
              ? '#18E0D8'
              : markerEditor.color,
        },
      });
    }
  },

  selectMarkerToolInDrawer: (tool) => {
    const { markerEditor } = get();
    if (!markerEditor.active) return;
    sfx.playTap();

    if (markerEditor.mode === null) {
      // Gently pulse "pick mode first" prompt (Marker_1)
      set({
        markerEditor: {
          ...markerEditor,
          modeHintPulse: markerEditor.modeHintPulse + 1,
        },
      });
      return;
    }

    if (markerEditor.mode === 'text') {
      // Transition drawer into Tool-Specific Font List Sub-Panel (Marker_4 / Marker_6)
      set({
        markerEditor: {
          ...markerEditor,
          tool,
          fontPickerTool: tool,
          drawerView: 'fonts',
        },
      });
      return;
    }

    // In Draw mode, selecting a brush activates it and closes drawer so player can draw immediately
    set({
      markerEditor: {
        ...markerEditor,
        tool,
        drawerOpen: false,
        drawerView: 'tools',
      },
    });
  },

  backToMarkerToolsInDrawer: () => {
    sfx.playTap();
    set((s) => ({
      markerEditor: {
        ...s.markerEditor,
        drawerView: 'tools',
      },
    }));
  },

  selectMarkerFont: (tool, fontFamily) => {
    sfx.playTap();
    set((s) => ({
      markerEditor: {
        ...s.markerEditor,
        tool,
        draftText: s.markerEditor.draftText
          ? {
              ...s.markerEditor.draftText,
              tool,
              fontFamily,
            }
          : null,
      },
    }));
  },

  setMarkerColor: (color) => {
    set((s) => ({
      markerEditor: {
        ...s.markerEditor,
        color,
        draftText: s.markerEditor.draftText
          ? { ...s.markerEditor.draftText, color }
          : null,
      },
    }));
  },

  openTextModal: () => {
    sfx.playTap();
    set((s) => ({
      markerEditor: {
        ...s.markerEditor,
        drawerOpen: false,
        textModalOpen: true,
      },
    }));
  },

  cancelTextModal: () => {
    const { markerEditor } = get();
    sfx.playTap();
    if (!markerEditor.draftText) {
      set({
        markerEditor: createEmptyMarkerEditor(
          markerEditor.tool,
          markerEditor.color
        ),
      });
      return;
    }
    set({
      markerEditor: {
        ...markerEditor,
        textModalOpen: false,
      },
    });
  },

  confirmTextModal: (rawText) => {
    const cleaned = rawText.trim();
    const { markerEditor } = get();
    if (!cleaned) {
      get().cancelTextModal();
      return;
    }
    sfx.playTap();

    if (markerEditor.draftText) {
      set({
        markerEditor: {
          ...markerEditor,
          textModalOpen: false,
          draftText: {
            ...markerEditor.draftText,
            text: cleaned,
          },
        },
      });
      return;
    }

    const defaultFont =
      getMarkerTool(markerEditor.tool).fonts[0]?.fontFamily ??
      '"Open Sans", sans-serif';
    const initialSize = defaultFont.includes('Climate Crisis') ? 28 : 34;

    set({
      markerEditor: {
        ...markerEditor,
        textModalOpen: false,
        draftText: {
          text: cleaned,
          tool: markerEditor.tool,
          fontFamily: defaultFont,
          color: markerEditor.color || '#1E1E1E',
          x: 794,
          y: 224,
          fontSize: initialSize,
          rotation: 0,
        },
      },
    });
  },

  updateDraftTextTransform: (patch) => {
    set((s) => {
      if (!s.markerEditor.draftText) return s;
      return {
        markerEditor: {
          ...s.markerEditor,
          draftText: {
            ...s.markerEditor.draftText,
            ...patch,
          },
        },
      };
    });
  },

  discardDraftText: () => {
    const { markerEditor } = get();
    sfx.playTrashCrumple();
    set({
      markerEditor: createEmptyMarkerEditor(
        markerEditor.tool,
        markerEditor.color
      ),
    });
  },

  commitMarkerText: () => {
    const state = get();
    const { markerEditor, spreads, currentSpreadIndex, pastSpreads } = state;
    if (!markerEditor.active || !markerEditor.draftText) return;

    const draft = markerEditor.draftText;
    const activeSpread = spreads[currentSpreadIndex];
    const maxMarkerZ = (activeSpread?.layers ?? []).reduce((max, layer) => {
      if (layer.type === 'markerText' || layer.type === 'markerStroke') {
        return Math.max(max, layer.zIndex);
      }
      return max;
    }, 29);

    const ts = nowIso();
    const newTextLayer: MarkerTextLayer = {
      id: generateId(),
      type: 'markerText',
      kind: 'markerText',
      text: draft.text,
      tool: draft.tool,
      fontFamily: draft.fontFamily,
      color: draft.color,
      x: draft.x,
      y: draft.y,
      fontSize: draft.fontSize,
      rotation: draft.rotation,
      zIndex: maxMarkerZ + 1,
      createdAt: ts,
      updatedAt: ts,
    };

    const nextPast = [...pastSpreads, spreads].slice(-40);
    const nextSpreads = spreads.map((sp, idx) =>
      idx === currentSpreadIndex
        ? { ...sp, layers: [...sp.layers, newTextLayer], updatedAt: ts }
        : sp
    );

    sfx.playPaperStick();
    set({
      spreads: nextSpreads,
      pastSpreads: nextPast,
      futureSpreads: [],
      bookUpdatedAt: ts,
      markerEditor: createEmptyMarkerEditor(
        markerEditor.tool,
        markerEditor.color
      ),
    });

    queueBookSave(
      buildBookFromState({ ...state, spreads: nextSpreads }, ts)
    );
  },

  beginMarkerStroke: (pt) => {
    const { markerEditor } = get();
    if (!markerEditor.active || markerEditor.mode !== 'draw') return;
    const toolDef = getMarkerTool(markerEditor.tool);
    sfx.playMarkerDraw(markerEditor.tool, 6);
    set({
      markerEditor: {
        ...markerEditor,
        drawerOpen: false,
        draftStrokes: [
          ...markerEditor.draftStrokes,
          {
            id: generateId(),
            tool: markerEditor.tool,
            color: markerEditor.color,
            strokeWidth: toolDef.strokeWidth,
            points: [{ x: pt.x, y: pt.y }],
          },
        ],
      },
    });
  },

  appendMarkerStrokePoint: (pt) => {
    const { markerEditor } = get();
    if (
      !markerEditor.active ||
      markerEditor.mode !== 'draw' ||
      markerEditor.draftStrokes.length === 0
    ) {
      return;
    }

    const lastStroke =
      markerEditor.draftStrokes[markerEditor.draftStrokes.length - 1];
    const lastPt = lastStroke.points[lastStroke.points.length - 1];
    const dist = lastPt ? Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y) : 99;
    if (dist < 2.5) return;

    sfx.playMarkerDraw(lastStroke.tool, dist);
    const updatedLast = {
      ...lastStroke,
      points: [...lastStroke.points, { x: pt.x, y: pt.y }],
    };

    set({
      markerEditor: {
        ...markerEditor,
        draftStrokes: [
          ...markerEditor.draftStrokes.slice(0, -1),
          updatedLast,
        ],
      },
    });
  },

  commitMarkerStrokes: () => {
    const state = get();
    const { markerEditor, spreads, currentSpreadIndex, pastSpreads } = state;
    if (!markerEditor.active || markerEditor.draftStrokes.length === 0) return;

    const activeSpread = spreads[currentSpreadIndex];
    let nextZ = (activeSpread?.layers ?? []).reduce((max, layer) => {
      if (layer.type === 'markerText' || layer.type === 'markerStroke') {
        return Math.max(max, layer.zIndex);
      }
      return max;
    }, 29);

    const ts = nowIso();
    const newLayers: MarkerStrokeLayer[] = markerEditor.draftStrokes.map(
      (s) => {
        nextZ += 1;
        return {
          id: generateId(),
          type: 'markerStroke',
          kind: 'markerStroke',
          tool: s.tool,
          color: s.color,
          strokeWidth: s.strokeWidth,
          points: s.points.map((p) => ({ x: p.x, y: p.y })),
          zIndex: nextZ,
          createdAt: ts,
          updatedAt: ts,
        };
      }
    );

    const nextPast = [...pastSpreads, spreads].slice(-40);
    const nextSpreads = spreads.map((sp, idx) =>
      idx === currentSpreadIndex
        ? { ...sp, layers: [...sp.layers, ...newLayers], updatedAt: ts }
        : sp
    );

    sfx.playPaperStick();
    set({
      spreads: nextSpreads,
      pastSpreads: nextPast,
      futureSpreads: [],
      bookUpdatedAt: ts,
      markerEditor: createEmptyMarkerEditor(
        markerEditor.tool,
        markerEditor.color
      ),
    });

    queueBookSave(
      buildBookFromState({ ...state, spreads: nextSpreads }, ts)
    );
  },

  cancelMarkerMode: () => {
    const { markerEditor } = get();
    if (!markerEditor.active) return;
    sfx.playTap();
    set({
      markerEditor: createEmptyMarkerEditor(
        markerEditor.tool,
        markerEditor.color
      ),
      toastMessage: null,
    });
  },

  handleMarkerBackOrUndo: () => {
    const { markerEditor } = get();
    if (!markerEditor.active) return;

    if (markerEditor.drawerOpen && markerEditor.drawerView === 'fonts') {
      sfx.playTap();
      set({
        markerEditor: { ...markerEditor, drawerView: 'tools' },
      });
      return;
    }

    if (markerEditor.drawerOpen && markerEditor.mode !== null) {
      sfx.playTap();
      set({
        markerEditor: { ...markerEditor, drawerOpen: false },
      });
      return;
    }

    if (markerEditor.mode === 'draw' && markerEditor.draftStrokes.length > 0) {
      sfx.playPaperRustle();
      set({
        markerEditor: {
          ...markerEditor,
          draftStrokes: markerEditor.draftStrokes.slice(0, -1),
        },
      });
      return;
    }

    sfx.playTap();
    set({
      markerEditor: createEmptyMarkerEditor(
        markerEditor.tool,
        markerEditor.color
      ),
      toastMessage: null,
    });
  },
}));
