import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getMarkerTool, MARKER_TOOLS } from '../data/markerRegistry';
import { MarkerEditorSession, MarkerToolId } from '../types/journal';
import { UTurnBackIcon } from './Icons';
import { MarkerToolIllustration } from './MarkerToolsArt';

interface MarkerDrawerProps {
  markerEditor: MarkerEditorSession;
  onClose: () => void;
  onSelectTool: (tool: MarkerToolId) => void;
  onBackToTools: () => void;
  onSelectFont: (tool: MarkerToolId, fontFamily: string) => void;
}

/**
 * Periwinkle-blue (#7A89E6) slide-out Marker drawer matching Marker_1, Marker_3..6, Marker_8:
 * - 'tools' view: 3 vertical writing instruments (Marker, Pen, Pencil) with active translucent periwinkle highlight
 * - 'fonts' view (Text Mode): compact back arrow + font cards live-previewing the player's actual typed text
 */
export const MarkerDrawer: React.FC<MarkerDrawerProps> = ({
  markerEditor,
  onClose,
  onSelectTool,
  onBackToTools,
  onSelectFont,
}) => {
  const isOpen = markerEditor.active && markerEditor.drawerOpen;
  const fontToolDef = getMarkerTool(markerEditor.fontPickerTool);
  const previewText = markerEditor.draftText?.text.trim() || 'People Change';

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Click-outside backdrop (below right-edge color slider & bottom-right mode dock) */}
          <motion.div
            key="marker-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/[0.03]"
            aria-hidden="true"
          />

          <motion.aside
            key="marker-drawer-panel"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="fixed left-0 top-0 bottom-0 z-50 w-[min(60vw,640px)] min-w-[310px] bg-[#7A89E6] flex"
            aria-label="Marker drawer"
          >
            {/* Attached Marker Bookmark Tab at its natural 2nd vertical slot */}
            <button
              type="button"
              onClick={onClose}
              title="Close Marker drawer"
              style={{ top: 'calc(23.5vh - 18px)' }}
              className="absolute -right-[56px] w-[57px] h-[23.5vh] min-h-[146px] max-h-[210px] cursor-pointer focus:outline-none"
            >
              <svg
                viewBox="0 0 60 185"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full drop-shadow-[2px_3px_3px_rgba(45,40,80,0.16)]"
                aria-hidden="true"
              >
                <polygon points="0,0 60,0 60,144 0,185" fill="#7A89E6" />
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
            </button>

            {markerEditor.drawerView === 'tools' ? (
              /* 3 Vertical Writing Instruments (Marker_1, Marker_3, Marker_5, Marker_8) */
              <div className="w-full h-full px-6 sm:px-10 py-5 sm:py-6 flex items-stretch justify-between gap-4 sm:gap-7">
                {MARKER_TOOLS.map((tool) => {
                  const isActiveTool =
                    markerEditor.mode !== null && markerEditor.tool === tool.id;
                  return (
                    <motion.button
                      key={tool.id}
                      type="button"
                      onClick={() => onSelectTool(tool.id)}
                      whileHover={{ y: -4 }}
                      whileTap={{ scale: 0.985 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                      title={tool.name}
                      aria-label={`Select ${tool.name}`}
                      aria-pressed={isActiveTool}
                      className="relative flex-1 bg-white overflow-hidden px-2 py-3 flex items-center justify-center shadow-[0_3px_12px_rgba(32,36,80,0.16)] cursor-pointer focus:outline-none group"
                    >
                      <MarkerToolIllustration
                        toolId={tool.id}
                        imageUrl={tool.imageUrl}
                      />

                      {/* Translucent periwinkle active overlay matching Marker_3, Marker_5, Marker_8 */}
                      {isActiveTool && (
                        <div
                          className="absolute inset-0 bg-[#7A89E6]/42 pointer-events-none"
                          aria-hidden="true"
                        />
                      )}

                      {/* Subtle tool name tooltip on hover */}
                      <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#1B1D2C]/78 text-white text-xs font-medium py-1.5 text-center opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                        {tool.name}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            ) : (
              /* Tool-Specific Font Picker Sub-Panel (Marker_4 & Marker_6) */
              <div className="w-full h-full flex flex-col overflow-hidden">
                <div className="px-4 pt-4 pb-1 flex items-center">
                  <button
                    type="button"
                    onClick={onBackToTools}
                    title="Back to writing tools"
                    aria-label="Back to writing tools"
                    className="p-1 rounded-lg hover:bg-black/10 active:scale-95 transition cursor-pointer"
                  >
                    <UTurnBackIcon size={28} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto px-8 sm:px-11 pb-8 pt-1 space-y-5">
                  {fontToolDef.fonts.map((font) => {
                    const isSelectedFont =
                      markerEditor.draftText?.fontFamily === font.fontFamily;
                    return (
                      <div key={font.id} className="w-full">
                        <div
                          className="text-[22px] sm:text-[26px] leading-tight text-[#141412] mb-1 truncate"
                          style={{
                            fontFamily: font.fontFamily,
                            fontWeight: font.fontWeight ?? 400,
                          }}
                        >
                          {font.label}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onSelectFont(fontToolDef.id, font.fontFamily)
                          }
                          aria-pressed={isSelectedFont}
                          className={`w-full min-h-[76px] sm:min-h-[88px] px-4 py-3 bg-[#D9D9D9] hover:bg-[#E4E4E4] text-left flex items-center transition cursor-pointer focus:outline-none ${
                            isSelectedFont
                              ? 'ring-3 ring-[#141412] shadow-md'
                              : 'shadow-[0_2px_6px_rgba(25,28,64,0.15)]'
                          }`}
                        >
                          <span
                            className="text-[24px] sm:text-[28px] leading-snug text-[#141412] break-words w-full"
                            style={{
                              fontFamily: font.fontFamily,
                              fontWeight: font.fontWeight ?? 400,
                            }}
                          >
                            {previewText}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
