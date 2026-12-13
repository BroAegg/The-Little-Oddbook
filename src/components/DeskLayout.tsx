import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getMarkerTool } from '../data/markerRegistry';
import { useJournalStore } from '../store/useJournalStore';
import { CropMarquee, PaperPiece, PenAnchor, Point } from '../types/journal';
import { generateId } from '../utils/id';
import {
  degToRad,
  getMarqueeWorldCorners,
  getWorldPolygon,
  polygonCentroid,
} from '../utils/polygonMath';
import { buildSmoothStrokePath } from '../utils/strokeMath';
import { snapTapeEndPoint } from '../utils/tapeMath';
import { sfx } from '../utils/soundEffects';
import { DrawerPanel } from './DrawerPanel';
import { EditorChrome } from './EditorChrome';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  RedoSmallIcon,
  SoundOffIcon,
  SoundOnIcon,
  UndoSmallIcon,
} from './Icons';
import { MarkerChrome } from './MarkerChrome';
import { MarkerDrawer } from './MarkerDrawer';
import { MarkerTextModal } from './MarkerTextModal';
import { MarkerTextOverlay } from './MarkerTextOverlay';
import { NotebookSpread } from './NotebookSpread';
import {
  computeAngleDeg,
  PaperEditorOverlay,
  PEN_CLOSE_SNAP_RADIUS,
} from './PaperEditorOverlay';
import { SidebarTabs } from './SidebarTabs';
import { TapeChrome } from './TapeChrome';
import { TapeEditorOverlay } from './TapeEditorOverlay';

type ActiveInteraction =
  | {
      kind: 'drag-piece';
      pieceId: string;
      startSvg: Point;
      origX: number;
      origY: number;
      moved: boolean;
      historyPushed: boolean;
    }
  | {
      kind: 'rotate-piece';
      pieceId: string;
      center: Point;
      startAngle: number;
      origRotation: number;
      historyPushed: boolean;
    }
  | {
      kind: 'marquee-move';
      startSvg: Point;
      origMarquee: CropMarquee;
    }
  | {
      kind: 'marquee-rotate';
      center: Point;
      startAngle: number;
      origMarquee: CropMarquee;
    }
  | {
      kind: 'marquee-resize';
      corner: 'tl' | 'tr' | 'br' | 'bl';
      fixedCorner: Point;
      rotation: number;
    }
  | {
      kind: 'marquee-draw';
      origin: Point;
    }
  | {
      kind: 'pen-place-anchor';
      anchorIndex: number;
      anchorOrigin: Point;
      dragged: boolean;
    }
  | {
      kind: 'pen-drag-anchor';
      anchorIndex: number;
      startSvg: Point;
      origPos: Point;
    }
  | {
      kind: 'pen-drag-handle';
      anchorIndex: number;
      which: 'in' | 'out';
    }
  | {
      kind: 'pen-move-path';
      startSvg: Point;
      origAnchors: PenAnchor[];
    }
  | {
      kind: 'glue-scribble';
    }
  | {
      kind: 'tape-pull';
      anchorStart: Point;
      lastSvg: Point;
    }
  | {
      kind: 'tape-drag-endpoint';
      which: 'start' | 'end';
      fixedOther: Point;
      lastSvg: Point;
    }
  | {
      kind: 'tape-move-body';
      startSvg: Point;
      origStart: Point;
      origEnd: Point;
    }
  | {
      kind: 'marker-draw';
    }
  | {
      kind: 'marker-drag-text';
      startSvg: Point;
      origX: number;
      origY: number;
      moved: boolean;
    }
  | {
      kind: 'marker-resize-text';
      center: Point;
      startDist: number;
      origFontSize: number;
    }
  | {
      kind: 'marker-rotate-text';
      center: Point;
      startAngle: number;
      origRotation: number;
    };

function isPointInTrashCorner(clientX: number, clientY: number): boolean {
  const distFromBottom = window.innerHeight - clientY;
  return clientX >= 0 && distFromBottom >= 0 && clientX + distFromBottom <= 192;
}

