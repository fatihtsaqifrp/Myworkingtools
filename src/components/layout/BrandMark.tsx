import { useLayoutEffect, useRef } from 'react';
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

function AnimatedBrandWord({ name }: { name: string }) {
  const frame = useRef<HTMLSpanElement>(null);
  const incoming = useRef<HTMLSpanElement>(null);
  const outgoing = useRef<HTMLSpanElement>(null);
  const lastName = useRef('working');

  useLayoutEffect(() => {
    const previous = lastName.current;
    lastName.current = name;
    const container = frame.current;
    const nextWord = incoming.current;
    const previousWord = outgoing.current;
    if (!container || !nextWord || !previousWord || previous === name ||
        !container.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    previousWord.dataset.previousWord = previous;
    const timing = { duration: 240, easing: 'cubic-bezier(.22,.78,.28,1)' };
    const transition = [
      container.animate([
        { width: `${previousWord.getBoundingClientRect().width}px` },
        { width: `${nextWord.getBoundingClientRect().width}px` },
      ], timing),
      nextWord.animate([
        { opacity: 0, transform: 'translateY(.7em)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], timing),
      previousWord.animate([
        { opacity: 1, transform: 'translateY(0)', visibility: 'visible' },
        { opacity: 0, transform: 'translateY(-.7em)', visibility: 'hidden' },
      ], timing),
    ];
    return () => { transition.forEach((animation) => animation.cancel()); };
  }, [name]);

  return <span ref={frame} className="brand-word-window">
    <span ref={incoming} className="brand-word">{name}</span>
    <span ref={outgoing} className="brand-word brand-word--outgoing" aria-hidden="true" />
  </span>;
}

export function BrandName({ name = 'working', edition, animate = false }: {
  name?: string; edition?: string; animate?: boolean;
}) {
  return <span className="brand-name" data-wordmark={name}>
    <strong>fatih{animate ? <AnimatedBrandWord name={name} /> : <span className="brand-word">{name}</span>}tools</strong>
    {edition && <small>{edition}</small>}
  </span>;
}
