import type { SeasonalTheme } from './SeasonalEffects';

// The lens travels from the hand to the left eye when search is active.
export function FolderBuddy({ empty, searching, theme }: {
  empty: boolean;
  searching: boolean;
  theme: SeasonalTheme;
}) {
  return (
    <svg className="folder-buddy" data-searching={searching} data-empty={empty}
      aria-hidden="true" viewBox="0 0 360 270" fill="none" stroke="#202046" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="183" cy="242" rx="108" ry="11" fill="#29285c" opacity=".15" stroke="none" />
      <g className="buddy-stars">
        <path fill="#fff" d="M55 42q2 18 17 20-15 3-17 20-3-17-18-20 15-2 18-20Z"/>
        <path fill="#ffcd42" d="M310 70q2 16 15 18-13 2-15 17-2-15-15-17 13-2 15-18Z"/>
        <path d="m299 206 10 8m-20-1 4 11M62 107l-16-2m22-8-9-9" strokeWidth="5"/>
      </g>
      <path d="M147 187q-18 22-12 45m76-40q20 24 11 42" strokeWidth="11"/>
      <path fill="#fff" d="M118 216q-24-3-26 18-1 10 12 10h39q6-10-2-23zM235 216q24-3 27 18 1 10-12 10h-39q-6-10 2-23z"/>
      <path d="M93 235h51m66 0h50M113 217l-4 7m12-6-3 6m120-7 4 7m-12-6 3 6" strokeWidth="3"/>
      <g className="buddy-body">
        <path fill="#f69636" d="M91 182 80 81q-2-15 14-16l50-4 20 16 90-6q15-1 15 14l-2 101Z"/>
        <g className="buddy-papers">
          <path fill="#fffaf3" d="m106 115 4-70 94 4-3 68Z"/>
          <path stroke="#ff8268" strokeWidth="7" d="m124 59 33 2"/>
          <path d="m123 73 64 3m-65 10 44 2" stroke="#96a1ca"/>
          <path fill="#fff" d="m164 105 22-77 73 20-20 77Z"/>
          <path fill="#89def7" strokeWidth="3" d="m184 74 9-35 53 15-10 36Z"/>
          <circle cx="204" cy="54" r="6" fill="#ffe26b" strokeWidth="2"/>
          <path fill="#41c3a1" strokeWidth="2.5" d="m184 74 16-9 9 8 14-14 13 31Z"/>
        </g>
        <path fill="#ffce42" d="M85 102q-1-14 13-13l71 4 16-14 80 3q15 0 13 17l-10 90q-2 18-18 18l-141-5q-15 0-16-16Z"/>
        <path d="m101 122 4 54q1 14 14 14l37 1" stroke="#ffe995" strokeWidth="7"/>
        <path d="M265 162q27 17 37-12" strokeWidth="10"/>
        <g className="buddy-wave" fill="white">
          <path d="M291 155q-19-9-17-23 2-7 9-2l5 5-5-18q0-11 9-6l8 16 4-18q6-8 11 0l-2 20 10-10q10-3 8 8l-13 21q-6 10-17 10Z"/>
          <path d="M291 142q10-9 17 2" strokeWidth="3"/>
        </g>
        <g className="buddy-eyes" fill="#202046" stroke="none">
          <ellipse cx="148" cy="139" rx="8" ry="13"/><ellipse cx="206" cy="139" rx="8" ry="13"/>
          <circle cx="150" cy="135" r="2.5" fill="white"/><circle cx="208" cy="135" r="2.5" fill="white"/>
        </g>
        <path d={empty ? 'M165 171q12-16 24 0' : 'M162 159q14 25 31 0Z'} fill={empty ? 'none' : '#ee6566'}/>
        <path d="M127 157h8m82 0h8" stroke="#fa886a" strokeWidth="9"/>
        {theme === 'newyear' && <g transform="rotate(12 227 85)">
          <path fill="#8e74ee" d="M188 83 223 10 264 83Z"/>
          <path d="m202 56 37-16m-43 36 52-20" stroke="#ffde57" strokeWidth="9"/>
          <path d="M193 82h68" stroke="#fff" strokeWidth="6"/>
          <circle cx="223" cy="12" r="9" fill="#ff7e9b"/>
        </g>}
        {theme === 'labour' && <g>
          <path fill="#ffad18" d="M90 85Q94 21 178 21T272 85Z"/>
          <path fill="#ffda45" d="m161 69-7-49q25-9 48 0l-6 49m-69-25 9 23m96-23-9 23"/>
          <rect x="81" y="79" width="201" height="22" rx="10" fill="#ffda45"/>
        </g>}
        {theme === 'national' && <g>
          <path fill="#f33447" d="M258 86q22-38 43-31l-8 13 14 6q-17 16-49 12Z"/>
          <path fill="white" d="M88 82q95 10 186-5l2 25q-94 16-188 5Z"/>
          <path fill="#e92e44" d="M88 82q95 10 186-5l1 13q-94 16-187 5Z"/>
        </g>}
        {theme === 'christmas' && <g>
          <path d="M175 72Q227-1 278 36l17 32-23-7-5 17Z" fill="#f84f53"/>
          <path d="M172 67q-9 0-8 12t11 11l88 1q12 1 12-11t-10-12Z" fill="white"/>
          <circle cx="295" cy="67" r="12" fill="white"/>
        </g>}
      </g>
      <path className="buddy-arm" d="M105 170Q97 204 66 188" strokeWidth="10"/>
      <g className="buddy-lens">
        <path d="m66 167-15 37" strokeWidth="15"/>
        <path d="m66 167-15 37" stroke="#ff866c" strokeWidth="7"/>
        <circle cx="78" cy="139" r="33" fill="white"/>
        <circle cx="78" cy="139" r="26" strokeWidth="3" fill="#88dfff"/>
        <g className="lens-eye" fill="#202046" stroke="none">
          <ellipse cx="78" cy="139" rx="11" ry="17"/><circle cx="81" cy="134" r="4" fill="white"/>
        </g>
        <path d="M61 137q1-9 11-14" stroke="white" strokeWidth="5"/>
        <path fill="white" d="M50 175q-8 0-8 8-1 12 13 14 11 2 14-10 2-10-10-12Z"/>
      </g>
    </svg>
  );
}
