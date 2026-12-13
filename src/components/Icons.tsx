import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

/** Bold black rounded U-turn arrow matching top-left of Mockups 3-10 */
export const UTurnBackIcon: React.FC<IconProps> = ({ className, size = 44 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M16 14H33C36.866 14 40 17.134 40 21V28C40 31.866 36.866 35 33 35H10"
      stroke="#141412"
      strokeWidth="6.2"
      strokeLinecap="butt"
      strokeLinejoin="round"
    />
    <polygon points="5,14 18,5.5 18,22.5" fill="#141412" />
  </svg>
);

/** Outlined glue bottle matching bottom-right tool dock & Mockup 7 cursor */
export const GlueBottleIcon: React.FC<IconProps> = ({ className, size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 44"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    {/* Pointed nozzle */}
    <path
      d="M20 4L14.5 16H25.5L20 4Z"
      stroke="#1A1A18"
      strokeWidth="3.2"
      strokeLinejoin="round"
      fill="none"
    />
    {/* Bottle body */}
    <rect
      x="11"
      y="16"
      width="18"
      height="22"
      rx="4.5"
      stroke="#1A1A18"
      strokeWidth="3.2"
      fill="none"
    />
    {/* Horizontal label mark inside bottle */}
    <line
      x1="15.5"
      y1="27"
      x2="24.5"
      y2="27"
      stroke="#1A1A18"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </svg>
);

/** Classic open scissors icon matching bottom-right dock */
export const ScissorsIcon: React.FC<IconProps> = ({ className, size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    {/* Finger loops */}
    <circle cx="9.5" cy="10.5" r="4.5" stroke="#1A1A18" strokeWidth="2.8" />
    <circle cx="9.5" cy="25.5" r="4.5" stroke="#1A1A18" strokeWidth="2.8" />
    {/* Blades */}
    <path
      d="M13.2 13L30 27.5"
      stroke="#1A1A18"
      strokeWidth="2.9"
      strokeLinecap="round"
    />
    <path
      d="M13.2 23L30 8.5"
      stroke="#1A1A18"
      strokeWidth="2.9"
      strokeLinecap="round"
    />
    {/* Pivot dot */}
    <circle cx="19.5" cy="18" r="1.4" fill="#1A1A18" />
  </svg>
);

/** Dashed rounded rectangle crop icon matching bottom-right dock */
export const CropDashedBoxIcon: React.FC<IconProps> = ({ className, size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 42 34"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <rect
      x="3"
      y="4"
      width="36"
      height="26"
      rx="5"
      stroke="#1A1A18"
      strokeWidth="3"
      strokeDasharray="6.5 4.2"
      strokeLinecap="round"
    />
  </svg>
);

/** Bold outlined trash bin icon matching Mockup 10 bottom-left corner */
export const TrashBinIcon: React.FC<IconProps> = ({ className, size = 46 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 52"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    {/* Lid handle */}
    <path
      d="M18 11V7.5C18 5.8 19.3 4.5 21 4.5H27C28.7 4.5 30 5.8 30 7.5V11"
      stroke="#141412"
      strokeWidth="3.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Lid bar */}
    <line
      x1="8"
      y1="12"
      x2="40"
      y2="12"
      stroke="#141412"
      strokeWidth="4"
      strokeLinecap="round"
    />
    {/* Bin body */}
    <path
      d="M12.5 12L15 43.5C15.2 45.5 16.8 47 18.8 47H29.2C31.2 47 32.8 45.5 33 43.5L35.5 12"
      stroke="#141412"
      strokeWidth="3.8"
      strokeLinejoin="round"
    />
    {/* Two vertical slots */}
    <line
      x1="20.5"
      y1="21"
      x2="21.2"
      y2="38"
      stroke="#141412"
      strokeWidth="3.6"
      strokeLinecap="round"
    />
    <line
      x1="27.5"
      y1="21"
      x2="26.8"
      y2="38"
      stroke="#141412"
      strokeWidth="3.6"
      strokeLinecap="round"
    />
  </svg>
);

export const SoundOnIcon: React.FC<IconProps> = ({ className, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M11 5L6 9H2V15H6L11 19V5Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M15.54 8.46C16.4774 9.39764 17.004 10.6692 17.004 11.995C17.004 13.3208 16.4774 14.5924 15.54 15.53"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M19.07 4.93C20.9447 6.80528 21.9979 9.34836 21.9979 12C21.9979 14.6516 20.9447 17.1947 19.07 19.07"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

export const SoundOffIcon: React.FC<IconProps> = ({ className, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M11 5L6 9H2V15H6L11 19V5Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <line x1="22" y1="9" x2="16" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <line x1="16" y1="9" x2="22" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const ChevronLeftIcon: React.FC<IconProps> = ({ className, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M15 6L9 12L15 18"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const ChevronRightIcon: React.FC<IconProps> = ({ className, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M9 6L15 12L9 18"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const UndoSmallIcon: React.FC<IconProps> = ({ className, size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M9 7L4 12L9 17"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4 12H15C18.3137 12 21 14.6863 21 18V19"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

export const RedoSmallIcon: React.FC<IconProps> = ({ className, size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M15 7L20 12L15 17"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M20 12H9C5.68629 12 3 14.6863 3 18V19"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

export const RotateHandleIcon: React.FC<IconProps> = ({ className, size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M20 11A8 8 0 1 0 17.6 16.8"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <path
      d="M20 5V11H14"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Straight cut tape ends icon (=) matching Tape_2 bottom-right dock */
export const TapeStraightIcon: React.FC<IconProps> = ({ className, size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 36"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <line
      x1="7"
      y1="13"
      x2="33"
      y2="13"
      stroke="#1A1A18"
      strokeWidth="4.6"
      strokeLinecap="round"
    />
    <line
      x1="7"
      y1="23"
      x2="33"
      y2="23"
      stroke="#1A1A18"
      strokeWidth="4.6"
      strokeLinecap="round"
    />
  </svg>
);

/** Zigzag / dispenser-torn tape ends icon (^^) matching Tape_3 bottom-right dock */
export const TapeZigzagIcon: React.FC<IconProps> = ({ className, size = 36 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 44 36"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M5 15.5L13.5 7.5L22 15.5L30.5 7.5L39 15.5"
      stroke="#1A1A18"
      strokeWidth="4.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M5 27.5L13.5 19.5L22 27.5L30.5 19.5L39 27.5"
      stroke="#1A1A18"
      strokeWidth="4.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Marker Text Mode icon (overlapping rounded squares with serif T) matching Marker_1..10 */
export const MarkerTextModeIcon: React.FC<IconProps> = ({ className, size = 38 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 44 44"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    {/* Back offset rounded square */}
    <rect
      x="15"
      y="6"
      width="23"
      height="23"
      rx="5.5"
      fill="#ABA396"
      fillOpacity="0.6"
      stroke="#1A1A18"
      strokeWidth="1.6"
    />
    {/* Front rounded square */}
    <rect
      x="6"
      y="15"
      width="23"
      height="23"
      rx="5.5"
      fill="#EAE0C8"
      fillOpacity="0.65"
      stroke="#1A1A18"
      strokeWidth="1.7"
    />
    {/* Crisp serif T */}
    <path
      d="M12.5 21.5H22.5M17.5 21.5V32.5M15.2 32.5H19.8M12.5 21.5V23.2M22.5 21.5V23.2"
      stroke="#1A1A18"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Marker Freehand Draw Mode icon (solid black circle with white pen-nib cutout) matching Marker_1..10 */
export const MarkerDrawModeIcon: React.FC<IconProps> = ({ className, size = 38 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 44 44"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <circle cx="22" cy="22" r="18.5" fill="#0E0E0D" />
    {/* White pointed pen-nib silhouette rising from bottom */}
    <path
      d="M22 10L12.5 28.5V38.8C15.3 40 18.6 40.6 22 40.6C25.4 40.6 28.7 40 31.5 38.8V28.5L22 10Z"
      fill="#FDF8E7"
    />
    {/* Dark nib slit & breather hole */}
    <line
      x1="22"
      y1="10"
      x2="22"
      y2="21.5"
      stroke="#0E0E0D"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <circle cx="22" cy="22.5" r="2.1" fill="#0E0E0D" />
  </svg>
);
