import { useEffect, useRef } from 'react';

export function useToolEntryFocus(enabled = true) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (enabled && document.activeElement?.matches('.tool-back')) {
      ref.current?.focus({ preventScroll: true });
    }
  }, [enabled]);
  return ref;
}
