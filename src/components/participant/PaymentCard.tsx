import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import type { Session } from '../../types';
import { formatFCFA } from '../../utils/share';

export function PaymentCard({ session, due }: { session: Session; due: number }) {
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  const { mobileMoneyInfo: info, mobileMoneyLink: link } = session;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(info!);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
    setTimeout(() => setCopied(null), 2500);
  };

  return (
    <section className="card space-y-3 bg-feuille-soft p-5">
      <h3 className="font-display text-xl uppercase">Reste à payer : {formatFCFA(due)}</h3>
      {!info && !link && (
        <p className="text-sm font-medium">Règle directement avec l&apos;organisateur.</p>
      )}
      {info && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-bold break-words select-all">{info}</p>
          <button type="button" onClick={copy} className="btn bg-white">
            {copied === 'yes' ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span aria-live="polite">
              {copied === 'yes' ? 'Copié' : copied === 'failed' ? 'Copie impossible' : 'Copier'}
            </span>
          </button>
        </div>
      )}
      {/^https?:\/\//i.test(link ?? '') && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="btn w-full bg-feuille text-white"
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          Payer en ligne
        </a>
      )}
    </section>
  );
}
