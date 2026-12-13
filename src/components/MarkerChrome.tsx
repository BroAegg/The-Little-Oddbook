import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MarkerEditorSession, MarkerMode } from '../types/journal';
import {
  MarkerDrawModeIcon,
  MarkerTextModeIcon,
  TrashBinIcon,
  UTurnBackIcon,
} from './Icons';
import { RainbowColorSlider } from './RainbowColorSlider';

interface MarkerChromeProps {
  markerEditor: MarkerEditorSession;
  isOverTrash: boolean;
  onBackOrUndo: () => void;
  onToggleMarkerDrawer: () => void;
  onPickMode: (mode: MarkerMode) => void;
  onChangeColor: (hex: string) => void;
  onEditText: () => void;
  onDiscardText: () => void;
  onCommitText: () => void;
  onCommitStrokes: () => void;
  onCancel: () => void;
}

export const MarkerChrome: React.FC<MarkerChromeProps> = ({
  markerEditor,
  isOverTrash,
  onBackOrUndo,
  onToggleMarkerDrawer,
  onPickMode,
  onChangeColor,
  onEditText,
  onDiscardText,
  onCommitText,
  onCommitStrokes,
  onCancel,
}) => {
  if (!markerEditor.active) return null;

  const inTextReady =
    markerEditor.mode === 'text' &&
    markerEditor.draftText !== null &&
    !markerEditor.textModalOpen;

  const inDrawMode = markerEditor.mode === 'draw';
  const hasStrokes = markerEditor.draftStrokes.length > 0;
  const showColorSlider =
    markerEditor.mode !== null && !markerEditor.textModalOpen;
  const showPersistentMarkerTab =
    markerEditor.mode !== null && !markerEditor.drawerOpen;
  const showTrash = inTextReady && !markerEditor.drawerOpen;

  return (
    <div className="fixed inset-0 z-[55] pointer-events-none">
      {/* TOP-LEFT: Bold black U-turn Back / Undo arrow (visible once mode is picked) */}
      {markerEditor.mode !== null && !markerEditor.drawerOpen && (
        <button
          type="button"
          onClick={onBackOrUndo}
          title={
            inDrawMode && hasStrokes
              ? 'Undo last stroke'
              : 'Back to desk'
          }
          aria-label={
            inDrawMode && hasStrokes ? 'Undo last stroke' : 'Back to desk'
          }
          className="pointer-events-auto fixed top-4 left-4 sm:top-6 sm:left-6 p-1.5 rounded-xl hover:bg-black/5 active:scale-95 transition cursor-pointer focus:outline-none"
        >
          <UTurnBackIcon size={46} />
        </button>
      )}

      {/* PERSISTENT LEFT-EDGE SINGLE `Marker` BOOKMARK TAB (Marker_2, Marker_7, Marker_9, Marker_10) */}
      {showPersistentMarkerTab && (
        <motion.button
          type="button"
          onClick={onToggleMarkerDrawer}
          initial={{ x: -16 }}
          animate={{ x: -16 }}
          whileHover={{ x: -10 }}
          whileTap={{ x: -13 }}
          transition={{ type: 'spring', stiffness: 450, damping: 32 }}
          style={{ top: 'calc(23.5vh - 18px)' }}
          className="fixed left-0 w-[74px] h-[23.5vh] min-h-[146px] max-h-[210px] pl-[16px] pointer-events-auto cursor-pointer focus:outline-none"
          aria-label="Open Marker tools drawer"
        >
          <svg
            viewBox="0 0 76 185"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full drop-shadow-[1px_2px_2px_rgba(45,40,80,0.14)]"
            aria-hidden="true"
          >
            <polygon points="0,0 76,0 76,144 16,185 0,185" fill="#7A89E6" />
          </svg>
          <span
            className="relative z-10 flex items-center justify-center w-full h-[80%] text-[#151513] font-medium tracking-[0.02em] text-[20px] sm:text-[22px]"
            style={{
              writingMode: 'vertical-rl',
              textOrientation: 'mixed',
            }}
          >
            Marker
          </span>
        </motion.button>
      )}

      {/* RIGHT-EDGE VERTICAL RAINBOW COLOR SLIDER + BLACK/WHITE QUICK DOTS */}
      {showColorSlider && (
        <RainbowColorSlider
          color={markerEditor.color}
          onChangeColor={onChangeColor}
        />
      )}

      {/* BOTTOM-LEFT TRASH CORNER IN TEXT MODE (Marker_7 — supports drag-to-trash AND click-to-trash) */}
      <AnimatePresence>
        {showTrash && (
          <motion.button
            key="marker-text-trash"
            type="button"
            onClick={onDiscardText}
            title="Trash draft text (or drag text here)"
            aria-label="Trash draft text"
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
            className="fixed bottom-0 left-0 w-[180px] h-[180px] pointer-events-auto cursor-pointer select-none focus:outline-none"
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
          </motion.button>
        )}
      </AnimatePresence>

      {/* BOTTOM-CENTER ACTION BAR */}
      {inTextReady && !markerEditor.drawerOpen && (
        /* Text Mode 3-button bar: Cancel / Edit Text / Oke (Marker_7) */
        <div className="fixed bottom-5 sm:bottom-7 left-1/2 -translate-x-1/2 flex items-end gap-2.5 sm:gap-3.5 md:gap-4 pointer-events-auto">
          <button
            type="button"
            onClick={onCancel}
            className="action-btn min-w-[94px] sm:min-w-[112px] md:min-w-[132px] h-[42px] sm:h-[46px] px-3.5 sm:px-5 bg-[#FF4D4D] text-[#141412] text-[16px] sm:text-[18px] font-normal cursor-pointer shadow-[0_2px_6px_rgba(60,30,20,0.12)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onEditText}
            className="action-btn min-w-[98px] sm:min-w-[116px] md:min-w-[134px] h-[42px] sm:h-[46px] px-3.5 sm:px-5 bg-[#999999] text-[#141412] text-[16px] sm:text-[18px] font-normal cursor-pointer shadow-[0_2px_6px_rgba(60,30,20,0.12)]"
          >
            Edit Text
          </button>
          <button
            type="button"
            onClick={onCommitText}
            className="action-btn min-w-[94px] sm:min-w-[112px] md:min-w-[132px] h-[42px] sm:h-[46px] px-3.5 sm:px-5 bg-[#60BD56] text-[#141412] text-[16px] sm:text-[18px] font-normal cursor-pointer shadow-[0_2px_6px_rgba(60,30,20,0.12)]"
          >
            Oke
          </button>
        </div>
      )}

      {inDrawMode && !markerEditor.drawerOpen && (
        /* Draw Mode 2-button bar: Cancel / Oke (Marker_9 & Marker_10) */
        <div className="fixed bottom-5 sm:bottom-7 left-1/2 -translate-x-1/2 flex items-end gap-4 sm:gap-5 pointer-events-auto">
          <button
            type="button"
            onClick={onCancel}
            className="action-btn min-w-[132px] sm:min-w-[148px] h-[44px] sm:h-[48px] px-6 bg-[#FF4D4D] text-[#141412] text-[19px] font-normal cursor-pointer shadow-[0_2px_6px_rgba(60,30,20,0.12)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onCommitStrokes}
            disabled={!hasStrokes}
            className={`action-btn min-w-[132px] sm:min-w-[148px] h-[44px] sm:h-[48px] px-6 text-[#141412] text-[19px] font-normal shadow-[0_2px_6px_rgba(60,30,20,0.12)] ${
              hasStrokes
                ? 'bg-[#60BD56] cursor-pointer'
                : 'bg-[#999999] cursor-not-allowed opacity-95'
            }`}
          >
            Oke
          </button>
        </div>
      )}

      {/* BOTTOM-RIGHT DUAL MODE SELECTOR (T Text & Pen Nib Draw — always accessible even when drawer open!) */}
      <div className="fixed bottom-1 right-2 sm:right-4 flex flex-col items-end pointer-events-auto">
        {markerEditor.mode === null && (
          <motion.span
            key={markerEditor.modeHintPulse}
            initial={markerEditor.modeHintPulse > 0 ? { scale: 1.15 } : false}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 450, damping: 18 }}
            className="mb-1.5 mr-1 text-[18px] sm:text-[20px] text-[#141412] font-normal select-none"
          >
            pick mode first
          </motion.span>
        )}

        <div className="flex items-end gap-1">
          <button
            type="button"
            onClick={() => onPickMode('text')}
            title="Text mode"
            aria-label="Text mode"
            aria-pressed={markerEditor.mode === 'text'}
            className={`w-[60px] sm:w-[66px] h-[60px] sm:h-[66px] flex items-center justify-center transition-colors cursor-pointer focus:outline-none ${
              markerEditor.mode === 'text'
                ? 'bg-[#B5B2EA]'
                : 'bg-transparent hover:bg-[#B5B2EA]/35'
            }`}
          >
            <MarkerTextModeIcon size={40} />
          </button>

          <button
            type="button"
            onClick={() => onPickMode('draw')}
            title="Freehand draw mode"
            aria-label="Freehand draw mode"
            aria-pressed={markerEditor.mode === 'draw'}
            className={`w-[60px] sm:w-[66px] h-[60px] sm:h-[66px] flex items-center justify-center transition-colors cursor-pointer focus:outline-none ${
              markerEditor.mode === 'draw'
                ? 'bg-[#B5B2EA]'
                : 'bg-transparent hover:bg-[#B5B2EA]/35'
            }`}
          >
            <MarkerDrawModeIcon size={40} />
          </button>
        </div>
      </div>
    </div>
  );
};
