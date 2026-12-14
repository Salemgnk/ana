import type { ReactNode } from 'react';

interface KioskHeaderProps {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}

/** Auvent rayé + panneau peint : l'identité visuelle d'ANA. */
export function KioskHeader({ eyebrow, title, children, action }: KioskHeaderProps) {
  return (
    <header>
      <div className="awning" aria-hidden="true" />
      <div className="border-b-2 border-ink bg-mangue px-4 pb-5 pt-7">
        <div className="mx-auto flex max-w-2xl items-start justify-between gap-3">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-bissap">
                {eyebrow}
              </p>
            )}
            <h1 className="mt-0.5 font-display text-[2.1rem] uppercase leading-[0.95] break-words sm:text-5xl">
              {title}
            </h1>
            {children && <div className="mt-3">{children}</div>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      </div>
    </header>
  );
}
