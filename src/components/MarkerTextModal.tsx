import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface MarkerTextModalProps {
  open: boolean;
  initialText: string;
  onCancel: () => void;
  onConfirm: (text: string) => void;
}

/**
 * Centered minimalist light-gray text input modal matching Marker_2:
 * - Clean underline input with autofocus
 * - Bottom-left "input text" caption + bottom-right inline "Cancel" and "ok"
 */
export const MarkerTextModal: React.FC<MarkerTextModalProps> = ({
  open,
  initialText,
  onCancel,
  onConfirm,
}) => {
  const [value, setValue] = useState(initialText);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setValue(initialText);
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 30);
      return () => window.clearTimeout(id);
    }
  }, [open, initialText]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(value);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="text-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-40 flex items-center justify-center pointer-events-auto"
        >
          <motion.form
            onSubmit={handleSubmit}
            initial={{ scale: 0.96, y: 6, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 6, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="w-[min(86vw,380px)] bg-[#D9D9D9] px-7 pt-5 pb-4 shadow-[0_6px_20px_rgba(40,34,26,0.16)] -mt-12"
          >
            <input
              ref={inputRef}
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  onCancel();
                }
              }}
              placeholder="Type your note..."
              aria-label="Journal text"
              className="w-full bg-transparent border-b border-[#3A3936] pb-1.5 text-[24px] leading-snug text-[#141412] placeholder:text-[#7A7873] focus:outline-none focus:border-[#141412]"
            />

            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-[11px] text-[#2A2926] tracking-wide">
                input text
              </span>

              <div className="flex items-center gap-5">
                <button
                  type="button"
                  onClick={onCancel}
                  className="text-[22px] text-[#141412] hover:opacity-70 transition cursor-pointer focus:outline-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="text-[22px] text-[#141412] font-medium hover:opacity-70 transition cursor-pointer focus:outline-none"
                >
                  ok
                </button>
              </div>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
