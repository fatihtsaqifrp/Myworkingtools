import type { SeasonalTheme } from './SeasonalEffects';
import { SeasonalMark } from './SeasonalArt';
import './brand.css';

export function BrandMark({ theme }: { theme: SeasonalTheme }) {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 826 826" className="brand-symbol">
        <use href="/favicon.svg#tile" />
        <use href="/favicon.svg#sky" />
        <use href="/favicon.svg#ice" />
        <use href="/favicon.svg#spark" className="brand-spark" />
      </svg>
      {theme !== 'default' && <SeasonalMark className="brand-charm" theme={theme} />}
    </span>
  );
}
