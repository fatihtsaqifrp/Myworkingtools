import type { CSSProperties } from 'react';

export type SeasonalTheme = 'default' | 'christmas' | 'newyear' | 'islamic' | 'imlek' | 'nyepi' | 'eid' | 'christian' | 'labour' | 'buddhist' | 'national';

export function SeasonalEffects({ theme }: { theme: SeasonalTheme }) {
  if (theme === 'default') return null;
  const particles = Array.from({ length: theme === 'christmas' ? 48 : 22 }, (_, index) => ({
    left: `${(index * 37 + 11) % 100}%`,
    delay: `${-((index * 13) % 19)}s`,
    duration: `${theme === 'christmas' ? 10 + ((index * 7) % 15) : 12 + ((index * 7) % 15)}s`,
    size: `${theme === 'christmas' ? 3 + (index % 5) : 3 + (index % 4)}px`,
    drift: `${((index * 19) % 100) - 50}px`,
  }));
  const specialTheme = theme !== 'christmas' && theme !== 'newyear';
  return <div aria-hidden="true" className={`seasonal-effects seasonal-effects-${theme} ${specialTheme ? 'seasonal-effects-special' : ''}`}>
    {particles.map((particle, index) => <span key={index} className="seasonal-particle" style={{ '--particle-left': particle.left, '--particle-delay': particle.delay, '--particle-duration': particle.duration, '--particle-size': particle.size, '--particle-drift': particle.drift } as CSSProperties} />)}
  </div>;
}
