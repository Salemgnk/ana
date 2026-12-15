import { useMemo } from 'react';
import { Copy, Flame, Leaf, MessageCircle } from 'lucide-react';
import { CATEGORY_LABELS } from '../../data/menu';
import {
  buildVendorText,
  CATEGORY_ORDER,
  computeGroupedTally,
  formatFCFA,
  shortLabel,
} from '../../utils/share';
import { openWhatsApp, type OrganizerTabProps } from './context';

interface TallyTabProps extends OrganizerTabProps {
  onCopyLink: () => void;
}

/** Bon de commande groupé, à transmettre au vendeur. */
export function TallyTab({ session, orders, copy, onCopyLink }: TallyTabProps) {
  const tally = useMemo(() => computeGroupedTally(orders), [orders]);
  const total = tally.reduce((sum, i) => sum + i.subtotal, 0);

  if (orders.length === 0) {
    return (
      <div className="card space-y-3 p-8 text-center">
        <h2 className="font-display text-2xl uppercase">Aucune commande pour l&apos;instant</h2>
        <p className="text-sm font-medium text-ink-soft">
          Envoie le lien dans ton groupe WhatsApp : les commandes arrivent ici en direct.
        </p>
        <button type="button" onClick={onCopyLink} className="btn bg-mangue">
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copier le lien du groupe
        </button>
      </div>
    );
  }

  const vendorText = buildVendorText(session.title, orders);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => openWhatsApp(vendorText)}
          className="btn flex-auto bg-feuille text-white"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Envoyer au vendeur
        </button>
        <button
          type="button"
          onClick={() => void copy(vendorText, 'Bon du vendeur copié')}
          className="btn flex-auto bg-white"
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copier le bon
        </button>
      </div>

      <article className="card space-y-5 p-5">
        <div className="flex items-baseline justify-between gap-3 border-b-2 border-dashed border-ink pb-3">
          <h2 className="font-display text-2xl uppercase">Bon de commande</h2>
          <span className="shrink-0 font-display text-3xl text-bissap">{formatFCFA(total)}</span>
        </div>

        {CATEGORY_ORDER.map((cat) => {
          const items = tally.filter((t) => t.category === cat);
          if (items.length === 0) return null;
          return (
            <section key={cat}>
              <div className="flex items-center justify-between border-b-2 border-ink pb-1">
                <h3 className="font-display text-lg uppercase">{CATEGORY_LABELS[cat]}</h3>
                <span className="text-sm font-bold text-ink-soft">
                  {formatFCFA(items.reduce((s, i) => s + i.subtotal, 0))}
                </span>
              </div>
              <ul className="divide-y divide-line">
                {items.map((item) => (
                  <li key={item.key} className="flex items-start gap-3 py-2.5">
                    <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg border-2 border-ink bg-mangue px-1.5 font-display text-base">
                      {item.quantity}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
                        {shortLabel(item.label)}
                        {item.spicy === true && (
                          <Flame className="h-4 w-4 text-piment" aria-hidden="true" />
                        )}
                        {item.spicy === false && (
                          <Leaf className="h-4 w-4 text-feuille" aria-hidden="true" />
                        )}
                      </p>
                      <p className="text-sm font-medium text-ink-soft">
                        {item.buyers
                          .map((b) => (b.quantity > 1 ? `${b.name} (${b.quantity})` : b.name))
                          .join(', ')}
                      </p>
                    </div>
                    <span className="shrink-0 font-display text-lg">
                      {formatFCFA(item.subtotal)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </article>
    </div>
  );
}
