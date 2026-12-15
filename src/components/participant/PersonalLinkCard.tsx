import { useState } from 'react';
import { Copy, MessageCircle } from 'lucide-react';

export function PersonalLinkCard({ url, title }: { url: string; title: string }) {
  const [status, setStatus] = useState<string | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Copié');
    } catch {
      setStatus('Copie impossible');
    }
    setTimeout(() => setStatus(null), 2500);
  };

  return (
    <section className="card space-y-3 p-5">
      <h3 className="font-display text-xl uppercase">Ton lien personnel</h3>
      <p className="text-sm font-medium text-ink-soft">
        Il rouvre ta commande, même sur un autre téléphone. Garde-le pour toi : avec ce lien, on
        peut la voir et la modifier.
      </p>
      <div className="flex flex-wrap gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`Ma commande (${title}) :\n${url}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn flex-auto bg-feuille text-white"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Me l&apos;envoyer sur WhatsApp
        </a>
        <button type="button" onClick={copy} className="btn flex-auto bg-white">
          <Copy className="h-4 w-4" aria-hidden="true" />
          <span aria-live="polite">{status ?? 'Copier'}</span>
        </button>
      </div>
    </section>
  );
}
