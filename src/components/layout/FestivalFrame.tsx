import { WinterCorner, WinterPair } from './WinterScenes';
import { SeasonalMark } from './SeasonalArt';
import type { SeasonalTheme } from './SeasonalEffects';
import './festival.css';

type Festival = Exclude<SeasonalTheme, 'default'>;

function BlossomBranch() {
  return <g>
    <path d="M-8 177Q38 46 184 24M49 90Q86 52 78 10M80 68Q120 65 157 101" fill="none" stroke="#934a38" strokeWidth="6" strokeLinecap="round"/>
    <path fill="#56a780" d="M46 95Q3 83 15 47Q51 59 46 95M96 51Q85 20 133 12Q129 41 96 51M75 76Q113 67 119 116Q76 107 75 76M150 32Q157 1 201 9Q179 39 150 32"/>
    {[[25,111,1],[63,42,.85],[60,86,.58],[123,32,1],[154,94,.76],[180,25,.48]].map(([x,y,k]) =>
      <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
        {[0,72,144,216,288].map(angle => <path key={angle} transform={`rotate(${angle})`} fill="#ffc6cf" stroke="#de607c" strokeWidth="1.7" d="M0 0Q-27-22-7-31L0-26 6-32Q26-26 0 0Z"/>)}
        <circle r="8" fill="#ffaf2c" stroke="#fff3ae" strokeWidth="3"/>
      </g>)}
  </g>;
}

