import { useId } from "react";
import { motion } from "framer-motion";

interface MogMarkProps {
  size?: number;
  className?: string;
  /** Rounded-square tile behind the cube. Turn off for bare marks. */
  tile?: boolean;
}

/**
 * The MogCraft mark: an isometric ore block with a molten top and two
 * emerald inclusions. Drawn in code (no bitmap assets) so it stays razor
 * sharp at 16px in the title bar and 1024px in the installer icon.
 */
export function MogMark({ size = 28, className = "", tile = true }: MogMarkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const top = `mog-top-${uid}`;
  const left = `mog-left-${uid}`;
  const right = `mog-right-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={top} x1="14" y1="8" x2="52" y2="31" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffc36b" />
          <stop offset="0.55" stopColor="#ff8a1f" />
          <stop offset="1" stopColor="#f06a0c" />
        </linearGradient>
        <linearGradient id={left} x1="8" y1="22" x2="34" y2="54" gradientUnits="userSpaceOnUse">
          <stop stopColor="#d05f0c" />
          <stop offset="1" stopColor="#8f3906" />
        </linearGradient>
        <linearGradient id={right} x1="34" y1="27" x2="58" y2="52" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5a2a0b" />
          <stop offset="1" stopColor="#2b1407" />
        </linearGradient>
      </defs>

      {tile && (
        <>
          <rect x="1" y="1" width="62" height="62" rx="15" fill="#0d1015" />
          <rect
            x="1"
            y="1"
            width="62"
            height="62"
            rx="15"
            stroke="url(#top)"
            strokeOpacity="0.32"
            strokeWidth="1.5"
          />
        </>
      )}

      {/* Isometric ore block */}
      <polygon points="32,9 54,19 32,30 10,19" fill={`url(#${top})`} />
      <polygon points="10,19 32,30 32,53 10,42" fill={`url(#${left})`} />
      <polygon points="54,19 32,30 32,53 54,42" fill={`url(#${right})`} />

      {/* Molten seam across the top face */}
      <path d="M21 18.5 L27 21.5 L31 18 L37 22.5 L43 20" stroke="#fff0d2" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />

      {/* Emerald inclusions in the right face */}
      <rect x="37" y="33" width="5" height="5" rx="0.8" fill="#4ade80" />
      <rect x="44" y="36" width="4" height="4" rx="0.8" fill="#22c55e" />
      <rect x="38" y="41" width="3" height="3" rx="0.6" fill="#86efac" fillOpacity="0.85" />
      <rect x="45" y="43" width="3" height="3" rx="0.6" fill="#16a34a" />

      {/* Chiselled highlight on the left face */}
      <path d="M14.5 24.5 L24 29.2" stroke="#ffe3b8" strokeOpacity="0.38" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M14.5 30 L19 32.2" stroke="#ffe3b8" strokeOpacity="0.22" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

interface MogLogoProps {
  size?: number;
}

/** Animated hero logo used on first-run / legal / marketing moments. */
export default function MogLogo({ size = 160 }: MogLogoProps) {
  return (
    <motion.div
      className="relative mx-auto flex shrink-0 items-center justify-center"
      style={{ height: size, width: size }}
      animate={{ y: [0, -7, 0] }}
      transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
    >
      <div
        aria-hidden
        className="absolute inset-2 rounded-[28%] bg-accent/25 blur-2xl"
      />
      <div
        aria-hidden
        className="absolute inset-0 rounded-full border border-dashed border-accent/25"
        style={{ transform: "scale(1.08)" }}
      />
      <MogMark size={size} tile={false} className="relative drop-shadow-[0_12px_28px_rgba(255,138,31,0.35)]" />
      <motion.span
        aria-hidden
        className="absolute right-[12%] top-[10%] h-2.5 w-2.5 rotate-45 bg-verdant shadow-[0_0_14px_#4ade80]"
        animate={{ opacity: [0.4, 1, 0.4], scale: [0.85, 1.15, 0.85] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      />
    </motion.div>
  );
}
