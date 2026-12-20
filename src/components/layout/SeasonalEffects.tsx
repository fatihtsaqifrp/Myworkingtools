import type { CSSProperties } from 'react';

export type SeasonalTheme = 'default' | 'mothers-day' | 'christmas' | 'newyear' | 'islamic' | 'ramadan' | 'imlek' | 'nyepi' | 'eid' | 'christian' | 'labour' | 'buddhist' | 'national';

function Sakura({ blossom }: { blossom: boolean }) {
  return (
    <svg viewBox={blossom ? '-11 -11 22 22' : '-6 -11 12 12'} fill="currentColor">
      {(blossom ? [0, 72, 144, 216, 288] : [0]).map(angle => (
        <path key={angle} transform={`rotate(${angle})`} d="M0 0C-5-3-5-10-1.3-10L0-8.2 1.3-10C5-10 5-3 0 0Z" />
      ))}
      {blossom && <circle r="1.8" fill="#ffda9d" />}
    </svg>
  );
}

export function SeasonalEffects({ theme }: { theme: SeasonalTheme }) {
  if (theme === 'default') return null;
  const sakura = theme === 'mothers-day';
  const particles = Array.from({ length: 34 }, (_, index) => ({
    left: `${(index * 37 + 11) % 100}%`,
    delay: `${-((index * 13) % 19)}s`,
    duration: `${11 + ((index * 7) % 15)}s`,
    size: `${3 + (index % 4)}px`,
    drift: `${((index * 19) % 100) - 50}px`,
  }));
  const specialTheme = !sakura && theme !== 'christmas' && theme !== 'newyear';
  return <div aria-hidden="true" className={`seasonal-effects seasonal-effects-${theme} ${specialTheme ? 'seasonal-effects-special' : ''}`}>
    {particles.map((particle, index) => (
      <span key={index} className="seasonal-particle" style={{
        '--particle-left': particle.left,
        '--particle-delay': particle.delay,
        '--particle-duration': particle.duration,
        '--particle-size': particle.size,
        '--particle-drift': particle.drift,
      } as CSSProperties}>
        {sakura && <Sakura blossom={index % 7 === 0} />}
      </span>
    ))}
  </div>;
}
