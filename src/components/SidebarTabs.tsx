import React from 'react';
import { motion } from 'framer-motion';
import { SidebarTabId } from '../types/journal';

interface SidebarTabsProps {
  openTab: SidebarTabId | null;
  onSelectTab: (tab: SidebarTabId) => void;
}

export interface TabMeta {
  id: SidebarTabId;
  label: string;
  color: string;
  zIndex: number;
}

export const SIDEBAR_TABS: TabMeta[] = [
  { id: 'paper', label: 'Paper', color: '#FF6363', zIndex: 40 },
  { id: 'marker', label: 'Marker', color: '#7A89E6', zIndex: 30 },
  { id: 'tape', label: 'Tape', color: '#29CC7A', zIndex: 20 },
  { id: 'inventory', label: 'Inventory', color: '#D642D6', zIndex: 10 },
];

/**
 * 4 stacked trapezoid bookmark tabs flush against the left viewport edge,
 * matching Mockup 1 with angled bottom cuts and descending z-index notches.
 */
export const SidebarTabs: React.FC<SidebarTabsProps> = ({
  openTab,
  onSelectTab,
}) => {
  return (
    <nav
      aria-label="Journal tools"
      className="fixed left-0 top-0 bottom-0 z-30 flex flex-col pointer-events-none"
    >
      {SIDEBAR_TABS.map((tab, idx) => {
        const isActive = openTab === tab.id;
        return (
          <motion.button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            whileHover={{ x: 4 }}
            whileTap={{ x: 1 }}
            transition={{ type: 'spring', stiffness: 450, damping: 32 }}
            style={{
              zIndex: tab.zIndex,
              marginTop: idx === 0 ? 0 : '-18px',
            }}
            className="relative w-[58px] h-[23.5vh] min-h-[146px] max-h-[210px] pointer-events-auto cursor-pointer focus:outline-none group"
            aria-expanded={isActive}
            aria-label={`${tab.label} drawer`}
          >
            {/* Trapezoid bookmark shape: flat top, angled bottom-right to bottom-left */}
            <svg
              viewBox="0 0 60 185"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full drop-shadow-[1px_2px_2px_rgba(60,45,30,0.12)]"
              aria-hidden="true"
            >
              <polygon
                points="0,0 60,0 60,144 0,185"
                fill={tab.color}
              />
            </svg>
            {/* Vertical rotated label reading top-to-bottom (90deg clockwise) */}
            <span
              className="relative z-10 flex items-center justify-center w-full h-[80%] text-[#151513] font-medium tracking-[0.02em] text-[20px] sm:text-[22px]"
              style={{
                writingMode: 'vertical-rl',
                textOrientation: 'mixed',
              }}
            >
              {tab.label}
            </span>
          </motion.button>
        );
      })}
    </nav>
  );
};
