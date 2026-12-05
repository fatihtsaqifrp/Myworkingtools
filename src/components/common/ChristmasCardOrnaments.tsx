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

export const OfficeBookWatermarkSVG = () => (
  <svg width="76" height="76" viewBox="0 0 76 76" fill="none" className="pointer-events-none">
    <path d="M14 20C24 17 31 19 38 24V61C31 56 23 55 14 58V20Z" stroke="#8B1E24" strokeOpacity=".17" strokeWidth="2" strokeLinejoin="round" />
    <path d="M62 20C52 17 45 19 38 24V61C45 56 53 55 62 58V20Z" stroke="#8B1E24" strokeOpacity=".17" strokeWidth="2" strokeLinejoin="round" />
    <path d="M22 29C27 28 30 29 33 31M22 36C27 35 30 36 33 38M54 29C49 28 46 29 43 31M54 36C49 35 46 36 43 38" stroke="#C59B27" strokeOpacity=".32" strokeWidth="2" strokeLinecap="round" />
    <path d="M49 19V39L45 36L41 39V21" stroke="#8B1E24" strokeOpacity=".22" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

export const FilmWatermarkSVG = () => (
  <svg width="76" height="76" viewBox="0 0 76 76" fill="none" className="pointer-events-none">
    <rect x="15" y="19" width="46" height="38" rx="5" stroke="#8B1E24" strokeOpacity=".17" strokeWidth="2" />
    <path d="M25 20V56M51 20V56" stroke="#C59B27" strokeOpacity=".3" strokeWidth="2" />
    <path d="M17 28H24M17 38H24M17 48H24M52 28H59M52 38H59M52 48H59" stroke="#8B1E24" strokeOpacity=".2" strokeWidth="2" strokeLinecap="round" />
    <path d="m34 31 13 7-13 7V31Z" fill="#8B1E24" fillOpacity=".13" stroke="#8B1E24" strokeOpacity=".2" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

export const SnowflakeWatermarkSVG = () => (
  <svg width="76" height="76" viewBox="0 0 76 76" fill="none" className="pointer-events-none">
    <path d="M38 14V62M17 26L59 50M17 50L59 26" stroke="#8B1E24" strokeOpacity=".16" strokeWidth="2.5" strokeLinecap="round" />
    <path d="m38 14-5 6m5-6 5 6M38 62l-5-6m5 6 5-6M17 26l8 1m-8-1 2 8m40 16-8-1m8 1-2-8M17 50l2-8m-2 8 8-1m34-23-2 8m2-8-8 1" stroke="#C59B27" strokeOpacity=".3" strokeWidth="2" strokeLinecap="round" />
    <circle cx="38" cy="38" r="4" fill="#C59B27" fillOpacity=".35" />
  </svg>
);

export const GearWatermarkSVG = () => (
  <svg width="76" height="76" viewBox="0 0 76 76" fill="none" className="pointer-events-none">
    <path d="M38 14V21M38 55V62M14 38H21M55 38H62M21 21L26 26M50 50L55 55M55 21L50 26M26 50L21 55" stroke="#C59B27" strokeOpacity=".3" strokeWidth="4" strokeLinecap="round" />
    <circle cx="38" cy="38" r="19" stroke="#8B1E24" strokeOpacity=".17" strokeWidth="7" />
    <circle cx="38" cy="38" r="7" fill="#8B1E24" fillOpacity=".13" stroke="#C59B27" strokeOpacity=".3" strokeWidth="2" />
  </svg>
);

export const HealthWatermarkSVG = () => (
  <svg width="76" height="76" viewBox="0 0 76 76" fill="none" className="pointer-events-none">
    <path d="M38 13 58 21V37C58 49 50 58 38 64C26 58 18 49 18 37V21L38 13Z" stroke="#8B1E24" strokeOpacity=".17" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M38 25V48M26.5 36.5h23" stroke="#C59B27" strokeOpacity=".35" strokeWidth="5" strokeLinecap="round" />
    <path d="M38 25V48M26.5 36.5h23" stroke="#8B1E24" strokeOpacity=".18" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const CoinsWatermarkSVG = () => (
  <svg width="76" height="76" viewBox="0 0 76 76" fill="none" className="pointer-events-none">
    <ellipse cx="38" cy="24" rx="20" ry="8" stroke="#8B1E24" strokeOpacity=".18" strokeWidth="2" />
    <path d="M18 24V34C18 38.4 27 42 38 42S58 38.4 58 34V24M18 34V45C18 49.4 27 53 38 53S58 49.4 58 45V34M18 45V54C18 58.4 27 62 38 62S58 58.4 58 54V45" stroke="#8B1E24" strokeOpacity=".16" strokeWidth="2" />
    <path d="M18 34C18 38.4 27 42 38 42S58 38.4 58 34M18 45C18 49.4 27 53 38 53S58 49.4 58 45" stroke="#C59B27" strokeOpacity=".32" strokeWidth="2" />
    <path d="M38 27V37M34 30H40C42 30 42 34 40 34H36C34 34 34 38 36 38H42" stroke="#8B1E24" strokeOpacity=".22" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

export const ChristmasCardAccentSVG = ({ category }: { category: string }) => {
  if (category === 'Gambar') return <MiniHollyAccentSVG />;

  return (
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none" className="pointer-events-none">
      {category === 'PDF' && <>
        <path d="M19 5V9" stroke="#C59B27" strokeWidth="1.7" />
        <circle cx="19" cy="19" r="9" fill="#8B1E24" fillOpacity=".12" stroke="#8B1E24" strokeOpacity=".7" strokeWidth="1.5" />
        <path d="m19 13 1.5 4 4 .2-3.2 2.5 1.1 4-3.4-2.2-3.4 2.2 1.1-4-3.2-2.5 4-.2L19 13Z" fill="#C59B27" />
      </>}
      {category === 'Dokumen' && <>
        <path d="M10 15h17v15H10zM8 11h21v5H8z" stroke="#8B1E24" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M18.5 11v19M18.5 11c-4-6-9-4-8-1 1 2 5 1 8 1Zm0 0c4-6 9-4 8-1-1 2-5 1-8 1Z" stroke="#C59B27" strokeWidth="1.5" strokeLinejoin="round" />
      </>}
      {category === 'Office Suite' && <>
        <path d="M5 10c5-1 9 0 13 3v16c-4-3-8-4-13-3V10ZM31 10c-5-1-9 0-13 3v16c4-3 8-4 13-3V10Z" stroke="#8B1E24" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M9 16h5m-5 4h5m8-4h5m-5 4h5" stroke="#C59B27" strokeWidth="1.5" strokeLinecap="round" />
      </>}
      {category === 'Media' && <>
        <rect x="6" y="10" width="24" height="17" rx="2.5" stroke="#8B1E24" strokeWidth="1.5" />
        <path d="M11 11v15m14-15v15M7 15h3m-3 7h3m16-7h3m-3 7h3m-10-8 6 4-6 4v-8Z" stroke="#C59B27" strokeWidth="1.5" strokeLinejoin="round" />
      </>}
      {category === 'Lainnya' && <>
        <path d="M18 5v26M7 11l22 14M7 25l22-14" stroke="#8B1E24" strokeWidth="1.5" strokeLinecap="round" />
        <path d="m18 5-2.5 3M18 5l2.5 3m-2.5 23-2.5-3m2.5 3 2.5-3M7 11l4 .5m-4-.5 1 4m21 10-4-.5m4 .5-1-4M7 25l1-4m-1 4 4-.5m18-13-1 4m1-4-4 .5" stroke="#C59B27" strokeWidth="1.4" strokeLinecap="round" />
      </>}
      {category === 'Engineering' && <>
        <circle cx="18" cy="18" r="8" stroke="#8B1E24" strokeWidth="3" />
        <circle cx="18" cy="18" r="2.5" stroke="#C59B27" strokeWidth="1.5" />
        <path d="M18 5v5m0 16v5M5 18h5m16 0h5M9 9l3.5 3.5m11 11L27 27m0-18-3.5 3.5m-11 11L9 27" stroke="#C59B27" strokeWidth="2" strokeLinecap="round" />
      </>}
      {category === 'Kesehatan' && <>
        <path d="M18 5 29 9v9c0 7-4.5 11-11 14-6.5-3-11-7-11-14V9l11-4Z" stroke="#8B1E24" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M18 11v14m-7-7h14" stroke="#C59B27" strokeWidth="2.5" strokeLinecap="round" />
      </>}
      {category === 'Keuangan' && <>
        <ellipse cx="18" cy="11" rx="11" ry="4" stroke="#8B1E24" strokeWidth="1.5" />
        <path d="M7 11v7c0 2 5 4 11 4s11-2 11-4v-7M7 18v7c0 2 5 4 11 4s11-2 11-4v-7" stroke="#8B1E24" strokeWidth="1.5" />
        <path d="M18 12v9m-3-7h4c2 0 2 3 0 3h-3c-2 0-2 3 0 3h5" stroke="#C59B27" strokeWidth="1.3" strokeLinecap="round" />
      </>}
      {!['PDF', 'Dokumen', 'Office Suite', 'Media', 'Lainnya', 'Engineering', 'Kesehatan', 'Keuangan'].includes(category) && <>
        <circle cx="18" cy="19" r="10" stroke="#8B1E24" strokeWidth="1.5" />
        <path d="M18 6v3m0 20v2m-10-12H5m26 0h-3M18 13v12M10 15c4 3 12 3 16 0m-15 8c4 3 10 3 14 0" stroke="#C59B27" strokeWidth="1.5" strokeLinecap="round" />
      </>}
    </svg>
  );
};
