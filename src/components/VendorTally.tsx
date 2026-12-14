import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Flame,
  Leaf,
  MessageCircle,
  Printer,
  ReceiptText,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../data/menu';
import type { MenuCategory, OrderSession } from '../types';
import {
  buildVendorWhatsAppText,
  computeGroupedTally,
  formatFCFA,
} from '../utils/share';

interface VendorTallyProps {
  session: OrderSession;
}

const CATEGORIES: MenuCategory[] = ['pain-sucre', 'pain-sale', 'jus'];

export function VendorTally({ session }: VendorTallyProps) {
  const [copied, setCopied] = useState(false);

  const tally = useMemo(
    () => computeGroupedTally(session.orders),
    [session.orders],
  );

  const grandTotal = useMemo(
    () => tally.reduce((sum, item) => sum + item.subtotal, 0),
    [tally],
  );

  const totalItemsCount = useMemo(
    () => tally.reduce((sum, item) => sum + item.quantity, 0),
    [tally],
  );

  const handleCopy = async () => {
    const text = buildVendorWhatsAppText(session.title, session.orders);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleWhatsApp = () => {
    const text = buildVendorWhatsAppText(session.title, session.orders);
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  if (session.orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#DDD3C4] bg-white p-10 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2ECE2] text-[#6E6259]">
          <ReceiptText className="h-6 w-6" />
        </div>
        <h3 className="font-display text-lg font-bold text-[#1C1613]">
          Aucune commande pour le moment
        </h3>
        <p className="mt-1 text-sm text-[#6E6259]">
          Ajoute les premières commandes dans l&apos;onglet{' '}
          <span className="font-semibold text-[#1C1613]">Commander</span> pour
          générer le bon groupé.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5DDD0] bg-white p-3.5 shadow-xs">
        <div>
          <p className="text-xs font-medium text-[#6E6259]">
            Prêt à dicter ou envoyer au vendeur
          </p>
          <p className="text-sm font-bold text-[#1C1613]">
            {totalItemsCount} article{totalItemsCount > 1 ? 's' : ''} ·{' '}
            {session.orders.length} personne
            {session.orders.length > 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3.5 py-2 text-xs font-bold text-[#1C1613] hover:bg-[#EFE8DC]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#1E6B4B]" />
                Copié !
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copier la liste
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleWhatsApp}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E6B4B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#17553B]"
          >
            <MessageCircle className="h-4 w-4" />
            Envoyer sur WhatsApp
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#DDD3C4] bg-white px-3 py-2 text-xs font-bold text-[#6E6259] hover:text-[#1C1613]"
          >
            <Printer className="h-4 w-4" />
            Imprimer
          </button>
        </div>
      </div>

      {/* Receipt / Bon de Commande */}
      <article className="receipt-edge rounded-t-2xl border border-b-0 border-[#E5DDD0] bg-white p-5 sm:p-6 shadow-sm">
        <header className="border-b-2 border-dashed border-[#E5DDD0] pb-4 mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="font-mono-num text-[11px] font-bold uppercase tracking-widest text-[#9E1B43]">
              Bon de commande groupé
            </p>
            <h2 className="font-display text-2xl font-extrabold text-[#1C1613]">
              {session.title}
            </h2>
          </div>
          <div className="text-right">
            <p className="text-xs text-[#6E6259]">Total à régler</p>
            <p className="font-mono-num text-2xl font-extrabold text-[#9E1B43]">
              {formatFCFA(grandTotal)}
            </p>
          </div>
        </header>

        <div className="space-y-6">
          {CATEGORIES.map((cat) => {
            const catItems = tally.filter((t) => t.category === cat);
            if (catItems.length === 0) return null;
            const catQty = catItems.reduce((s, i) => s + i.quantity, 0);
            const catTotal = catItems.reduce((s, i) => s + i.subtotal, 0);

            return (
              <section key={cat}>
                <div className="mb-2.5 flex items-center justify-between border-b border-[#EFE8DC] pb-1.5">
                  <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#1C1613]">
                    {CATEGORY_LABELS[cat]}{' '}
                    <span className="ml-1 font-mono-num text-xs font-bold text-[#6E6259]">
                      ({catQty})
                    </span>
                  </h3>
                  <span className="font-mono-num text-xs font-bold text-[#6E6259]">
                    {formatFCFA(catTotal)}
                  </span>
                </div>

                <ul className="divide-y divide-[#F5EFE6]">
                  {catItems.map((item) => {
                    const cleanName = item.label
                      .replace(/^Pain sucré · /, '')
                      .replace(/^Pain salé · /, '');

                    return (
                      <li
                        key={item.key}
                        className="flex items-start justify-between gap-3 py-2.5"
                      >
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-[#1C1613] px-1.5 font-mono-num text-sm font-bold text-white">
                            {item.quantity}×
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-bold text-[#1C1613]">
                                {cleanName}
                              </span>
                              {item.spicy === true && (
                                <span className="inline-flex items-center gap-0.5 rounded-md bg-[#D94E1F]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#B83B12]">
                                  <Flame className="h-3 w-3" />
                                  PIMENT
                                </span>
                              )}
                              {item.spicy === false && (
                                <span className="inline-flex items-center gap-0.5 rounded-md bg-[#1E6B4B]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#1E6B4B]">
                                  <Leaf className="h-3 w-3" />
                                  SANS PIMENT
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-[#6E6259]">
                              Pour :{' '}
                              {item.buyers
                                .map((b) =>
                                  b.quantity > 1
                                    ? `${b.name} (${b.quantity})`
                                    : b.name,
                                )
                                .join(', ')}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="font-mono-num text-sm font-bold text-[#1C1613]">
                            {formatFCFA(item.subtotal)}
                          </p>
                          <p className="font-mono-num text-[11px] text-[#6E6259]">
                            {formatFCFA(item.unitPrice)} / u
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>

        <footer className="mt-6 border-t-2 border-dashed border-[#E5DDD0] pt-4 flex items-center justify-between">
          <span className="font-display text-base font-bold text-[#1C1613]">
            TOTAL GÉNÉRAL ({totalItemsCount} articles)
          </span>
          <span className="font-mono-num text-xl font-extrabold text-[#1C1613]">
            {formatFCFA(grandTotal)}
          </span>
        </footer>
      </article>
    </div>
  );
}
