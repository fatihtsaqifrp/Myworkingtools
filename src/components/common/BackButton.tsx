import type { ComponentPropsWithoutRef } from 'react';
import { ArrowLeft } from 'lucide-react';

export function BackButton({ children, className = '', ...props }: ComponentPropsWithoutRef<'button'>) {
  return (
    <button {...props} type="button" className={`back-button ${className}`}>
      <span aria-hidden="true"><ArrowLeft size={17} strokeWidth={2.5} /></span>
      {children}
    </button>
  );
}
