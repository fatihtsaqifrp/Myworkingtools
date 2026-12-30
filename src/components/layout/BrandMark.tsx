import type { SeasonalTheme } from './SeasonalEffects';
import { SeasonalMark } from './SeasonalArt';
import './brand.css';

export function BrandMark({ theme }: { theme: SeasonalTheme }) {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 826 826" className="brand-symbol">
        <rect x="1" y="11" width="401" height="395" rx="113"/>
        <rect x="424" y="11" width="401" height="395" rx="113"/>
        <rect y="429" width="401" height="385" rx="112"/>
        <path className="brand-spark" d="M600 465C608 437 641 436 650 464C676 544 709 574 785 599C812 608 813 635 786 645C710 671 675 705 650 785C641 813 610 813 600 785C575 706 539 674 463 649C437 640 438 611 464 602C543 578 576 545 600 465Z"/>
      </svg>
      {theme !== 'default' && <SeasonalMark className="brand-charm" theme={theme} />}
    </span>
  );
}

export function BrandName({ name = 'working', edition }: { name?: string; edition?: string }) {
  return <span className="brand-name" data-wordmark={name}>
    <strong>fatih<span>{name}</span>tools</strong>
    {edition && <small>{edition}</small>}
  </span>;
}
