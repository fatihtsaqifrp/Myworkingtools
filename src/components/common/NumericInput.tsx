import { useEffect, useRef, useState } from 'react';

type NumericInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: number;
  onValueChange: (value: number) => void;
};

const numberPattern = /^[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[-+]?\d+)?$/i;

export function NumericInput({ value, onValueChange, onBlur, inputMode = 'decimal', min, max, step: _step, ...props }: NumericInputProps) {
  const [draft, setDraft] = useState(String(value));
  const lastCommitted = useRef(value);

  useEffect(() => {
    if (value !== lastCommitted.current) {
      lastCommitted.current = value;
      setDraft(String(value));
    }
  }, [value]);

  const handleChange = (next: string) => {
    setDraft(next);
    const normalized = next.replace(',', '.');
    if (!numberPattern.test(normalized) || /[.,]$/.test(normalized) || /e[-+]?$/i.test(normalized)) return;
    const parsed = Number(normalized);
    if (Number.isFinite(parsed)) {
      lastCommitted.current = parsed;
      onValueChange(parsed);
    }
  };

  return (
    <input
      {...props}
      type="text"
      inputMode={inputMode}
      value={draft}
      onChange={(event) => handleChange(event.target.value)}
      onBlur={(event) => {
        const normalized = draft.trim().replace(',', '.');
        if (!numberPattern.test(normalized)) {
          setDraft(String(lastCommitted.current));
        } else {
          const parsed = Number(normalized);
          if (Number.isFinite(parsed)) {
            const minValue = min === undefined ? -Infinity : Number(min);
            const maxValue = max === undefined ? Infinity : Number(max);
            const bounded = Math.max(minValue, Math.min(maxValue, parsed));
            lastCommitted.current = bounded;
            setDraft(String(bounded));
            onValueChange(bounded);
          }
        }
        onBlur?.(event);
      }}
    />
  );
}
