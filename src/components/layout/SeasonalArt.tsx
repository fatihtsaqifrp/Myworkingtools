import type { SeasonalTheme } from './SeasonalEffects';
import { MiniHollyAccentSVG, SoftFrostSnowCapSVG } from '../common/ChristmasCardOrnaments';

type Occasion = Exclude<SeasonalTheme, 'default'>;

function Star() {
  return <path fill="#ffdc62" d="M24 4l5 13 14 1-11 9 4 14-12-8-12 8 4-14L5 18l14-1Z" />;
}

function Blossom() {
  return <>
    {[0,72,144,216,288].map(angle => <path key={angle} transform={`rotate(${angle} 24 24)`} fill="#ffb9c9" d="M24 24C-1 5 29-2 24 8C31-2 44 13 24 24Z" />)}
    <circle cx="24" cy="24" r="6" fill="#ffce50"/>
  </>;
}

function Emblem({ theme }: { theme: Occasion }) {
  switch (theme) {
    case 'christmas': return <><path fill="#278961" d="M24 3 10 19h6L6 30h8L4 41h40L34 30h8L32 19h6Z"/><path d="m13 31 22 6M18 20l13 5" stroke="#fff6cc" strokeWidth="4"/></>;
    case 'newyear': return <>
      <path d="M5 43 15 14l19 19Z" fill="#ffca45" />
      <path d="m11 26 10 10m-13-2 5 5" stroke="#ef698d" strokeWidth="4"/>
      <path d="M22 13Q31 11 26 4m4 17 9-11m-4 17q10-8 9 0" stroke="#5575d9" strokeWidth="3"/>
      <circle cx="38" cy="5" r="3" fill="#fd8260"/><circle cx="42" cy="37" r="3" fill="#58ddcd"/>
    </>;
    case 'islamic': return <>
      <path fill="#ffcf48" d="M28 4A20 20 0 1 0 44 31 17 17 0 0 1 28 4Z"/>
      <g transform="translate(22 4) scale(.5)"><Star/></g>
    </>;
    case 'ramadan': return <>
      <path d="M24 1v6m0 34v5" strokeWidth="3"/>
      <path fill="#119c80" d="M8 17Q12 9 24 6q12 3 16 11H36v19l4 4H8l4-4V17Z"/>
      <path fill="#ffda67" d="M16 17h16v19H16Z"/><path d="M24 21v10" stroke="white" strokeWidth="4"/>
    </>;
    case 'imlek': return <>
      <path d="M24 1v6m0 28v10" stroke="#ee9e25" strokeWidth="5"/>
      <rect x="14" y="5" width="20" height="33" rx="3" fill="#ffcb44"/>
      <rect x="3" y="9" width="42" height="25" rx="12" fill="#e43839"/>
      <ellipse cx="24" cy="21.5" rx="10" ry="12" stroke="#ffcc64"/>
      <path d="M24 10v23" stroke="#ffcc64"/>
    </>;
    case 'nyepi': return <>
      <circle cx="30" cy="19" r="16" fill="#ffdc8a" stroke="none"/>
      <path fill="#435478" d="M23 4Q17 16 10 16h8l-2 5-10 5h11L3 36h40L29 26h11l-10-5-2-5h8Q28 16 23 4Z"/>
      <path stroke="#5599b3" d="M7 41h32m-25 4h17"/>
    </>;
    case 'eid': return <>
      <path d="m17 30-4 14 7-3 2-10m6 1 2 11 6 2-4-14" fill="#40885d"/>
      <g transform="rotate(45 24 21)"><rect x="11" y="8" width="26" height="26" rx="2" fill="#bce873"/>
        <path d="M11 8h9v9h-9zm17 0h9v9h-9zm-8 9h8v8h-8zm-9 8h9v9h-9zm17 0h9v9h-9z" fill="#338e60" stroke="none"/>
      </g>
    </>;
    case 'christian': return <>
      <path d="M5 37Q22 25 13 7q13 0 17 14Q35 13 41 22l5 2-6 3Q31 42 5 37Z" fill="#fff"/>
      <path d="M28 27Q25 15 4 16q3 17 21 17" fill="#cae6ff"/>
      <path d="m40 26 3 13m-1-5-6-2m7 4 3-6" stroke="#559645" strokeWidth="3"/>
    </>;
    case 'labour': return <>
      <path d="M7 32Q7 10 24 10t17 22" fill="#ffb72c"/>
      <path d="m20 26-2-18h12l-2 18M13 21l2 5m20-5-2 5" fill="#ffda57"/>
      <rect x="3" y="31" width="42" height="7" rx="3" fill="#ffda57"/>
    </>;
    case 'buddhist': return <>
      <path fill="#ffa4a2" d="M23 40Q5 40 8 11q15 5 16 22 1-17 16-22 3 29-17 29Z"/>
      <path fill="#ffdd75" d="M24 39Q8 25 24 4q16 21 0 35Z"/>
      <path fill="#ff8290" d="M24 40Q6 42 2 23q14 1 22 17 8-16 22-17-4 19-22 17Z"/>
    </>;
    case 'national': return <>
      <path fill="white" d="M7 7C20 0 29 16 43 8v24C29 40 20 24 7 31Z"/>
      <path fill="#ea3546" stroke="none" d="M8 8C20 1 29 17 42 9v11C29 28 20 12 8 19Z"/>
      <path d="M7 4v40" strokeWidth="3"/>
    </>;
    case 'mothers-day': return <Blossom/>;
  }
}

