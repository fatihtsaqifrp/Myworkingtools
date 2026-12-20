import type { CSSProperties } from 'react';

export type SeasonalTheme = 'default' | 'mothers-day' | 'christmas' | 'newyear' | 'islamic' | 'ramadan' | 'imlek' | 'nyepi' | 'eid' | 'christian' | 'labour' | 'buddhist' | 'national';

export function SeasonalEffects({ theme }: { theme: SeasonalTheme }) {
  if (theme === 'default' || theme === 'mothers-day') return null;
  const particles = Array.from({ length: 34 }, (_, index) => ({
    left: `${(index * 37 + 11) % 100}%`,
    delay: `${-((index * 13) % 19)}s`,
    duration: `${11 + ((index * 7) % 15)}s`,
    size: `${3 + (index % 4)}px`,
    drift: `${((index * 19) % 100) - 50}px`,
  }));
  const specialTheme = theme !== 'christmas' && theme !== 'newyear';
  return <div aria-hidden="true" className={`seasonal-effects seasonal-effects-${theme} ${specialTheme ? 'seasonal-effects-special' : ''}`}>
    {particles.map((particle, index) => <span key={index} className="seasonal-particle" style={{ '--particle-left': particle.left, '--particle-delay': particle.delay, '--particle-duration': particle.duration, '--particle-size': particle.size, '--particle-drift': particle.drift } as CSSProperties} />)}
  </div>;
}