function Cog({ x, y, size }: { x: number; y: number; size: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <g className="festival-cog" fill="none" stroke="currentColor">
      <circle r="38" strokeWidth="12" strokeDasharray="10 9.9"/>
      <circle r="28" strokeWidth="14"/>
      <path d="M0-24v48M-24 0h48" strokeWidth="7"/>
      <circle r="8" fill="#ffca5b" strokeWidth="4"/>
    </g>
  </g>;
}

function Corner({ theme }: { theme: Festival }) {
  switch (theme) {
    case 'christmas':
    case 'newyear': return <WinterCorner theme={theme}/>;
    case 'mothers-day': return <BlossomBranch/>;
    case 'christian': return <>
      <path fill="#ffe691" d="M0 25Q127 60 184 200H0Z"/>
      <path fill="#76caa1" d="M0 76Q114 67 220 200H0Z"/>
      <path fill="#359b88" d="M0 131Q109 99 172 200H0Z"/>
      <g transform="translate(-8 160) rotate(-38) scale(.76)"><BlossomBranch/></g>
    </>;
    case 'islamic':
    case 'ramadan': return <>
      <circle cx="55" cy="95" r="64" fill="#ffc65e"/>
      <path fill="var(--brand-sky)" d="M0 200V88h16V65l-6-8 15-29 15 29-6 8v48h66V85l-6-8 14-27 14 27-6 8v70h42v-31l9-21 9 21v47h44v29Z"/>
      <path fill="var(--brand-deep)" d="M0 200v-66h44v-24Q26 86 71 63q45 23 27 47v24h23q-10-19 16-30 26 11 16 30v27q28-8 67 26v13Z"/>
      <path d="M44 111h55M71 63V50m-51 17h11m72 18h11" stroke="#ffdf86" strokeWidth="4"/>
      <path className="festival-lights" fill="#ffe8a1" d="M59 183v-26q12-24 24 0v26Zm-42-26v-10q6-12 12 0v10Zm109-5v-9q6-12 12 0v9Z"/>
    </>;
    case 'imlek': return <>
      <path d="M-5 51Q34 26 66 59t0 48q82-19 87 44 65-5 82 49H-5Z" fill="#e94e3b" stroke="#ec9c29" strokeWidth="5"/>
      <path d="M-5 68q48-22 59 5t-31 29q-22-18 9-25m-42 90q33-76 107-44 57 37 15 63-39 17-48-9-3-33 27-18m43 38q36-60 85 7" stroke="#ffdc76" strokeWidth="6" fill="none"/>
      <g transform="translate(52 94) rotate(-12) scale(.7)"><BlossomBranch/></g>
    </>;
    case 'nyepi': return <>
      <circle cx="62" cy="82" r="51" fill="#ffcd7e"/>
      <path fill="#8396cd" d="M0 26 117 144l34-26 69 82H0Z"/>
      <path fill="#313b66" d="M0 154h52v-26h-21l31-22V95H43l20-19V64H50L71 29l21 35H79v12l20 19H80v11l31 22H90v26q61 4 130 46H0Z"/>
      <path stroke="#91cddd" strokeWidth="4" d="M0 166h105m-83 10h116m-91 10h40"/>
    </>;
    case 'eid': return <>
      <path fill="#9cd877" d="M0 75q91 4 220 125H0Z"/>
      <path fill="#ffe89c" stroke="#177450" strokeWidth="4" d="M15 150V85h69v65Zm82 15v-51h59v51Z"/>
      <path fill="#df7451" d="M0 95 50 41l50 54-50-17Zm82 29 45-42 43 42-43-12Z"/>
      <path d="M39 150v-32q11-21 22 0v32m58 10v-25h15v25" fill="#358073"/>
      <path fill="#29a781" d="M0 123Q150 152 220 200H0Z"/>
    </>;
    case 'labour': return <>
      <path d="M0 200V61h22l4 82 55-30v31l62-27v42l77 41Z" fill="#b54935"/>
      <path stroke="#ffc957" strokeWidth="10" strokeDasharray="11 7" d="M30 169h109"/>
      <g color="#495979"><Cog x={64} y={67} size={1.1}/></g>
      <g color="#f59532"><Cog x={133} y={91} size={.66}/></g>
    </>;
    case 'buddhist': return <>
      <circle cx="43" cy="91" r="68" fill="#ffc550"/>
      <path fill="#53b9ae" d="M0 120Q161 139 220 200H0Z"/>
      <ellipse cx="77" cy="150" rx="74" ry="14" fill="#168575"/>
      <g className="water-lily">
        {[-65,-33,0,33,65].map(angle => <path key={angle} transform={`rotate(${angle} 75 146)`} fill={angle === 0 ? '#fff5cc' : '#ff94a9'} d="M75 146q-42-27 0-82 42 55 0 82Z" stroke="#da556f" strokeWidth="2"/>)}
      </g>
      <path d="M0 177h76m-27 12h85" stroke="#b6efde" strokeWidth="4"/>
    </>;
    case 'national': return <>
      <path d="M-10 25Q92 44 100 107t126 82V200H0Z" fill="#d62038"/>
      <path d="M-10 55Q42 61 72 130t133 70H-10Z" fill="#fff" stroke="#f9bcc4" strokeWidth="3"/>
      <path d="M-10 101q43 9 67 55t87 44H0Z" fill="#ef3948"/>
    </>;
  }
}

export function FestivalFrame({ theme }: { theme: SeasonalTheme }) {
  if (theme === 'default') return null;
  const hanging = ['imlek', 'eid', 'ramadan', 'islamic'].includes(theme);
  return <div className="festival-frame" aria-hidden="true">
    {['left','right'].map((side, index) => (
      <div className={`festival-side festival-${side}`} key={side}>
        <SeasonalMark className="festival-float" theme={theme} alternate={index === 1}/>
        {theme === 'christmas' || theme === 'newyear' ? <WinterPair theme={theme}/> :
          <div className={hanging ? 'festival-pair hanging-pair' : 'festival-pair'}>
            <SeasonalMark theme={theme} alternate={index === 1 && theme !== 'imlek'}/>
            <SeasonalMark theme={theme} alternate={index === 0 && theme !== 'imlek'}/>
          </div>}
        <svg className="festival-trail" viewBox="0 0 200 300">
          <path d="M-10 10C209 50 157 147 109 104S-28 216 154 293" stroke="currentColor" strokeWidth="2" strokeDasharray="3 9" fill="none"/>
          {[[38,23],[130,67],[90,106],[49,184],[106,271]].map(([x,y]) =>
            <g key={x} transform={`translate(${x} ${y})`}>
              <g className="festival-glint" fill="currentColor">
                {theme === 'christmas' ? <path stroke="currentColor" strokeWidth="2" fill="none" d="M-12 0h24M-6-11 6 11M6-11-6 11M-9-4l4 4-4 4M9-4 5 0l4 4"/> :
                theme === 'imlek' ? <circle r="8" fill="none" stroke="#eea526" strokeWidth="5"/> :
                  theme === 'mothers-day' || theme === 'christian' ? <path d="M0 9C-25-8-5-16 0-6 5-16 25-8 0 9Z"/> :
                  theme === 'national' ? <path d="M-7-9H7V9H-7Z" fill="#f84b58" stroke="white" strokeWidth="2"/> :
                  theme === 'eid' ? <path d="M0-12 10 0 0 12-10 0Z" stroke="#dda744" strokeWidth="2"/> :
                  <path d="M0-11Q1-2 9 0 1 1 0 11-1 1-9 0-1-2 0-11Z"/>}
              </g>
            </g>)}
        </svg>
        <svg className="festival-corner" viewBox="0 0 220 200"><Corner theme={theme}/></svg>
      </div>
    ))}
  </div>;
}

// A shallow garland fits the space between the navigation bar and search banner.
export function FestivalGarland({ theme }: { theme: SeasonalTheme }) {
  if (theme === 'default') return null;
  return <span className="festival-garland" aria-hidden="true">
    {Array.from({ length: 14 }, (_, i) => <svg key={i} viewBox="0 0 160 28" fill="currentColor">
      <path d="M0 1Q80 24 160 1" stroke="currentColor" strokeWidth="1.6" fill="none"/>
      {[16,48,80,112,144].map((x,j) => <g key={x} transform={`translate(${x} ${[5,11,13,11,5][j]})`}>
        {theme === 'christmas' ? <>
          <rect x="-3" y="-1" width="6" height="5" rx="1" fill="#205236"/>
          <ellipse className="festive-bulb" cx="0" cy="8" rx="4" ry="6" fill={['#f34b51','#ffbc22','#15966e','#548cf7'][(i+j)%4]}/>
        </> : theme === 'newyear' ?
          <path fill={['#efad29','#9775ef','#fd6e95'][(i+j)%3]} d="M0-3 3 2l6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1Z"/> :
        theme === 'national' || theme === 'labour' ? <path d="M-9-1h18L0 14Z" stroke="var(--brand-sky)" strokeWidth=".7"/> :
          theme === 'mothers-day' || theme === 'christian' || theme === 'buddhist' ?
            <path d="M0 11C-19 0-4-5 0 1 4-5 19 0 0 11Z"/> :
          theme === 'imlek' ? <path d="M-5 1H5v8H-5Zm4 8h2v5h-2Z"/> :
            <path d="M0-2Q1 4 7 5 1 6 0 13-1 6-7 5-1 4 0-2Z"/>}
      </g>)}
    </svg>)}
  </span>;
}