export const DeskLayout: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const interactionRef = useRef<ActiveInteraction | null>(null);

  const [pointerSvgPos, setPointerSvgPos] = useState<Point | null>(null);
  const [draggingPieceId, setDraggingPieceId] = useState<string | null>(null);
  const [isDraggingText, setIsDraggingText] = useState(false);
  const [isOverTrash, setIsOverTrash] = useState(false);
  const [isDrawingPenHandle, setIsDrawingPenHandle] = useState(false);

  const {
    spreads,
    currentSpreadIndex,
    pastSpreads,
    futureSpreads,
    openTab,
    muted,
    editor,
    tapeEditor,
    markerEditor,
    toastMessage,
    toggleTab,
    closeDrawer,
    nextSpread,
    prevSpread,
    addSpread,
    toggleMute,
    undoSpread,
    redoSpread,
    clearCurrentSpread,
    clearToast,
    spawnPaper,
    setTool,
    selectPiece,
    pushEditorHistory,
    movePiece,
    rotatePiece,
    bringPieceToFront,
    deletePiece,
    setCropMarquee,
    applyCrop,
    setCutMode,
    setPenPath,
    clearPenPath,
    stampCirclePenPath,
    applyCut,
    startGlueScribble,
    beginGlueStroke,
    appendGlueStrokePoint,
    finishGlueStroke,
    commitSettlingPiece,
    handleCancel,
    handleBackOrUndo,
    startTapeMode,
    beginPullTape,
    updateTapeDraftEndpoints,
    finishPullTape,
    setTapeEndStyle,
    commitTape,
    cancelTape,
    handleTapeBackOrUndo,
    toggleMarkerDrawer,
    closeMarkerDrawer,
    pickMarkerMode,
    selectMarkerToolInDrawer,
    backToMarkerToolsInDrawer,
    selectMarkerFont,
    setMarkerColor,
    openTextModal,
    cancelTextModal,
    confirmTextModal,
    updateDraftTextTransform,
    discardDraftText,
    commitMarkerText,
    beginMarkerStroke,
    appendMarkerStrokePoint,
    commitMarkerStrokes,
    cancelMarkerMode,
    handleMarkerBackOrUndo,
  } = useJournalStore();

  const isAnyEditorActive =
    editor.active || tapeEditor.active || markerEditor.active;

  const currentSpread = spreads[currentSpreadIndex] ?? spreads[0];

  // Auto-dismiss transient toast feedback
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => clearToast(), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage, clearToast]);

  // Global keyboard shortcuts (Undo / Redo / Escape / Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (markerEditor.textModalOpen) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (editor.active) {
          handleBackOrUndo();
        } else if (tapeEditor.active) {
          handleTapeBackOrUndo();
        } else if (markerEditor.active) {
          handleMarkerBackOrUndo();
        } else if (e.shiftKey) {
          redoSpread();
        } else {
          undoSpread();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        if (!isAnyEditorActive) {
          e.preventDefault();
          redoSpread();
        }
      } else if (e.key === 'Escape') {
        if (openTab) {
          closeDrawer();
        } else if (editor.active) {
          handleCancel();
        } else if (tapeEditor.active) {
          cancelTape();
        } else if (markerEditor.active) {
          if (markerEditor.drawerOpen) {
            closeMarkerDrawer();
          } else {
            cancelMarkerMode();
          }
        }
      } else if (e.key === 'Enter') {
        if (
          editor.active &&
          editor.tool === 'cut' &&
          editor.penPath.anchors.length >= 2
        ) {
          e.preventDefault();
          applyCut();
        } else if (tapeEditor.active && tapeEditor.draft && !tapeEditor.isPulling) {
          e.preventDefault();
          commitTape();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isAnyEditorActive,
    editor.active,
    editor.tool,
    editor.penPath.anchors.length,
    tapeEditor.active,
    tapeEditor.draft,
    tapeEditor.isPulling,
    markerEditor.active,
    markerEditor.drawerOpen,
    markerEditor.textModalOpen,
    openTab,
    handleBackOrUndo,
    handleTapeBackOrUndo,
    handleMarkerBackOrUndo,
    handleCancel,
    cancelTape,
    cancelMarkerMode,
    closeMarkerDrawer,
    applyCut,
    commitTape,
    undoSpread,
    redoSpread,
    closeDrawer,
  ]);

  const clientToSvg = useCallback((clientX: number, clientY: number): Point => {
    const svg = svgRef.current;
    if (!svg) return { x: 600, y: 400 };
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 600, y: 400 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const res = pt.matrixTransform(ctm.inverse());
    return { x: res.x, y: res.y };
  }, []);

  const captureSvgPointer = (e: React.PointerEvent) => {
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  };

  const handleStartDragPiece = useCallback(
    (piece: PaperPiece, e: React.PointerEvent) => {
      const svgPt = clientToSvg(e.clientX, e.clientY);
      bringPieceToFront(piece.id);
      selectPiece(piece.id);
      captureSvgPointer(e);

      interactionRef.current = {
        kind: 'drag-piece',
        pieceId: piece.id,
        startSvg: svgPt,
        origX: piece.x,
        origY: piece.y,
        moved: false,
        historyPushed: false,
      };
    },
    [clientToSvg, bringPieceToFront, selectPiece]
  );

  const handleStartRotatePiece = useCallback(
    (piece: PaperPiece, e: React.PointerEvent) => {
      const svgPt = clientToSvg(e.clientX, e.clientY);
      const center = polygonCentroid(getWorldPolygon(piece));
      captureSvgPointer(e);

      interactionRef.current = {
        kind: 'rotate-piece',
        pieceId: piece.id,
        center,
        startAngle: computeAngleDeg(center, svgPt),
        origRotation: piece.rotation,
        historyPushed: false,
      };
    },
    [clientToSvg]
  );

  const handleStartMarqueeAction = useCallback(
    (
      action: 'move' | 'rotate' | 'resize-tl' | 'resize-tr' | 'resize-br' | 'resize-bl',
      e: React.PointerEvent
    ) => {
      const marquee = useJournalStore.getState().editor.cropMarquee;
      if (!marquee) return;
      const svgPt = clientToSvg(e.clientX, e.clientY);
      captureSvgPointer(e);

      if (action === 'move') {
        interactionRef.current = {
          kind: 'marquee-move',
          startSvg: svgPt,
          origMarquee: { ...marquee },
        };
      } else if (action === 'rotate') {
        const center = { x: marquee.x, y: marquee.y };
        interactionRef.current = {
          kind: 'marquee-rotate',
          center,
          startAngle: computeAngleDeg(center, svgPt),
          origMarquee: { ...marquee },
        };
      } else {
        const corners = getMarqueeWorldCorners(marquee);
        const map = {
          'resize-tl': { corner: 'tl' as const, oppIdx: 2 },
          'resize-tr': { corner: 'tr' as const, oppIdx: 3 },
          'resize-br': { corner: 'br' as const, oppIdx: 0 },
          'resize-bl': { corner: 'bl' as const, oppIdx: 1 },
        };
        const info = map[action];
        interactionRef.current = {
          kind: 'marquee-resize',
          corner: info.corner,
          fixedCorner: corners[info.oppIdx],
          rotation: marquee.rotation,
        };
      }
    },
    [clientToSvg]
  );

  // Figma Pen Tool: click/drag an existing anchor (or close loop when clicking anchor 0)
  const handleStartPenAnchorAction = useCallback(
    (anchorIndex: number, e: React.PointerEvent) => {
      const { penPath } = useJournalStore.getState().editor;
      const anchor = penPath.anchors[anchorIndex];
      if (!anchor) return;
      const svgPt = clientToSvg(e.clientX, e.clientY);
      captureSvgPointer(e);

      // Clicking anchor 0 while open with >= 3 points closes the loop (and dragging pulls handles just like Figma!)
      if (anchorIndex === 0 && !penPath.closed && penPath.anchors.length >= 3) {
        sfx.playTap();
        setPenPath({
          anchors: penPath.anchors,
          closed: true,
        });
        setIsDrawingPenHandle(true);
        interactionRef.current = {
          kind: 'pen-place-anchor',
          anchorIndex: 0,
          anchorOrigin: { x: anchor.x, y: anchor.y },
          dragged: false,
        };
        return;
      }

      interactionRef.current = {
        kind: 'pen-drag-anchor',
        anchorIndex,
        startSvg: svgPt,
        origPos: { x: anchor.x, y: anchor.y },
      };
    },
    [clientToSvg, setPenPath]
  );

  const handleStartPenHandleAction = useCallback(
    (anchorIndex: number, which: 'in' | 'out', e: React.PointerEvent) => {
      captureSvgPointer(e);
      setIsDrawingPenHandle(true);
      interactionRef.current = {
        kind: 'pen-drag-handle',
        anchorIndex,
        which,
      };
    },
    []
  );

  const handleStartPenMovePath = useCallback(
    (e: React.PointerEvent) => {
      const { penPath } = useJournalStore.getState().editor;
      const svgPt = clientToSvg(e.clientX, e.clientY);
      captureSvgPointer(e);
      interactionRef.current = {
        kind: 'pen-move-path',
        startSvg: svgPt,
        origAnchors: penPath.anchors.map((a) => ({
          ...a,
          handleIn: a.handleIn ? { ...a.handleIn } : null,
          handleOut: a.handleOut ? { ...a.handleOut } : null,
        })),
      };
    },
    [clientToSvg]
  );

  /** Double-click an anchor point to toggle between smooth curve handles and sharp corner */
  const handleTogglePenAnchorSmooth = useCallback(
    (anchorIndex: number) => {
      const { penPath } = useJournalStore.getState().editor;
      const anchor = penPath.anchors[anchorIndex];
      if (!anchor) return;
      sfx.playTap();

      const hasHandles = Boolean(anchor.handleIn || anchor.handleOut);
      let nextAnchor: PenAnchor;

      if (hasHandles) {
        nextAnchor = { ...anchor, handleIn: null, handleOut: null };
      } else {
        const len = penPath.anchors.length;
        const prev = penPath.anchors[(anchorIndex - 1 + len) % len];
        const next = penPath.anchors[(anchorIndex + 1) % len];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const d = Math.hypot(dx, dy) || 1;
        const handleLen = Math.min(60, Math.max(24, d * 0.22));
        const ux = (dx / d) * handleLen;
        const uy = (dy / d) * handleLen;
        nextAnchor = {
          ...anchor,
          handleIn: { x: -ux, y: -uy },
          handleOut: { x: ux, y: uy },
        };
      }

      setPenPath({
        ...penPath,
        anchors: penPath.anchors.map((a, i) =>
          i === anchorIndex ? nextAnchor : a
        ),
      });
    },
    [setPenPath]
  );

  // Tape fine-tuning handlers (drag endpoint or drag middle strip body)
  const handleStartTapeEndpoint = useCallback(
    (which: 'start' | 'end', e: React.PointerEvent) => {
      const draft = useJournalStore.getState().tapeEditor.draft;
      if (!draft) return;
      const svgPt = clientToSvg(e.clientX, e.clientY);
      captureSvgPointer(e);
      interactionRef.current = {
        kind: 'tape-drag-endpoint',
        which,
        fixedOther: which === 'start' ? { ...draft.end } : { ...draft.start },
        lastSvg: svgPt,
      };
    },
    [clientToSvg]
  );

  const handleStartTapeMoveBody = useCallback(
    (e: React.PointerEvent) => {
      const draft = useJournalStore.getState().tapeEditor.draft;
      if (!draft) return;
      const svgPt = clientToSvg(e.clientX, e.clientY);
      captureSvgPointer(e);
      interactionRef.current = {
        kind: 'tape-move-body',
        startSvg: svgPt,
        origStart: { ...draft.start },
        origEnd: { ...draft.end },
      };
    },
    [clientToSvg]
  );

  // Marker Text on-page manipulation handlers (drag, scale, rotate)
  const handleStartDragText = useCallback(
    (e: React.PointerEvent) => {
      const draft = useJournalStore.getState().markerEditor.draftText;
      if (!draft) return;
      const svgPt = clientToSvg(e.clientX, e.clientY);
      captureSvgPointer(e);
      setIsDraggingText(true);
      interactionRef.current = {
        kind: 'marker-drag-text',
        startSvg: svgPt,
        origX: draft.x,
        origY: draft.y,
        moved: false,
      };
    },
    [clientToSvg]
  );

  const handleStartResizeText = useCallback(
    (e: React.PointerEvent) => {
      const draft = useJournalStore.getState().markerEditor.draftText;
      if (!draft) return;
      const svgPt = clientToSvg(e.clientX, e.clientY);
      const center = { x: draft.x, y: draft.y };
      const startDist = Math.max(
        18,
        Math.hypot(svgPt.x - center.x, svgPt.y - center.y)
      );
      captureSvgPointer(e);
      interactionRef.current = {
        kind: 'marker-resize-text',
        center,
        startDist,
        origFontSize: draft.fontSize,
      };
    },
    [clientToSvg]
  );

  const handleStartRotateText = useCallback(
    (e: React.PointerEvent) => {
      const draft = useJournalStore.getState().markerEditor.draftText;
      if (!draft) return;
      const svgPt = clientToSvg(e.clientX, e.clientY);
      const center = { x: draft.x, y: draft.y };
      captureSvgPointer(e);
      interactionRef.current = {
        kind: 'marker-rotate-text',
        center,
        startAngle: computeAngleDeg(center, svgPt),
        origRotation: draft.rotation,
      };
    },
    [clientToSvg]
  );

  const handleSvgPointerDown: React.PointerEventHandler<SVGSVGElement> = (e) => {
    const svgPt = clientToSvg(e.clientX, e.clientY);

    // MARKER DRAW MODE: press anywhere on notebook/desk to draw smooth strokes
    if (
      markerEditor.active &&
      markerEditor.mode === 'draw' &&
      !markerEditor.drawerOpen
    ) {
      captureSvgPointer(e);
      beginMarkerStroke(svgPt);
      interactionRef.current = { kind: 'marker-draw' };
      return;
    }

    // TAPE MODE: press anywhere on desk/notebook to anchor & pull a fresh strip
    if (tapeEditor.active) {
      captureSvgPointer(e);
      beginPullTape(svgPt);
      interactionRef.current = {
        kind: 'tape-pull',
        anchorStart: svgPt,
        lastSvg: svgPt,
      };
      return;
    }

    if (!editor.active) return;
    setPointerSvgPos(svgPt);

    if (editor.isScribblingGlue && !editor.settlingPieceId) {
      captureSvgPointer(e);
      interactionRef.current = { kind: 'glue-scribble' };
      beginGlueStroke(svgPt);
      return;
    }

    if (editor.tool === 'glue') {
      selectPiece(null);
      return;
    }

    if (editor.tool === 'cut' && editor.cutMode === 'pen') {
      const { penPath } = useJournalStore.getState().editor;

      // If path is already closed and user clicks outside it, start a fresh Pen path right here!
      if (penPath.closed) {
        sfx.playTap();
        const freshAnchor: PenAnchor = {
          id: generateId(),
          x: svgPt.x,
          y: svgPt.y,
          handleIn: null,
          handleOut: null,
        };
        setPenPath({ anchors: [freshAnchor], closed: false });
        captureSvgPointer(e);
        setIsDrawingPenHandle(true);
        interactionRef.current = {
          kind: 'pen-place-anchor',
          anchorIndex: 0,
          anchorOrigin: svgPt,
          dragged: false,
        };
        return;
      }

      // Snap-close if clicking near the first anchor with >= 3 points
      if (
        penPath.anchors.length >= 3 &&
        Math.hypot(
          svgPt.x - penPath.anchors[0].x,
          svgPt.y - penPath.anchors[0].y
        ) <= PEN_CLOSE_SNAP_RADIUS
      ) {
        sfx.playTap();
        setPenPath({ anchors: penPath.anchors, closed: true });
        captureSvgPointer(e);
        setIsDrawingPenHandle(true);
        interactionRef.current = {
          kind: 'pen-place-anchor',
          anchorIndex: 0,
          anchorOrigin: { x: penPath.anchors[0].x, y: penPath.anchors[0].y },
          dragged: false,
        };
        return;
      }

      // Place a new Pen anchor (click = sharp corner, click+drag = smooth Figma Bézier handles!)
      sfx.playTap();
      const newAnchor: PenAnchor = {
        id: generateId(),
        x: svgPt.x,
        y: svgPt.y,
        handleIn: null,
        handleOut: null,
      };
      const nextIndex = penPath.anchors.length;
      setPenPath({
        anchors: [...penPath.anchors, newAnchor],
        closed: false,
      });
      captureSvgPointer(e);
      setIsDrawingPenHandle(true);
      interactionRef.current = {
        kind: 'pen-place-anchor',
        anchorIndex: nextIndex,
        anchorOrigin: svgPt,
        dragged: false,
      };
      return;
    }

    if (editor.tool === 'crop' && !editor.cropMarquee) {
      captureSvgPointer(e);
      interactionRef.current = { kind: 'marquee-draw', origin: svgPt };
      setCropMarquee({
        x: svgPt.x,
        y: svgPt.y,
        width: 24,
        height: 24,
        rotation: 0,
      });
    }
  };

  const handleSvgPointerMove: React.PointerEventHandler<SVGSVGElement> = (e) => {
    if (!isAnyEditorActive) return;
    const svgPt = clientToSvg(e.clientX, e.clientY);

    if (
      editor.isScribblingGlue ||
      (editor.tool === 'cut' && editor.cutMode === 'pen')
    ) {
      setPointerSvgPos(svgPt);
    }

    const act = interactionRef.current;
    if (!act) return;

    switch (act.kind) {
      case 'drag-piece': {
        const dx = svgPt.x - act.startSvg.x;
        const dy = svgPt.y - act.startSvg.y;
        if (!act.moved && Math.hypot(dx, dy) > 3) {
          act.moved = true;
          setDraggingPieceId(act.pieceId);
          if (!act.historyPushed) {
            pushEditorHistory();
            act.historyPushed = true;
          }
        }
        if (act.moved) {
          movePiece(act.pieceId, act.origX + dx, act.origY + dy);
          setIsOverTrash(isPointInTrashCorner(e.clientX, e.clientY));
        }
        break;
      }

      case 'rotate-piece': {
        if (!act.historyPushed) {
          pushEditorHistory();
          act.historyPushed = true;
        }
        const currAngle = computeAngleDeg(act.center, svgPt);
        rotatePiece(act.pieceId, act.origRotation + (currAngle - act.startAngle));
        break;
      }

      case 'marquee-move': {
        const dx = svgPt.x - act.startSvg.x;
        const dy = svgPt.y - act.startSvg.y;
        setCropMarquee({
          ...act.origMarquee,
          x: act.origMarquee.x + dx,
          y: act.origMarquee.y + dy,
        });
        break;
      }

      case 'marquee-rotate': {
        const currAngle = computeAngleDeg(act.center, svgPt);
        setCropMarquee({
          ...act.origMarquee,
          rotation: act.origMarquee.rotation + (currAngle - act.startAngle),
        });
        break;
      }

      case 'marquee-resize': {
        const rad = degToRad(act.rotation);
        const ux = Math.cos(rad);
        const uy = Math.sin(rad);
        const vx = -Math.sin(rad);
        const vy = Math.cos(rad);

        const relX = svgPt.x - act.fixedCorner.x;
        const relY = svgPt.y - act.fixedCorner.y;

        const projU = relX * ux + relY * uy;
        const projV = relX * vx + relY * vy;

        const signU = act.corner === 'tr' || act.corner === 'br' ? 1 : -1;
        const signV = act.corner === 'br' || act.corner === 'bl' ? 1 : -1;

        const minSize = 52;
        const width = Math.max(minSize, projU * signU);
        const height = Math.max(minSize, projV * signV);

        const signedU = width * signU;
        const signedV = height * signV;

        const centerX = act.fixedCorner.x + 0.5 * (signedU * ux + signedV * vx);
        const centerY = act.fixedCorner.y + 0.5 * (signedU * uy + signedV * vy);

        setCropMarquee({
          x: centerX,
          y: centerY,
          width,
          height,
          rotation: act.rotation,
        });
        break;
      }

      case 'marquee-draw': {
        const width = Math.max(40, Math.abs(svgPt.x - act.origin.x));
        const height = Math.max(40, Math.abs(svgPt.y - act.origin.y));
        setCropMarquee({
          x: (act.origin.x + svgPt.x) / 2,
          y: (act.origin.y + svgPt.y) / 2,
          width,
          height,
          rotation: 0,
        });
        break;
      }

      case 'pen-place-anchor': {
        const dx = svgPt.x - act.anchorOrigin.x;
        const dy = svgPt.y - act.anchorOrigin.y;
        if (!act.dragged && Math.hypot(dx, dy) > 4) {
          act.dragged = true;
        }
        if (act.dragged) {
          const { penPath } = useJournalStore.getState().editor;
          const updated = penPath.anchors.map((a, idx) =>
            idx === act.anchorIndex
              ? {
                  ...a,
                  handleOut: { x: dx, y: dy },
                  handleIn: { x: -dx, y: -dy },
                }
              : a
          );
          setPenPath({ ...penPath, anchors: updated });
        }
        break;
      }

      case 'pen-drag-anchor': {
        const dx = svgPt.x - act.startSvg.x;
        const dy = svgPt.y - act.startSvg.y;
        const { penPath } = useJournalStore.getState().editor;
        const updated = penPath.anchors.map((a, idx) =>
          idx === act.anchorIndex
            ? { ...a, x: act.origPos.x + dx, y: act.origPos.y + dy }
            : a
        );
        setPenPath({ ...penPath, anchors: updated });
        break;
      }

      case 'pen-drag-handle': {
        const { penPath } = useJournalStore.getState().editor;
        const target = penPath.anchors[act.anchorIndex];
        if (!target) break;
        const hx = svgPt.x - target.x;
        const hy = svgPt.y - target.y;
        const breakSymmetry = e.altKey;

        const updated = penPath.anchors.map((a, idx) => {
          if (idx !== act.anchorIndex) return a;
          if (act.which === 'out') {
            return {
              ...a,
              handleOut: { x: hx, y: hy },
              handleIn: breakSymmetry ? a.handleIn : { x: -hx, y: -hy },
            };
          }
          return {
            ...a,
            handleIn: { x: hx, y: hy },
            handleOut: breakSymmetry ? a.handleOut : { x: -hx, y: -hy },
          };
        });
        setPenPath({ ...penPath, anchors: updated });
        break;
      }

      case 'pen-move-path': {
        const dx = svgPt.x - act.startSvg.x;
        const dy = svgPt.y - act.startSvg.y;
        const { penPath } = useJournalStore.getState().editor;
        setPenPath({
          ...penPath,
          anchors: act.origAnchors.map((a) => ({
            ...a,
            x: a.x + dx,
            y: a.y + dy,
          })),
        });
        break;
      }

      case 'glue-scribble': {
        appendGlueStrokePoint(svgPt);
        break;
      }

      case 'tape-pull': {
        const stepDist = Math.hypot(
          svgPt.x - act.lastSvg.x,
          svgPt.y - act.lastSvg.y
        );
        if (stepDist > 1.5) {
          sfx.playTapeUnroll(stepDist);
          act.lastSvg = svgPt;
        }
        const nextEnd = e.shiftKey
          ? snapTapeEndPoint(act.anchorStart, svgPt, 15)
          : svgPt;
        updateTapeDraftEndpoints(act.anchorStart, nextEnd);
        break;
      }

      case 'tape-drag-endpoint': {
        const stepDist = Math.hypot(
          svgPt.x - act.lastSvg.x,
          svgPt.y - act.lastSvg.y
        );
        if (stepDist > 2) {
          sfx.playTapeUnroll(stepDist * 0.7);
          act.lastSvg = svgPt;
        }
        const adjusted = e.shiftKey
          ? snapTapeEndPoint(act.fixedOther, svgPt, 15)
          : svgPt;
        if (act.which === 'start') {
          updateTapeDraftEndpoints(adjusted, act.fixedOther);
        } else {
          updateTapeDraftEndpoints(act.fixedOther, adjusted);
        }
        break;
      }

      case 'tape-move-body': {
        const dx = svgPt.x - act.startSvg.x;
        const dy = svgPt.y - act.startSvg.y;
        updateTapeDraftEndpoints(
          { x: act.origStart.x + dx, y: act.origStart.y + dy },
          { x: act.origEnd.x + dx, y: act.origEnd.y + dy }
        );
        break;
      }

      case 'marker-draw': {
        appendMarkerStrokePoint(svgPt);
        break;
      }

      case 'marker-drag-text': {
        const dx = svgPt.x - act.startSvg.x;
        const dy = svgPt.y - act.startSvg.y;
        if (!act.moved && Math.hypot(dx, dy) > 2) {
          act.moved = true;
        }
        updateDraftTextTransform({
          x: act.origX + dx,
          y: act.origY + dy,
        });
        setIsOverTrash(isPointInTrashCorner(e.clientX, e.clientY));
        break;
      }

      case 'marker-resize-text': {
        const currDist = Math.max(
          16,
          Math.hypot(svgPt.x - act.center.x, svgPt.y - act.center.y)
        );
        const ratio = currDist / act.startDist;
        const nextSize = Math.max(16, Math.min(112, act.origFontSize * ratio));
        updateDraftTextTransform({ fontSize: Math.round(nextSize) });
        break;
      }

      case 'marker-rotate-text': {
        const currAngle = computeAngleDeg(act.center, svgPt);
        updateDraftTextTransform({
          rotation: act.origRotation + (currAngle - act.startAngle),
        });
        break;
      }
    }
  };

  const endInteraction = (clientX?: number, clientY?: number) => {
    const act = interactionRef.current;
    if (!act) return;
    interactionRef.current = null;

    if (act.kind === 'pen-place-anchor' || act.kind === 'pen-drag-handle') {
      setIsDrawingPenHandle(false);
    }

    if (act.kind === 'drag-piece') {
      const droppedInTrash =
        act.moved &&
        typeof clientX === 'number' &&
        typeof clientY === 'number' &&
        isPointInTrashCorner(clientX, clientY);

      setDraggingPieceId(null);
      setIsOverTrash(false);

      if (droppedInTrash) {
        deletePiece(act.pieceId);
      }
    } else if (act.kind === 'glue-scribble') {
      finishGlueStroke();
    } else if (act.kind === 'tape-pull') {
      finishPullTape();
    } else if (act.kind === 'marker-drag-text') {
      const droppedInTrash =
        act.moved &&
        typeof clientX === 'number' &&
        typeof clientY === 'number' &&
        isPointInTrashCorner(clientX, clientY);
      setIsDraggingText(false);
      setIsOverTrash(false);
      if (droppedInTrash) {
        discardDraftText();
      }
    }
  };

  const handleSvgPointerUp: React.PointerEventHandler<SVGSVGElement> = (e) => {
    try {
      svgRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    endInteraction(e.clientX, e.clientY);
  };

  const handleSvgPointerCancel: React.PointerEventHandler<SVGSVGElement> = () => {
    endInteraction();
  };

  const handlePrimaryAction = () => {
    if (editor.tool === 'crop') {
      applyCrop();
    } else if (editor.tool === 'cut') {
      applyCut();
    } else if (editor.tool === 'glue') {
      startGlueScribble();
    }
  };

  const leftPageNum = currentSpreadIndex * 2 + 1;
  const rightPageNum = currentSpreadIndex * 2 + 2;

  return (
    <main className="relative w-full h-full desk-surface overflow-hidden">
      {/* Interactive Open Spiral Notebook + Paper / Tape / Marker Canvas */}
      <NotebookSpread
        svgRef={svgRef}
        layers={currentSpread.layers}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerCancel={handleSvgPointerCancel}
        hideCursor={
          editor.active && editor.isScribblingGlue && !editor.settlingPieceId
        }
        crosshairCursor={
          markerEditor.active &&
          markerEditor.mode === 'draw' &&
          !markerEditor.drawerOpen
        }
        underRingsOverlay={
          markerEditor.active && markerEditor.draftStrokes.length > 0 ? (
            <g pointerEvents="none">
              {markerEditor.draftStrokes.map((stroke) => {
                const toolDef = getMarkerTool(stroke.tool);
                return (
                  <path
                    key={stroke.id}
                    d={buildSmoothStrokePath(stroke.points)}
                    fill="none"
                    stroke={stroke.color}
                    strokeWidth={stroke.strokeWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={toolDef.opacity}
                    filter={
                      toolDef.textured ? 'url(#pencil-graphite)' : undefined
                    }
                  />
                );
              })}
            </g>
          ) : null
        }
      >
        <PaperEditorOverlay
          editor={editor}
          pointerSvgPos={pointerSvgPos}
          draggingPieceId={draggingPieceId}
          isDrawingPenHandle={isDrawingPenHandle}
          onStartDragPiece={handleStartDragPiece}
          onStartRotatePiece={handleStartRotatePiece}
          onStartMarqueeAction={handleStartMarqueeAction}
          onStartPenAnchorAction={handleStartPenAnchorAction}
          onStartPenHandleAction={handleStartPenHandleAction}
          onStartPenMovePath={handleStartPenMovePath}
          onTogglePenAnchorSmooth={handleTogglePenAnchorSmooth}
          onCommitSettling={commitSettlingPiece}
        />
        <TapeEditorOverlay
          tapeEditor={tapeEditor}
          onStartDragEndpoint={handleStartTapeEndpoint}
          onStartMoveBody={handleStartTapeMoveBody}
        />
        <MarkerTextOverlay
          markerEditor={markerEditor}
          isDraggingText={isDraggingText}
          onStartDragText={handleStartDragText}
          onStartResizeText={handleStartResizeText}
          onStartRotateText={handleStartRotateText}
        />
      </NotebookSpread>

      {/* Main Desk Mode Chrome: 4 Left Bookmark Tabs + Page Navigation */}
      {!isAnyEditorActive && (
        <>
          <SidebarTabs openTab={openTab} onSelectTab={toggleTab} />
          <DrawerPanel
            openTab={openTab}
            onClose={closeDrawer}
            onSelectPaper={spawnPaper}
            onSelectTape={startTapeMode}
          />

          {/* Unobtrusive multi-page navigation pill at bottom center */}
          <div className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-[#FDF8E7]/80 backdrop-blur-[2px] border border-[#333330]/12 rounded-full px-2.5 py-1 shadow-[0_2px_8px_rgba(90,72,48,0.1)]">
            <button
              type="button"
              onClick={prevSpread}
              disabled={currentSpreadIndex === 0}
              title="Previous spread"
              aria-label="Previous spread"
              className="p-1 rounded-full text-[#333330] hover:bg-[#333330]/10 disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-colors"
            >
              <ChevronLeftIcon size={18} />
            </button>

            <span className="px-2 text-[13px] font-medium text-[#4A453D] tabular-nums select-none">
              Page {leftPageNum}–{rightPageNum}
            </span>

            {currentSpreadIndex < spreads.length - 1 ? (
              <button
                type="button"
                onClick={nextSpread}
                title="Next spread"
                aria-label="Next spread"
                className="p-1 rounded-full text-[#333330] hover:bg-[#333330]/10 cursor-pointer transition-colors"
              >
                <ChevronRightIcon size={18} />
              </button>
            ) : (
              <button
                type="button"
                onClick={addSpread}
                title="Add new blank spread"
                aria-label="Add new blank spread"
                className="px-2 py-0.5 rounded-full text-xs font-semibold text-[#333330] hover:bg-[#333330]/10 cursor-pointer transition-colors"
              >
                + New
              </button>
            )}
          </div>
        </>
      )}

      {/* Paper Editing Mode Chrome */}
      <EditorChrome
        editor={editor}
        isDraggingPiece={draggingPieceId !== null}
        isOverTrash={isOverTrash}
        onBackOrUndo={handleBackOrUndo}
        onCancel={handleCancel}
        onPrimaryAction={handlePrimaryAction}
        onSelectTool={setTool}
        onSetCutMode={setCutMode}
        onStampCircle={stampCirclePenPath}
        onClearPenPath={clearPenPath}
      />

      {/* Tape Editing Mode Chrome */}
      <TapeChrome
        tapeEditor={tapeEditor}
        onBackOrUndo={handleTapeBackOrUndo}
        onCancel={cancelTape}
        onCommitTape={commitTape}
        onSelectEndStyle={setTapeEndStyle}
      />

      {/* Marker Drawer (Tools & Tool-Specific Font Picker) */}
      <MarkerDrawer
        markerEditor={markerEditor}
        onClose={closeMarkerDrawer}
        onSelectTool={selectMarkerToolInDrawer}
        onBackToTools={backToMarkerToolsInDrawer}
        onSelectFont={selectMarkerFont}
      />

      {/* Marker Text Input Modal (Marker_2) */}
      <MarkerTextModal
        open={markerEditor.active && markerEditor.textModalOpen}
        initialText={markerEditor.draftText?.text ?? ''}
        onCancel={cancelTextModal}
        onConfirm={confirmTextModal}
      />

      {/* Marker Editing Mode Chrome (Persistent Marker tab, Color slider, Trash, Mode dock) */}
      <MarkerChrome
        markerEditor={markerEditor}
        isOverTrash={isOverTrash}
        onBackOrUndo={handleMarkerBackOrUndo}
        onToggleMarkerDrawer={toggleMarkerDrawer}
        onPickMode={pickMarkerMode}
        onChangeColor={setMarkerColor}
        onEditText={openTextModal}
        onDiscardText={discardDraftText}
        onCommitText={commitMarkerText}
        onCommitStrokes={commitMarkerStrokes}
        onCancel={cancelMarkerMode}
      />

      {/* Top-Right Subtle Utility Cluster (Clear Page + Undo/Redo on desk + Sound Mute toggle) */}
      <div className="fixed top-3.5 right-3.5 sm:top-5 sm:right-5 z-30 flex items-center gap-1.5">
        {!isAnyEditorActive && currentSpread.layers.length > 0 && (
          <button
            type="button"
            onClick={clearCurrentSpread}
            title="Clear current spread"
            aria-label="Clear current spread"
            className="px-2.5 py-1.5 rounded-full bg-[#FDF8E7]/80 border border-[#333330]/12 text-[12px] font-medium text-[#4A453D] hover:bg-[#FDF8E7] hover:text-[#D13B3B] shadow-xs cursor-pointer transition-colors"
          >
            Clear page
          </button>
        )}

        {!isAnyEditorActive && (pastSpreads.length > 0 || futureSpreads.length > 0) && (
          <div className="flex items-center bg-[#FDF8E7]/80 border border-[#333330]/12 rounded-full p-0.5 shadow-xs">
            <button
              type="button"
              onClick={undoSpread}
              disabled={pastSpreads.length === 0}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="p-1.5 rounded-full text-[#333330] hover:bg-[#333330]/10 disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-colors"
            >
              <UndoSmallIcon size={16} />
            </button>
            <button
              type="button"
              onClick={redoSpread}
              disabled={futureSpreads.length === 0}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className="p-1.5 rounded-full text-[#333330] hover:bg-[#333330]/10 disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-colors"
            >
              <RedoSmallIcon size={16} />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={toggleMute}
          title={muted ? 'Unmute sounds' : 'Mute sounds'}
          aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
          className="p-2 rounded-full bg-[#FDF8E7]/80 border border-[#333330]/12 text-[#333330] hover:bg-[#FDF8E7] shadow-xs cursor-pointer transition-colors"
        >
          {muted ? <SoundOffIcon size={17} /> : <SoundOnIcon size={17} />}
        </button>
      </div>

      {/* Gentle Toast Hint */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#333330] text-[#FDF8E7] text-sm font-medium px-4 py-2 rounded-full shadow-md pointer-events-none"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
};
