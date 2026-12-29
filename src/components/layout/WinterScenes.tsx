type Winter = 'christmas' | 'newyear';

function Pine({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`} strokeLinejoin="round">
    <path stroke="#6d4141" strokeWidth="7" d="M0 0v-26"/>
    {[0,1,2].map(tier => <g key={tier} transform={`translate(0 ${-tier * 24}) scale(${1-tier*.15})`}>
      <path fill={tier === 1 ? '#087764' : '#149779'} d="M0-60-27-15Q0-7 27-15Z"/>
      <path fill="white" stroke="#b7deef" strokeWidth="1.6" d="M0-60-20-26Q-15-20-8-25T4-25T20-26Z"/>
    </g>)}
    <path fill="#ffd24d" stroke="#e29622" strokeWidth="1.5" d="M0-101l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z"/>
    <g className="festival-lights">
      <circle fill="#ffd34f" cx="7" cy="-45" r="3.5"/><circle fill="#ff6370" cx="-11" cy="-20" r="4"/>
      <circle fill="#ff748c" cx="-4" cy="-69" r="3"/><circle fill="#ffe676" cx="13" cy="-19" r="3"/>
    </g>
  </g>;
}

function Village() {
  return <>
    <path fill="#a0d9e9" d="M0 103Q74 92 220 194v6H0Z"/>
    <Pine x={13} y={139} scale={1.24}/><Pine x={118} y={150} scale={.94}/>
    <g stroke="#813949" strokeWidth="2" strokeLinejoin="round">
      <path fill="#d54b45" d="M78 85V52h14v46Z"/>
      <path fill="#ef7964" d="M26 153v-50l35-39 38 39v50Z"/>
      <path fill="#b52841" d="M14 111 61 56l50 55h-15L61 78l-33 33Z"/>
      <path fill="white" stroke="#b5d7ed" d="M11 104 55 53q6-7 13 0l45 51q4 12-10 7L61 68l-39 42q-14 6-11-6Z"/>
      <path fill="#663045" d="M51 153v-28a10 10 0 0 1 20 0v28Z"/>
      <path className="festival-lights" fill="#ffe885" d="M31 117h14v16H31Zm46 0h14v16H77Z"/>
      <circle fill="#fff196" cx="61" cy="98" r="8"/>
    </g>
    <path fill="#fafcff" stroke="#b2d9ee" strokeWidth="2" d="M-5 150q79-32 230 48v9H-5Z"/>
    <Pine x={26} y={192} scale={.85}/>
    <g transform="translate(118 149)" strokeLinecap="round">
      <path d="m-13 0-18-15m46 16 17-19m-8 9 9-2" stroke="#804432" strokeWidth="4"/>
      <g fill="white" stroke="#91bdd8" strokeWidth="2"><circle cy="9" r="24"/><circle cy="-21" r="18"/></g>
      <path d="M-14-6q13 6 29 0m-5 3 8 16" stroke="#e63851" strokeWidth="8"/>
      <path d="M-20-33h41m-32 0v-15h22v15" stroke="#182952" strokeWidth="5" fill="#203965"/>
      <path d="M-11-39h22" stroke="#e83b54" strokeWidth="4"/>
      <path d="M0-20 15-17 0-14" fill="#ff8320"/>
      <path stroke="#28345a" strokeWidth="4" d="M-7-23h.1m13 0h.1M0 7h.1M0 16h.1"/>
    </g>
    <path fill="#d3edfc" d="M0 193q74-40 220 7H0Z"/>
  </>;
}

function Skyline() {
  return <>
    <path fill="#7584d3" d="M0 105h23V82h28v53h23v-34h45V78h21v46h21v-18h19v49h18v45H0Z"/>
    {[[0,85,39],[39,123,24],[63,64,38],[101,137,25],[126,96,36],[162,146,23],[185,175,35]].map(([x,y,w],i) =>
      <g key={x} transform={`translate(${x} ${y})`}>
        <path fill={i%2 ? '#35477f' : '#202f62'} d={`M0 200V0h${w}v200Z`}/>
        {Array.from({length:Math.floor((188-y)/13)}, (_,j) =>
          <path key={j} className={(i+j)%3 === 0 ? 'festival-lights' : ''} d={`M6 ${j*13+10}h${w-9}`}
            strokeDasharray="5 6" strokeWidth="6" stroke={(i+j)%2 ? '#ffcd6f' : '#7bd6ff'}/>)}
      </g>)}
    <path fill="#293865" d="m60 66 22-49 22 49Z"/>
    <path stroke="#ffa735" strokeWidth="3" d="M82 26V5"/>
    <circle fill="#ffd456" cx="82" cy="6" r="4"/>
    <circle fill="#ffefbf" stroke="#d9953a" strokeWidth="4" cx="82" cy="70" r="22"/>
    <path d="M82 54v16l-9-8" stroke="#253157" strokeWidth="4" strokeLinecap="round" fill="none"/>
    <path fill="#142349" d="M0 153h23v17h26v-22h27v38h46v-25h28v24h31v15H0Z"/>
    <path d="M5 190h139" stroke="#ffb547" strokeDasharray="6 7" strokeWidth="4"/>
  </>;
}

export function WinterCorner({ theme }: { theme: Winter }) {
  return theme === 'christmas' ? <Village/> : <Skyline/>;
}

function Bauble({ color }: { color: string }) {
  return <svg viewBox="0 0 80 180" preserveAspectRatio="xMidYMax meet" fill="none">
    <path stroke="#bc8835" strokeWidth="2" d="M40-900V105"/>
    <rect x="30" y="98" width="20" height="16" rx="4" fill="#f0ac36"/>
    <circle cx="40" cy="140" r="34" fill={color} stroke="#ba8032" strokeWidth="2"/>
    <path d="M8 135q32 14 64 0m-64 10q32 14 64 0" stroke="#ffdf82" strokeWidth="4"/>
    <path d="M17 130q3-9 13-13" stroke="white" opacity=".8" strokeLinecap="round" strokeWidth="5"/>
    <path fill="#e63848" stroke="#9e2142" strokeWidth="2" d="M40 100Q7 71 15 106q5 8 25-6 20 14 25 6 8-35-25-6Z"/>
  </svg>;
}

export function WinterPair({ theme }: { theme: Winter }) {
  if (theme === 'christmas') return <div className="festival-pair baubles">
    <Bauble color="#d63149"/><Bauble color="#09816a"/>
  </div>;
  return <div className="festival-pair balloons">
    <svg viewBox="0 0 160 200">
      {([[84,42,'#ffbd35'],[42,77,'#8d75ed'],[116,86,'#ff708e']] as const).map(([x,y,color]) =>
        <g key={x} transform={`translate(${x} ${y})`}>
          <path stroke="#b48452" strokeWidth="2" d={`M0 36Q0 99 ${80-x} ${185-y}`} fill="none"/>
          <path fill={color} d="M0 38C-33 26-49-35 0-36 49-35 33 26 0 38l5 7H-5Z"/>
          <path stroke="white" opacity=".8" strokeWidth="5" strokeLinecap="round" fill="none" d="M-18-5q1-12 13-16"/>
        </g>)}
      <path d="M80 185q-23-22-22-1t22 1q23-22 22-1t-22 1" fill="#d54768"/>
    </svg>
  </div>;
}

// Keep a miniature panorama on narrow screens where there are no side margins.
export function WinterHorizon({ theme }: { theme: Winter }) {
  return <div aria-hidden="true" className="winter-horizon">
    <svg viewBox="0 0 220 200"><WinterCorner theme={theme}/></svg>
    <svg viewBox="0 0 220 200"><WinterCorner theme={theme}/></svg>
    <svg viewBox="0 0 400 62" preserveAspectRatio="none">
      {theme === 'christmas' ? <>
        <path fill="#d6effc" d="M0 62Q56 39 152 52T290 45t110 17Z"/>
        <path fill="white" d="M0 62q72-16 174-5t132-3 94 8Z"/>
        <Pine x={83} y={56} scale={.31}/><Pine x={310} y={52} scale={.25}/>
      </> : <>
        <path fill="#1b2854" d="M0 61h66V39h19v15h16V43h17v12h50v-8h22v10h71V45h17v11h29V32h25v17h32v16H0Z"/>
        <path stroke="#ffc866" strokeWidth="3" strokeDasharray="3 5" d="M69 45h14m21 5h12m57 3h15m78 0h8m37-13h19m-19 8h19"/>
      </>}
    </svg>
  </div>;
}
