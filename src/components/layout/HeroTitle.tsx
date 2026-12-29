import { Fragment } from 'react';
import './hero-title.css';

function words(text: string, offset = 0) {
  const parts = text.split(' ');
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 && ' '}
      <i className="hero-word" style={{ animationDelay: (offset + index) * 105 + 'ms' }}>
        {part}
        {offset > 0 && index === parts.length - 1 && (
          <svg aria-hidden="true" className="hero-flourish" viewBox="0 0 120 14" preserveAspectRatio="none">
            <path pathLength="1" d="M3 10Q48 0 116 7" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/>
          </svg>
        )}
      </i>
    </Fragment>
  ));
}

export function HeroTitle({ title, accent, className }: { title: string; accent: string; className?: string }) {
  const intro = words(title);
  return <h1 aria-label={title + ' ' + accent} className={className}>
    {intro} <span>{words(accent, intro.length)}</span>
  </h1>;
}
