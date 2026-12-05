export const SoftFrostSnowCapSVG = ({ flip = false }: { flip?: boolean }) => (
  <svg
    viewBox="0 0 360 26"
    fill="none"
    preserveAspectRatio="none"
    className={`h-6.5 w-full pointer-events-none drop-shadow-[0_2px_4px_rgba(148,163,184,0.18)] ${
      flip ? 'scale-x-[-1]' : ''
    }`}
  >
    <path
      d="M2 11C18 1 48 0 78 5C110 10 138 1 174 4C210 7 242 0 278 4C310 7 340 1 358 11C360 13 359 17 354 17C347 17 344 12 332 13C316 14 300 20 278 18C254 16 236 11 208 13C180 15 160 21 132 18C104 15 86 10 60 13C36 16 20 21 8 17C2 15 0 13 2 11Z"
      fill="#FFFFFF"
      stroke="#DCE6F1"
      strokeWidth="0.8"
    />
    <path d="M16 15C16 15 14.5 21 16.5 22C18.5 23 18.5 16 18.5 16" fill="#FFFFFF" />
    <path d="M340 14C340 14 339 19.5 341 20.5C343 21.5 342.5 14 342.5 14" fill="#FFFFFF" />
  </svg>
);

export const MiniHollyAccentSVG = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" className="pointer-events-none">
    <path d="M22 8C25 5 30 6 31 9C29 11 28 13 30 15C27 16 23 14 22 12C20 10 20 9 22 8Z" fill="#2D6A4F" />
    <path d="M20 11C17 9 13 12 12 15C15 16 16 18 15 21C18 21 21 18 22 15C22 13 21 12 20 11Z" fill="#40916C" />
    <circle cx="21" cy="11.5" r="2.3" fill="#8B1E24" />
    <circle cx="24.5" cy="14" r="2" fill="#A4242B" />
    <circle cx="20.5" cy="15" r="1.8" fill="#C59B27" />
  </svg>
);

export const ChristmasFrameWatermarkSVG = () => (
  <svg width="76" height="76" viewBox="0 0 76 76" fill="none" className="pointer-events-none">
    <rect x="14" y="18" width="48" height="42" rx="6" stroke="#8B1E24" strokeOpacity="0.16" strokeWidth="2" />
    <circle cx="28" cy="32" r="4" stroke="#C59B27" strokeOpacity="0.25" strokeWidth="2" />
    <path d="M18 52L32 39L43 49L51 42L60 52" stroke="#8B1E24" strokeOpacity="0.16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M46 14C50 10 56 11 58 15C55 17 54 20 56 23C52 24 48 22 46 19Z" fill="#2D6A4F" fillOpacity="0.18" />
    <circle cx="47" cy="18" r="2.5" fill="#8B1E24" fillOpacity="0.25" />
  </svg>
);

export const WaxSealDocWatermarkSVG = () => (
  <svg width="76" height="76" viewBox="0 0 76 76" fill="none" className="pointer-events-none">
    <path d="M22 14H46L56 24V60C56 62.2 54.2 64 52 64H22C19.8 64 18 62.2 18 60V18C18 15.8 19.8 14 22 14Z" stroke="#8B1E24" strokeOpacity="0.16" strokeWidth="2" />
    <path d="M46 14V24H56" stroke="#8B1E24" strokeOpacity="0.16" strokeWidth="2" />
    <circle cx="44" cy="48" r="8" fill="#8B1E24" fillOpacity="0.14" stroke="#C59B27" strokeOpacity="0.3" strokeWidth="1.5" />
    <path d="M41 55L39 63L44 60L49 63L47 55" stroke="#8B1E24" strokeOpacity="0.2" strokeWidth="1.5" />
  </svg>
);

export const GiftBoxWatermarkSVG = () => (
  <svg width="76" height="76" viewBox="0 0 76 76" fill="none" className="pointer-events-none">
    <rect x="18" y="30" width="40" height="32" rx="4" stroke="#8B1E24" strokeOpacity="0.16" strokeWidth="2" />
    <rect x="15" y="23" width="46" height="7" rx="2" stroke="#8B1E24" strokeOpacity="0.18" strokeWidth="2" />
    <path d="M38 23V62" stroke="#C59B27" strokeOpacity="0.28" strokeWidth="2.5" />
    <path d="M38 23C33 17 26 18 26 21C26 23 33 23 38 23Z" stroke="#8B1E24" strokeOpacity="0.22" strokeWidth="1.8" />
    <path d="M38 23C43 17 50 18 50 21C50 23 43 23 38 23Z" stroke="#8B1E24" strokeOpacity="0.22" strokeWidth="1.8" />
  </svg>
);

export const BaubleWatermarkSVG = () => (
  <svg width="76" height="76" viewBox="0 0 76 76" fill="none" className="pointer-events-none">
    <path d="M38 10V18" stroke="#C59B27" strokeOpacity="0.3" strokeWidth="2" />
    <rect x="34" y="18" width="8" height="4" rx="1" stroke="#C59B27" strokeOpacity="0.3" strokeWidth="1.5" />
    <circle cx="38" cy="42" r="20" stroke="#8B1E24" strokeOpacity="0.16" strokeWidth="2" />
    <path d="M20 38C26 42 50 42 56 38" stroke="#C59B27" strokeOpacity="0.25" strokeWidth="1.8" />
    <path d="M21 47C28 51 48 51 55 47" stroke="#8B1E24" strokeOpacity="0.15" strokeWidth="1.8" />
  </svg>
);
