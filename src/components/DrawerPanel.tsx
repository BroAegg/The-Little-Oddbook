import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PAPER_REGISTRY } from '../data/paperRegistry';
import { SidebarTabId } from '../types/journal';
import { getPatternFillUrl, PaperPatternsDefs } from './PaperPatternsDefs';
import { SIDEBAR_TABS } from './SidebarTabs';

interface DrawerPanelProps {
  openTab: SidebarTabId | null;
  onClose: () => void;
  onSelectPaper: (patternId: string) => void;
}

const COMING_SOON_COPY: Record<
  Exclude<SidebarTabId, 'paper'>,
  { title: string; subtitle: string; badge: string }
> = {
  marker: {
    title: 'Markers & Pens',
    subtitle:
      'Cozy brush pens, fine liners, and pastel highlighters for doodles and notes are drying on the studio shelf.',
    badge: 'Coming Soon',
  },
  tape: {
    title: 'Washi Tape',
    subtitle:
      'Translucent patterned masking tapes with torn edges to layer over your oddbook spreads.',
    badge: 'Coming Soon',
  },
  inventory: {
    title: 'Oddities & Keepsakes',
    subtitle:
      'Pressed flowers, vintage stamps, ticket stubs, and stickers collected on your adventures.',
    badge: 'Coming Soon',
  },
};

export const DrawerPanel: React.FC<DrawerPanelProps> = ({
  openTab,
  onClose,
  onSelectPaper,
}) => {
  const activeTabMeta = SIDEBAR_TABS.find((t) => t.id === openTab);

  return (
    <AnimatePresence>
      {openTab && activeTabMeta && (
        <>
          {/* Click-outside backdrop over the right desk area */}
          <motion.div
            key="drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/[0.03]"
            aria-hidden="true"
          />

          {/* Slide-out colored drawer panel with attached right-edge bookmark tab */}
          <motion.aside
            key={`drawer-${openTab}`}
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="fixed left-0 top-0 bottom-0 z-50 w-[min(60vw,640px)] min-w-[300px] flex"
            style={{ backgroundColor: activeTabMeta.color }}
            aria-label={`${activeTabMeta.label} drawer`}
          >
            {/* Attached Bookmark Tab sticking out from top-right of drawer (Mockup 2) */}
            <button
              type="button"
              onClick={onClose}
              title={`Close ${activeTabMeta.label} drawer`}
              className="absolute top-0 -right-[56px] w-[57px] h-[23.5vh] min-h-[146px] max-h-[210px] cursor-pointer focus:outline-none"
            >
              <svg
                viewBox="0 0 60 185"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full drop-shadow-[2px_3px_3px_rgba(60,45,30,0.14)]"
                aria-hidden="true"
              >
                <polygon
                  points="0,0 60,0 60,144 0,185"
                  fill={activeTabMeta.color}
                />
              </svg>
              <span
                className="relative z-10 flex items-center justify-center w-full h-[80%] text-[#151513] font-medium tracking-[0.02em] text-[20px] sm:text-[22px]"
                style={{
                  writingMode: 'vertical-rl',
                  textOrientation: 'mixed',
                }}
              >
                {activeTabMeta.label}
              </span>
            </button>

            {/* Drawer interior */}
            {openTab === 'paper' ? (
              <div className="w-full h-full overflow-y-auto px-7 sm:px-9 py-9 sm:py-11">
                {/* Hidden SVG pattern defs scoped to swatch grid */}
                <svg width="0" height="0" className="absolute" aria-hidden="true">
                  <PaperPatternsDefs prefix="swatch" />
                </svg>

                <div className="grid grid-cols-3 gap-5 sm:gap-7">
                  {PAPER_REGISTRY.map((pattern) => (
                    <motion.button
                      key={pattern.id}
                      type="button"
                      onClick={() => onSelectPaper(pattern.id)}
                      whileHover={{ scale: 1.04, y: -3 }}
                      whileTap={{ scale: 0.97 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                      title={pattern.name}
                      aria-label={`Choose ${pattern.name} paper`}
                      className="group relative aspect-square w-full overflow-hidden bg-[#FDF8E7] shadow-[0_3px_10px_rgba(65,18,18,0.18)] hover:shadow-[0_8px_18px_rgba(65,18,18,0.28)] cursor-pointer focus:outline-none focus:ring-3 focus:ring-[#FDF8E7]"
                    >
                      <svg
                        viewBox="0 0 180 180"
                        className="w-full h-full block"
                        aria-hidden="true"
                      >
                        <rect
                          x="0"
                          y="0"
                          width="180"
                          height="180"
                          fill={getPatternFillUrl(pattern.id, 'swatch')}
                        />
                      </svg>
                      {/* Subtle hover paper name ribbon */}
                      <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#1F1D1A]/75 text-[#FDF8E7] text-xs font-medium py-1.5 px-2 text-center opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                        {pattern.name}
                      </span>
                    </motion.button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center">
                <div className="max-w-xs bg-[#FDF8E7]/92 text-[#2A2825] rounded-2xl px-7 py-8 shadow-[0_10px_28px_rgba(40,30,20,0.16)] border-2 border-[#333330]/15">
                  <span
                    className="inline-block px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider text-[#1C1B19] mb-4"
                    style={{ backgroundColor: `${activeTabMeta.color}55` }}
                  >
                    {COMING_SOON_COPY[openTab].badge}
                  </span>
                  <h2 className="font-hand text-3xl mb-2.5 text-[#22201D]">
                    {COMING_SOON_COPY[openTab].title}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#57524A]">
                    {COMING_SOON_COPY[openTab].subtitle}
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 px-5 py-2 rounded-lg bg-[#333330] text-[#FDF8E7] text-sm font-medium cursor-pointer hover:bg-[#464642] transition-colors"
                  >
                    Back to Desk
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
