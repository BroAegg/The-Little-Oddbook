import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useJournalStore } from '../store/useJournalStore';
import { CropMarquee, PaperPiece, Point } from '../types/journal';
import {
  degToRad,
  getMarqueeWorldCorners,
  getWorldPolygon,
  polygonCentroid,
} from '../utils/polygonMath';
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
import { NotebookSpread } from './NotebookSpread';
import { computeAngleDeg, PaperEditorOverlay } from './PaperEditorOverlay';
import { SidebarTabs } from './SidebarTabs';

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
      kind: 'cut-endpoint';
      which: 'start' | 'end';
    }
  | {
      kind: 'cut-move';
      startSvg: Point;
      origStart: Point;
      origEnd: Point;
    }
  | {
      kind: 'cut-draw';
      origin: Point;
    }
  | {
      kind: 'glue-scribble';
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
  const [isOverTrash, setIsOverTrash] = useState(false);

  const {
    spreads,
    currentSpreadIndex,
    pastSpreads,
    futureSpreads,
    openTab,
    muted,
    editor,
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
    setCutLine,
    applyCut,
    startGlueScribble,
    beginGlueStroke,
    appendGlueStrokePoint,
    finishGlueStroke,
    commitSettlingPiece,
    handleCancel,
    handleBackOrUndo,
  } = useJournalStore();

  const currentSpread = spreads[currentSpreadIndex] ?? spreads[0];

  // Auto-dismiss transient toast feedback
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => clearToast(), 2400);
    return () => window.clearTimeout(timer);
  }, [toastMessage, clearToast]);

  // Global keyboard shortcuts (Undo / Redo / Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (editor.active) {
          handleBackOrUndo();
        } else if (e.shiftKey) {
          redoSpread();
        } else {
          undoSpread();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        if (!editor.active) {
          e.preventDefault();
          redoSpread();
        }
      } else if (e.key === 'Escape') {
        if (openTab) {
          closeDrawer();
        } else if (editor.active) {
          handleCancel();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editor.active, openTab, handleBackOrUndo, handleCancel, undoSpread, redoSpread, closeDrawer]);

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
        // [tl=0, tr=1, br=2, bl=3] -> opposite corner stays anchored while resizing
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

  const handleStartCutLineAction = useCallback(
    (action: 'start' | 'end' | 'move', e: React.PointerEvent) => {
      const cutLine = useJournalStore.getState().editor.cutLine;
      if (!cutLine) return;
      const svgPt = clientToSvg(e.clientX, e.clientY);
      captureSvgPointer(e);

      if (action === 'move') {
        interactionRef.current = {
          kind: 'cut-move',
          startSvg: svgPt,
          origStart: { ...cutLine.start },
          origEnd: { ...cutLine.end },
        };
      } else {
        interactionRef.current = {
          kind: 'cut-endpoint',
          which: action,
        };
      }
    },
    [clientToSvg]
  );

  const handleSvgPointerDown: React.PointerEventHandler<SVGSVGElement> = (e) => {
    if (!editor.active) return;
    const svgPt = clientToSvg(e.clientX, e.clientY);
    setPointerSvgPos(svgPt);

    if (editor.isScribblingGlue && !editor.settlingPieceId) {
      captureSvgPointer(e);
      interactionRef.current = { kind: 'glue-scribble' };
      beginGlueStroke(svgPt);
      return;
    }

    if (editor.tool === 'glue') {
      // Clicking empty desk/notebook deselects active paper (returning to "Click paper" state)
      selectPiece(null);
      return;
    }

    if (editor.tool === 'cut') {
      // Dragging starting outside a paper piece draws a fresh cut line
      captureSvgPointer(e);
      interactionRef.current = { kind: 'cut-draw', origin: svgPt };
      setCutLine({ start: svgPt, end: svgPt });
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
    if (!editor.active) return;
    const svgPt = clientToSvg(e.clientX, e.clientY);
    if (editor.isScribblingGlue) {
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

        // Project onto local rotated axes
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

      case 'cut-endpoint': {
        const current = useJournalStore.getState().editor.cutLine;
        if (!current) return;
        setCutLine(
          act.which === 'start'
            ? { start: svgPt, end: current.end }
            : { start: current.start, end: svgPt }
        );
        break;
      }

      case 'cut-move': {
        const dx = svgPt.x - act.startSvg.x;
        const dy = svgPt.y - act.startSvg.y;
        setCutLine({
          start: { x: act.origStart.x + dx, y: act.origStart.y + dy },
          end: { x: act.origEnd.x + dx, y: act.origEnd.y + dy },
        });
        break;
      }

      case 'cut-draw': {
        setCutLine({ start: act.origin, end: svgPt });
        break;
      }

      case 'glue-scribble': {
        appendGlueStrokePoint(svgPt);
        break;
      }
    }
  };

  const endInteraction = (clientX?: number, clientY?: number) => {
    const act = interactionRef.current;
    if (!act) return;
    interactionRef.current = null;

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
    } else if (act.kind === 'cut-draw') {
      const line = useJournalStore.getState().editor.cutLine;
      if (line && Math.hypot(line.end.x - line.start.x, line.end.y - line.start.y) < 18) {
        setCutLine(null);
      }
    } else if (act.kind === 'glue-scribble') {
      finishGlueStroke();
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
      {/* Interactive Open Spiral Notebook + Paper Editing Canvas */}
      <NotebookSpread
        svgRef={svgRef}
        layers={currentSpread.layers}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerCancel={handleSvgPointerCancel}
        hideCursor={editor.active && editor.isScribblingGlue && !editor.settlingPieceId}
      >
        <PaperEditorOverlay
          editor={editor}
          pointerSvgPos={pointerSvgPos}
          draggingPieceId={draggingPieceId}
          onStartDragPiece={handleStartDragPiece}
          onStartRotatePiece={handleStartRotatePiece}
          onStartMarqueeAction={handleStartMarqueeAction}
          onStartCutLineAction={handleStartCutLineAction}
          onCommitSettling={commitSettlingPiece}
        />
      </NotebookSpread>

      {/* Main Desk Mode Chrome: 4 Left Bookmark Tabs + Page Navigation */}
      {!editor.active && (
        <>
          <SidebarTabs openTab={openTab} onSelectTab={toggleTab} />
          <DrawerPanel
            openTab={openTab}
            onClose={closeDrawer}
            onSelectPaper={spawnPaper}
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
      />

      {/* Top-Right Subtle Utility Cluster (Clear Page + Undo/Redo on desk + Sound Mute toggle) */}
      <div className="fixed top-3.5 right-3.5 sm:top-5 sm:right-5 z-30 flex items-center gap-1.5">
        {!editor.active && currentSpread.layers.length > 0 && (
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

        {!editor.active && (pastSpreads.length > 0 || futureSpreads.length > 0) && (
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

      {/* Gentle Toast Hint (e.g. if Cut or Crop doesn't intersect any paper) */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-[#333330] text-[#FDF8E7] text-sm font-medium px-4 py-2 rounded-full shadow-md pointer-events-none"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
};
