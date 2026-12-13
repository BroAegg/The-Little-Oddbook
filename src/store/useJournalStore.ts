import { create } from 'zustand';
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

/** Serialize async saves sequentially so rapid mutations never overwrite newer state */
let pendingSaveChain: Promise<void> = Promise.resolve();

function queueBookSave(book: JournalBook) {
  const snapshot: JournalBook = {
    ...book,
    updatedAt: book.updatedAt,
  };
  pendingSaveChain = pendingSaveChain
    .then(() => journalStorage.saveBook(snapshot))
    .catch(() => {
      // Storage errors are non-fatal for active play
    });
}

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
  toastMessage: null,

  hydrate: async () => {
    if (get().hydrated) return;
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
  },

  toggleTab: (tab) => {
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
}));