export function SeasonalMark({ theme, className = '', alternate = false }: { theme: Occasion; className?: string; alternate?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="#342942" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className={`occasion-mark ${className}`}>
    {alternate ? <Companion theme={theme}/> : <Emblem theme={theme}/>}
  </svg>;
}

function Companion({ theme }: { theme: Occasion }) {
  switch (theme) {
    case 'newyear': return <g strokeWidth="3">
      <path d="M24 4v9m0 22v9M4 24h9m22 0h9M10 10l6 6m16 16 6 6m0-28-6 6M16 32l-6 6" stroke="#c15b48"/>
      <g transform="translate(12 12) scale(.5)"><Star/></g>
    </g>;
    case 'islamic': return <Star/>;
    case 'ramadan': return <Emblem theme="islamic"/>;
    case 'eid': return <Emblem theme="ramadan"/>;
    case 'imlek': return <g transform="rotate(12 24 24)">
      <rect x="10" y="4" width="28" height="40" rx="4" fill="#e44038"/>
      <path d="M10 10q14 17 28 0" stroke="#ffdf69"/>
      <circle cx="24" cy="24" r="7" fill="#ffdf69"/><path d="M22 22h4v4h-4Z" fill="#e44038" stroke="none"/>
    </g>;
    case 'labour': return <>
      <path d="M7 9l15-5 9 9-6 7-7-5-6 4Z" fill="#a8c2da"/>
      <path d="m25 17 18 20-7 6-17-21Z" fill="#ffaf50"/>
    </>;
    case 'buddhist': return <>
      <path d="M12 23Q4 19 10 6h28q6 13-2 17l-5 12H17Z" fill="#ffbc4a"/>
      <path d="M17 34q-2-7 7-16 9 9 7 16Z" fill="#fffaac" stroke="none"/>
      <path d="M17 35h14m-7 5v4"/>
    </>;
    case 'national': return <>
      <path d="m17 26-7 19 8-4 4 4 4-19m5 0 7 19-8-4-4 4-4-19" fill="#e93445"/>
      <circle cx="24" cy="18" r="15" fill="white"/>
      <circle cx="24" cy="18" r="9" fill="#e93445" stroke="none"/>
    </>;
    case 'mothers-day': return <path fill="#f77796" d="M24 42C-10 19 10-5 24 12 38-5 58 19 24 42Z"/>;
    case 'christian':
    case 'nyepi': return <Blossom/>;
    case 'christmas': return <Emblem theme="christmas"/>;
  }
}

export function CardTrim({ theme, alternate }: { theme: SeasonalTheme; alternate: boolean }) {
  if (theme === 'default') return null;
  if (theme === 'christmas') return <div aria-hidden="true" className="snow-trim">
    <SoftFrostSnowCapSVG flip={alternate}/>
    {alternate ? <SeasonalMark theme={theme}/> : <MiniHollyAccentSVG/>}
  </div>;
  return <SeasonalMark className="card-trim" theme={theme} alternate={alternate}/>;
}

function Burst() {
  return <svg viewBox="-64 -64 128 128" aria-hidden="true" className="firework" fill="none" stroke="currentColor" strokeLinecap="round">
    <path className="rocket" d="M-11 105Q-8 46 0 0" strokeWidth="2.5" pathLength="100"/>
    <g className="sparks">
      {Array.from({ length: 12 }, (_, i) => <g key={i} transform={`rotate(${i * 30})`}>
        <path d="M0 12V40m0 7v3" strokeWidth="2.6"/>
        <path d="M5 19 9 34" strokeWidth="2" stroke="#fff4b8"/>
        <circle cy="57" r="1.4" fill="currentColor"/>
      </g>)}
    </g>
  </svg>;
}

export function Fireworks() {
  return <div className="fireworks" aria-hidden="true"><Burst/><Burst/><Burst/></div>;
}

function Landscape({ theme }: { theme: Occasion }) {
  switch (theme) {
    case 'islamic': return <>
      <g fill="#fff6b9">
        <circle cx="35" cy="80" r="2"/><circle cx="120" cy="30" r="3"/><circle cx="260" cy="30" r="2"/>
        <circle cx="302" cy="80" r="3"/><circle cx="385" cy="110" r="2"/>
        <path d="M164 17q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11Z"/>
      </g>
      <path d="M0 200V161Q75 105 150 164T400 138V200Z" fill="#097a7d"/>
      <path d="M0 200v-24h49v-34h-4l13-19 13 19h-4v34h15q-11-21 23-36 34 15 23 36h160q0-16 21-22t29 22h16V122l-4-5 11-23 11 23-4 5v54h32v24Z" fill="#062d49"/>
      <path d="M52 152h10m292-25h14M92 169h27m192 6h13" stroke="#ffdb79" strokeWidth="4"/>
    </>;
    case 'eid': return <>
      <path fill="#6cc794" d="M0 200v-36q52-56 130-13t153-4 117-13v66Z"/>
      <g stroke="#246744" strokeWidth="3">
        <path fill="#fff7cd" d="M35 183v-49l29-21 30 21v49Zm291-11v-55l30-19 28 17v57Z"/>
        <path fill="#ef9c48" d="m21 140 43-38 40 38-40-19Zm291-21 44-35 42 35-42-14Z"/>
        <path fill="#37816f" d="M57 183v-32h16v32m276-11v-38h15v38"/>
      </g>
      <path d="M0 200v-14q73-22 145 0t255-34v48Z" fill="#268557"/>
    </>;
    case 'ramadan': return <g fill="var(--seasonal-accent)">
      <path d="M0 200V182Q52 170 72 183v-44Q52 122 98 94q46 28 26 45v26H326v-38H365v60l75-7v20Z"/>
      <path d="M44 190V122l-4-6 12-22 12 22-4 6v68M316 180V84l-5-7 14-22 14 22-5 7v96"/>
      <path stroke="#ffcf67" strokeWidth="4" d="M44 121h16m13 19h50m192-56h20M98 95V84"/>
    </g>;
    case 'imlek': return <g fill="#e64e38" stroke="#ffd879" strokeWidth="3">
      <path d="M0 204q0-47 48-39 9-47 53-30 27 8 24 37 54-10 72 32m44 0q0-51 52-41 2-37 43-39 34 0 33 37 52-21 64 43"/>
      <path d="M16 201q15-35 42-17 18-43 53-20m179 33q0-33 32-23-5-26 23-26" fill="none"/>
    </g>;
    case 'nyepi': return <>
      <circle cx="270" cy="82" r="56" fill="#ffdea0"/>
      <path fill="#677ba3" d="M0 169 92 78l72 63 85-70 151 91v38H0Z"/>
      <path fill="#2c405f" d="M0 164q109-53 204 0t196-17v53H0Z"/>
      <path stroke="#a3dbde" strokeWidth="3" d="M36 175h117m-86 9h60m124 1h128m-59-8h43"/>
    </>;
    case 'christian': return <>
      <circle cx="238" cy="145" r="118" fill="#ffda76"/>
      <path fill="#96d3ac" d="M0 160Q90 85 207 155T400 130v70H0Z"/>
      <path fill="#59ac8c" d="M0 195Q210 182 282 145T400 147v53H0Z"/>
      <path stroke="#76553f" strokeWidth="7" d="M80 145V79m-20 21h40"/>
    </>;
    case 'labour': return <g fill="#af5241">
      <path d="M0 200v-47l58-40v40l60-40v45h180l10-100h18l6 88 10-46h16l6 62h36v38Z"/>
      <path stroke="#ffdf77" strokeDasharray="9 8" strokeWidth="12" d="M20 176h86m193 3h72"/>
      <g className="factory-wheel" transform="translate(93 78)" stroke="#754331">
        <circle r="34" fill="none" strokeWidth="17"/><circle r="43" fill="none" strokeWidth="12" strokeDasharray="13.51 13.51"/>
      </g>
    </g>;
    case 'buddhist': return <>
      <circle cx="227" cy="113" r="100" fill="#ffd064"/>
      <path fill="#63aaa2" d="M0 178q100-28 200 0t200-16v38H0Z"/>
      <ellipse cx="78" cy="182" rx="52" ry="9" fill="#39766e"/>
      <ellipse cx="319" cy="177" rx="42" ry="7" fill="#39766e"/>
    </>;
    case 'national': return <g strokeWidth="24" fill="none">
      <path d="M-30 165Q95 92 210 160T430 99" stroke="#ed273a"/>
      <path d="M-30 188Q95 115 210 183T430 122" stroke="#fff"/>
    </g>;
    default: return null;
  }
}

export function SeasonalScene({ theme }: { theme: Occasion }) {
  if (theme === 'newyear') return <Fireworks/>;
  if (theme === 'christmas' || theme === 'mothers-day') return null;
  return <div className="occasion-scene" aria-hidden="true">
    <svg className="landscape" viewBox="0 0 400 200" preserveAspectRatio="none">
      <Landscape theme={theme}/>
    </svg>
    <SeasonalMark theme={theme} className="scene-near"/>
    {theme !== 'nyepi' && theme !== 'labour' && <SeasonalMark theme={theme} className="scene-far" alternate={theme === 'islamic' || theme === 'national'}/>}
  </div>;
}
