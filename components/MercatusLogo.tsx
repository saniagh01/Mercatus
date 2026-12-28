import type { CSSProperties } from "react";

export interface MercatusLogoProps {
  /**
   * Optional custom full logo image path (e.g. "/mercatus-logo.svg").
   * When omitted, renders the Mercatus brand icon badge and wordmark.
   */
  src?: string;
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

const DEFAULT_ICON_SRC = "/mercatus-logo-icon.png";

export function MercatusLogo({
  src,
  alt = "Mercatus",
  className = "",
  style,
}: MercatusLogoProps) {
  if (src) {
    return (
      <div className={`flex items-center gap-gutter-sm relative z-10 ${className}`.trim()} style={style}>
        <img src={src} alt={alt} className="h-8 w-auto object-contain" />
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-gutter-sm relative z-10 ${className}`.trim()} style={style}>
      <span className="w-8 h-8 rounded-full bg-white p-[5px] flex items-center justify-center shrink-0 shadow-[0_2px_10px_rgba(17,25,54,0.3)] ring-1 ring-white/25">
        <img
          src={DEFAULT_ICON_SRC}
          alt=""
          aria-hidden="true"
          width={22}
          height={22}
          className="w-full h-full object-contain select-none"
          draggable={false}
        />
      </span>
      <span className="font-display text-title-lg text-light-on-primary">
        Mercatus<span className="text-cta-coral">.</span>
      </span>
    </div>
  );
}
