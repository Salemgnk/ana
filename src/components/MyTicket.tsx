import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type { OrderSession, PersonOrder } from '../types';
import { formatFCFA, getOrderTotal } from '../utils/share';

interface MyTicketProps {
  session: OrderSession;
  myOrders: PersonOrder[];
  sessionClosed: boolean;
  onCancelOrder: (orderId: string) => void;
}

export function MyTicket({
  session,
  myOrders,
  sessionClosed,
  onCancelOrder,
}: MyTicketProps) {
  const [copiedMomo, setCopiedMomo] = useState(false);

  if (myOrders.length === 0) return null;

  const hasMobileMoney = Boolean(
    session.mobileMoneyInfo || session.mobileMoneyLink,
  );

  const handleCopyMomo = async () => {
    if (!session.mobileMoneyInfo) return;
    await navigator.clipboard.writeText(session.mobileMoneyInfo);
    setCopiedMomo(true);
    setTimeout(() => setCopiedMomo(false), 2000);
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#6E6259]">
          Ma commande ({myOrders.length})
        </h2>
        <span className="text-[11px] text-[#6E6259]">
          Visible uniquement par toi et l&apos;organisateur
        </span>
      </div>

      {myOrders.map((order) => {
        const total = getOrderTotal(order.items);
        return (
          <div
            key={order.id}
            className="rounded-2xl border-2 border-[#9E1B43]/25 bg-white p-4 shadow-xs space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-bold text-[#1C1613]">
                    {order.personName}
                  </span>
                  {order.paid ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#1E6B4B]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#1E6B4B]">
                      <CheckCircle2 className="h-3 w-3" />
                      Payé
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#C97F12]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#9A5E08]">
                      <Clock className="h-3 w-3" />À payer
                    </span>
                  )}
                </div>
                <p className="font-mono-num text-lg font-extrabold text-[#9E1B43]">
                  {formatFCFA(total)}
                </p>
              </div>

              {!sessionClosed && !order.paid && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Annuler ta commande ?')) {
                      onCancelOrder(order.id);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#EDE6DA] px-2.5 py-1.5 text-xs font-semibold text-[#6E6259] hover:border-[#D94E1F] hover:text-[#D94E1F]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Annuler
                </button>
              )}
            </div>

            <ul className="space-y-1 border-t border-[#F2ECE2] pt-2.5 text-sm">
              {order.items.map((item, idx) => (
                <li
                  key={`${item.menuItemId}-${idx}`}
                  className="flex items-center justify-between text-[#1C1613]"
                >
                  <span>
                    <span className="font-mono-num font-bold">
                      {item.quantity}×
                    </span>{' '}
                    {item.label}
                  </span>
                  <span className="font-mono-num text-xs font-semibold text-[#6E6259]">
                    {formatFCFA(item.unitPrice * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            {order.note && (
              <p className="rounded-lg bg-[#FAF7F2] px-2.5 py-1.5 text-xs text-[#6E6259]">
                📝 {order.note}
              </p>
            )}

            {/* Mobile Money Payment Box */}
            {!order.paid && hasMobileMoney && (
              <div className="rounded-xl border border-[#1E6B4B]/25 bg-[#1E6B4B]/5 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E6B4B]">
                  <Smartphone className="h-4 w-4" />
                  Payer par Mobile Money ou en espèces
                </div>

                {session.mobileMoneyInfo && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 border border-[#E5DDD0]">
                    <span className="font-mono-num text-xs font-bold text-[#1C1613]">
                      {session.mobileMoneyInfo}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyMomo}
                      className="inline-flex items-center gap-1 rounded-md bg-[#FAF7F2] px-2 py-1 text-[11px] font-bold text-[#1C1613] hover:bg-[#EFE8DC]"
                    >
                      {copiedMomo ? (
                        <>
                          <Check className="h-3 w-3 text-[#1E6B4B]" />
                          Copié
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copier
                        </>
                      )}
                    </button>
                  </div>
                )}

                {session.mobileMoneyLink && (
                  <a
                    href={session.mobileMoneyLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1E6B4B] px-3 py-2 text-xs font-bold text-white hover:bg-[#17553B]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Ouvrir le lien de paiement ({formatFCFA(total)})
                  </a>
                )}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
