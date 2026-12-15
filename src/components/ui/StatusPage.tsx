import type { ReactNode } from 'react';
import { KioskHeader } from '../KioskHeader';

/** Page de chargement ou d'erreur. */
export function StatusPage({
  title,
  message,
  actions,
}: {
  title: string;
  message: string;
  actions?: ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <KioskHeader eyebrow="ANA" title={title} />
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="card space-y-4 p-6 text-center">
          <p className="font-bold" role="status">
            {message}
          </p>
          {actions && <div className="flex flex-wrap justify-center gap-2">{actions}</div>}
        </div>
      </div>
    </div>
  );
}
