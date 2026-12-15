import { useState } from 'react';

interface DraftNumberInputProps {
  label: string;
  value?: number;
  placeholder?: string;
  min?: number;
  className?: string;
  onDraft?: (value: number | null) => void;
  /** Appelé une seule fois, en quittant le champ ou avec Entrée, si la valeur a changé. */
  onCommit: (value: number | null) => void;
}

export function DraftNumberInput({
  label,
  value,
  placeholder,
  min = 0,
  className = '',
  onDraft,
  onCommit,
}: DraftNumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const parse = (raw: string) => (raw === '' ? null : Math.round(Number(raw)));

  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={label}
      min={min}
      step={50}
      placeholder={placeholder}
      value={draft ?? value ?? ''}
      onChange={(e) => {
        setDraft(e.target.value);
        onDraft?.(parse(e.target.value));
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      onBlur={() => {
        if (draft === null) return;
        const next = parse(draft);
        setDraft(null);
        if (next !== null && (Number.isNaN(next) || next < min)) return;
        if (next !== (value ?? null)) onCommit(next);
      }}
      className={`h-11 rounded-lg border-2 border-ink bg-white px-2 text-base font-bold ${className}`}
    />
  );
}
