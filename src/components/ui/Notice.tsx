import type { ReactNode } from 'react';

export function Notice({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'info';
  children: ReactNode;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`card p-3.5 text-sm font-bold ${
        tone === 'error' ? 'bg-piment-soft text-piment' : 'bg-mangue-soft text-ink'
      }`}
    >
      {children}
    </div>
  );
}
