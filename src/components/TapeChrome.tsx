import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { TapeEditorSession, TapeEndStyle } from '../types/journal';
import {
  TapeStraightIcon,
  TapeZigzagIcon,
  UTurnBackIcon,
} from './Icons';

interface TapeChromeProps {
  tapeEditor: TapeEditorSession;
  onBackOrUndo: () => void;
  onCancel: () => void;
  onCommitTape: () => void;
  onSelectEndStyle: (style: TapeEndStyle) => void;
}

export const TapeChrome: React.FC<TapeChromeProps> = ({
  tapeEditor,
  onBackOrUndo,
  onCancel,
  onCommitTape,
  onSelectEndStyle,
}) => {
  if (!tapeEditor.active) return null;

  const hasValidDraft =
    tapeEditor.draft !== null &&
    !tapeEditor.isPulling &&
    Math.hypot(
      tapeEditor.draft.end.x - tapeEditor.draft.start.x,
      tapeEditor.draft.end.y - tapeEditor.draft.start.y
    ) >= 16;

  return (
    <div className="fixed inset-0 z-30 pointer-events-none">
      {/* TOP-LEFT: Bold black U-turn Back / Undo arrow (Tape_2 & Tape_3) */}
      <button
        type="button"
        onClick={onBackOrUndo}
        title={tapeEditor.draft ? 'Clear draft tape' : 'Back to desk'}
        aria-label={tapeEditor.draft ? 'Clear draft tape' : 'Back to desk'}
        className="pointer-events-auto fixed top-4 left-4 sm:top-6 sm:left-6 p-1.5 rounded-xl hover:bg-black/5 active:scale-95 transition cursor-pointer focus:outline-none"
      >
        <UTurnBackIcon size={46} />
      </button>

      {/* Subtle cozy Shift-snap / fine-tune micro-tip */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 pointer-events-none">
        <span className="text-[12px] text-[#5B5449] bg-[#EAE0C8]/85 px-3 py-1 rounded-full">
          {tapeEditor.draft
            ? 'Drag endpoints to adjust · Hold Shift to snap 15° · Drag strip to move'
            : 'Click & drag across the page to pull tape · Hold Shift for straight angles'}
        </span>
      </div>

      {/* BOTTOM-CENTER: Red Cancel + contextual Tape button (Tape_2 & Tape_3) */}
      <div className="fixed bottom-5 sm:bottom-7 left-1/2 -translate-x-1/2 flex items-end gap-4 sm:gap-5 pointer-events-auto">
        <button
          type="button"
          onClick={onCancel}
          className="action-btn min-w-[132px] sm:min-w-[148px] h-[44px] sm:h-[48px] px-6 bg-[#FF4D4D] text-[#141412] text-[19px] font-normal cursor-pointer shadow-[0_2px_6px_rgba(60,30,20,0.12)]"
        >
          Cancel
        </button>

        <div className="relative flex flex-col items-center">
          <AnimatePresence>
            {!hasValidDraft && (
              <motion.span
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.14 }}
                className="absolute -top-8 whitespace-nowrap text-[#191917] text-[17px] font-normal pointer-events-none"
              >
                Drag to pull tape
              </motion.span>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={onCommitTape}
            disabled={!hasValidDraft}
            className={`action-btn min-w-[132px] sm:min-w-[148px] h-[44px] sm:h-[48px] px-6 text-[#141412] text-[19px] font-normal shadow-[0_2px_6px_rgba(60,30,20,0.12)] ${
              hasValidDraft
                ? 'bg-[#60BD56] cursor-pointer'
                : 'bg-[#555555] cursor-not-allowed opacity-95'
            }`}
          >
            Tape
          </button>
        </div>
      </div>

      {/* BOTTOM-RIGHT: 2 End-Style Icons (= Straight & ^^ Zigzag) with #B5B2EA active highlight */}
      <div className="fixed bottom-0 right-2 sm:right-4 flex items-end gap-0.5 pointer-events-auto">
        {(
          [
            {
              id: 'straight' as TapeEndStyle,
              label: 'Straight cut tape ends',
              icon: <TapeStraightIcon size={36} />,
            },
            {
              id: 'zigzag' as TapeEndStyle,
              label: 'Zigzag dispenser-torn tape ends',
              icon: <TapeZigzagIcon size={38} />,
            },
          ] as const
        ).map((item) => {
          const isActive = tapeEditor.endStyle === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectEndStyle(item.id)}
              title={item.label}
              aria-label={item.label}
              aria-pressed={isActive}
              className={`relative w-[60px] sm:w-[68px] h-[60px] sm:h-[68px] flex items-center justify-center transition-colors cursor-pointer focus:outline-none ${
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
