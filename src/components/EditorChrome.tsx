import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CutInteractionMode,
  PaperEditorSession,
  PaperToolId,
} from '../types/journal';
import {
  CropDashedBoxIcon,
  GlueBottleIcon,
  ScissorsIcon,
  TrashBinIcon,
  UTurnBackIcon,
} from './Icons';

interface EditorChromeProps {
  editor: PaperEditorSession;
  isDraggingPiece: boolean;
  isOverTrash: boolean;
  onBackOrUndo: () => void;
  onCancel: () => void;
  onPrimaryAction: () => void;
  onSelectTool: (tool: PaperToolId) => void;
  onSetCutMode: (mode: CutInteractionMode) => void;
  onStampCircle: () => void;
  onClearPenPath: () => void;
}

export const EditorChrome: React.FC<EditorChromeProps> = ({
  editor,
  isDraggingPiece,
  isOverTrash,
  onBackOrUndo,
  onCancel,
  onPrimaryAction,
  onSelectTool,
  onSetCutMode,
  onStampCircle,
  onClearPenPath,
}) => {
  if (!editor.active) return null;

  const showTrash =
    !editor.isScribblingGlue &&
    (editor.pieces.length > 1 || isDraggingPiece);

  const isGlueUnselected =
    editor.tool === 'glue' &&
    !editor.isScribblingGlue &&
    !editor.selectedPieceId;

  const primaryLabel =
    editor.tool === 'crop'
      ? 'Crop'
      : editor.tool === 'cut'
      ? 'Cut'
      : 'Glue';

  const gluePercent = Math.min(100, Math.round((editor.glueCoverage / 0.36) * 100));
  const hasPenPoints = editor.penPath.anchors.length > 0;

  return (
    <div className="fixed inset-0 z-30 pointer-events-none">
      {/* TOP-LEFT: Bold black U-turn Back / Undo button (Mockups 3-10) */}
      <button
        type="button"
        onClick={onBackOrUndo}
        title={
          editor.tool === 'cut' && hasPenPoints
            ? 'Undo last Pen point'
            : editor.history.length > 0
            ? 'Undo last paper edit'
            : 'Back to desk'
        }
        aria-label={
          editor.tool === 'cut' && hasPenPoints
            ? 'Undo last pen point'
            : editor.history.length > 0
            ? 'Undo last edit'
            : 'Back to desk'
        }
        className="pointer-events-auto fixed top-4 left-4 sm:top-6 sm:left-6 p-1.5 rounded-xl hover:bg-black/5 active:scale-95 transition cursor-pointer focus:outline-none"
      >
        <UTurnBackIcon size={46} />
      </button>

      {/* TOP-CENTER: Figma Pen Tool controls when Scissors/Cut mode is active */}
      <AnimatePresence>
        {editor.tool === 'cut' && (
          <motion.div
            key="pen-toolbar"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none"
          >
            <div className="pointer-events-auto flex items-center gap-1 bg-[#FDF8E7]/95 border border-[#333330]/15 rounded-full p-1 shadow-[0_3px_10px_rgba(70,55,35,0.12)]">
              <button
                type="button"
                onClick={() => onSetCutMode('pen')}
                className={`px-3.5 py-1 rounded-full text-[13px] font-medium cursor-pointer transition-colors ${
                  editor.cutMode === 'pen'
                    ? 'bg-[#B5B2EA] text-[#141412]'
                    : 'text-[#4A453D] hover:bg-black/5'
                }`}
              >
                Pen
              </button>
              <button
                type="button"
                onClick={() => onSetCutMode('move')}
                className={`px-3.5 py-1 rounded-full text-[13px] font-medium cursor-pointer transition-colors ${
                  editor.cutMode === 'move'
                    ? 'bg-[#B5B2EA] text-[#141412]'
                    : 'text-[#4A453D] hover:bg-black/5'
                }`}
              >
                Move
              </button>

              <span className="w-[1px] h-4 bg-[#333330]/15 mx-0.5" />

              <button
                type="button"
                onClick={onStampCircle}
                title="Drop an editable 4-point Bézier circle"
                className="px-3 py-1 rounded-full text-[13px] font-medium text-[#2A2825] hover:bg-[#60BD56]/25 cursor-pointer transition-colors"
              >
                + Circle
              </button>

              {hasPenPoints && (
                <button
                  type="button"
                  onClick={onClearPenPath}
                  title="Clear Pen path"
                  className="px-2.5 py-1 rounded-full text-[12px] font-medium text-[#D13B3B] hover:bg-[#FF4D4D]/15 cursor-pointer transition-colors"
                >
                  Clear
                </button>
              )}
            </div>

            <span className="text-[12px] text-[#5B5449] bg-[#EAE0C8]/85 px-2.5 py-0.5 rounded-full">
              {editor.cutMode === 'pen'
                ? editor.penPath.closed
                  ? 'Drag dots/handles to reshape · Drag inside to move · Click Cut'
                  : 'Click: corner · Drag: curve · Click 1st dot: close shape'
                : 'Drag cut pieces to move or drop in Trash · Switch to Pen to cut again'}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle cozy hint pill during interactive glue scribble */}
      <AnimatePresence>
        {editor.isScribblingGlue && !editor.settlingPieceId && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-5 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-[#FDF8E7]/90 border border-[#333330]/15 rounded-full px-4 py-1.5 shadow-sm"
          >
            <span className="text-sm font-medium text-[#2F2D29]">
              Spread glue across the paper
            </span>
            <div className="w-20 h-2 rounded-full bg-[#DED5BE] overflow-hidden">
              <div
                className="h-full bg-[#60BD56] transition-all duration-100 rounded-full"
                style={{ width: `${gluePercent}%` }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* BOTTOM-LEFT: Coral-red angled corner triangle with black Trash Bin icon (Mockup 10) */}
      <AnimatePresence>
        {showTrash && (
          <motion.div
            key="trash-corner"
            initial={{ x: -160, y: 160, opacity: 0 }}
            animate={{
              x: 0,
              y: 0,
              opacity: 1,
              scale: isOverTrash ? 1.09 : 1,
            }}
            exit={{ x: -160, y: 160, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            style={{ transformOrigin: 'bottom left' }}
            className="fixed bottom-0 left-0 w-[180px] h-[180px] pointer-events-none select-none"
            aria-label="Drop paper piece here to trash"
          >
            <svg
              viewBox="0 0 180 180"
              className="w-full h-full block"
              aria-hidden="true"
            >
              <polygon
                points="0,0 180,180 0,180"
                fill={isOverTrash ? '#F04E4E' : '#DC6262'}
              />
            </svg>
            <motion.div
              animate={
                isOverTrash
                  ? { rotate: [-6, 6, -4, 4, 0], scale: 1.14 }
                  : { rotate: 0, scale: 1 }
              }
              transition={{ duration: 0.35 }}
              className="absolute left-[22px] bottom-[22px]"
            >
              <TrashBinIcon size={54} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* BOTTOM-CENTER: Cancel + contextual Action button (Glue / Cut / Crop) */}
      <div className="fixed bottom-5 sm:bottom-7 left-1/2 -translate-x-1/2 flex items-end gap-4 sm:gap-5 pointer-events-auto">
        <button
          type="button"
          onClick={onCancel}
          className="action-btn min-w-[132px] sm:min-w-[148px] h-[44px] sm:h-[48px] px-6 bg-[#FF4D4D] text-[#141412] text-[19px] font-normal cursor-pointer shadow-[0_2px_6px_rgba(60,30,20,0.12)]"
        >
          Cancel
        </button>

        {!editor.isScribblingGlue && (
          <div className="relative flex flex-col items-center">
            {/* "Click paper" hint directly above disabled dark-gray Glue button */}
            <AnimatePresence>
              {isGlueUnselected && (
                <motion.span
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.14 }}
                  className="absolute -top-8 whitespace-nowrap text-[#191917] text-[18px] font-normal pointer-events-none"
                >
                  Click paper
                </motion.span>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={onPrimaryAction}
              disabled={isGlueUnselected}
              className={`action-btn min-w-[132px] sm:min-w-[148px] h-[44px] sm:h-[48px] px-6 text-[#141412] text-[19px] font-normal shadow-[0_2px_6px_rgba(60,30,20,0.12)] ${
                isGlueUnselected
                  ? 'bg-[#555555] cursor-not-allowed opacity-95'
                  : 'bg-[#60BD56] cursor-pointer'
              }`}
            >
              {primaryLabel}
            </button>
          </div>
        )}
      </div>

      {/* BOTTOM-RIGHT: 3-Tool Dock with lavender square (#B5B2EA) active highlight */}
      <div className="fixed bottom-0 right-2 sm:right-4 flex items-end gap-0.5 pointer-events-auto">
        {(
          [
            {
              id: 'glue' as PaperToolId,
              label: 'Glue tool',
              icon: <GlueBottleIcon size={34} />,
            },
            {
              id: 'cut' as PaperToolId,
              label: 'Scissors pen cut tool',
              icon: <ScissorsIcon size={32} />,
            },
            {
              id: 'crop' as PaperToolId,
              label: 'Crop tool',
              icon: <CropDashedBoxIcon size={36} />,
            },
          ] as const
        ).map((item) => {
          const isActive = editor.tool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTool(item.id)}
              title={item.label}
              aria-label={item.label}
              aria-pressed={isActive}
              className={`relative w-[56px] sm:w-[64px] h-[56px] sm:h-[64px] flex items-center justify-center transition-colors cursor-pointer focus:outline-none ${
                isActive ? 'bg-[#B5B2EA]' : 'bg-transparent hover:bg-[#B5B2EA]/35'
              }`}
            >
              {item.icon}
            </button>
          );
        })}
      </div>
    </div>
  );
};
