import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Trash2,
  Users,
} from 'lucide-react';
import type { OrderSession, PersonOrder } from '../types';
import {
  buildPeopleSummaryText,
  formatFCFA,
  getOrderTotal,
} from '../utils/share';

interface PeopleOrdersProps {
  session: OrderSession;
  onTogglePaid: (orderId: string) => void;
  onUpdateOrder: (orderId: string, patch: Partial<PersonOrder>) => void;
  onDeleteOrder: (orderId: string) => void;
}

type PaymentFilter = 'all' | 'unpaid' | 'paid';

export function PeopleOrders({
  session,
  onTogglePaid,
  onUpdateOrder,
  onDeleteOrder,
}: PeopleOrdersProps) {
  const [filter, setFilter] = useState<PaymentFilter>('all');
  const [copied, setCopied] = useState(false);

  const stats = useMemo(() => {
    let total = 0;
    let paidTotal = 0;
    let paidCount = 0;
    for (const order of session.orders) {
      const orderTotal = getOrderTotal(order.items);
      total += orderTotal;
      if (order.paid) {
        paidTotal += orderTotal;
        paidCount += 1;
      }
    }
    return {
      total,
      paidTotal,
      unpaidTotal: total - paidTotal,
      paidCount,
      unpaidCount: session.orders.length - paidCount,
    };
  }, [session.orders]);

  const filteredOrders = useMemo(() => {
    if (filter === 'paid') return session.orders.filter((o) => o.paid);
    if (filter === 'unpaid') return session.orders.filter((o) => !o.paid);
    return session.orders;
  }, [session.orders, filter]);

  const handleCopySummary = async () => {
    const text = buildPeopleSummaryText(session.title, session.orders);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (session.orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#DDD3C4] bg-white p-10 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2ECE2] text-[#6E6259]">
          <Users className="h-6 w-6" />
        </div>
        <h3 className="font-display text-lg font-bold text-[#1C1613]">
          Personne n&apos;a encore commandé
        </h3>
        <p className="mt-1 text-sm text-[#6E6259]">
          Les commandes individuelles et le suivi des paiements apparaîtront
          ici.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      {/* Payment KPI Bar */}
      <section className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-3.5">
          <p className="text-xs font-medium text-[#6E6259]">Total commande</p>
          <p className="mt-0.5 font-mono-num text-xl font-extrabold text-[#1C1613]">
            {formatFCFA(stats.total)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#1E6B4B]/25 bg-[#1E6B4B]/5 p-3.5">
          <p className="text-xs font-medium text-[#1E6B4B]">
            Encaissé ({stats.paidCount})
          </p>
          <p className="mt-0.5 font-mono-num text-xl font-extrabold text-[#1E6B4B]">
            {formatFCFA(stats.paidTotal)}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-2xl border border-[#D94E1F]/25 bg-[#D94E1F]/5 p-3.5">
          <p className="text-xs font-medium text-[#B83B12]">
            Reste à encaisser ({stats.unpaidCount})
          </p>
          <p className="mt-0.5 font-mono-num text-xl font-extrabold text-[#B83B12]">
            {formatFCFA(stats.unpaidTotal)}
          </p>
        </div>
      </section>

      {/* Filter & Copy Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-[#EFE8DC] p-1">
          {(
            [
              { id: 'all', label: `Tous (${session.orders.length})` },
              { id: 'unpaid', label: `À payer (${stats.unpaidCount})` },
              { id: 'paid', label: `Payés (${stats.paidCount})` },
            ] as { id: PaymentFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                filter === tab.id
                  ? 'bg-white text-[#1C1613] shadow-xs'
                  : 'text-[#6E6259] hover:text-[#1C1613]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleCopySummary}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD3C4] bg-white px-3 py-2 text-xs font-bold text-[#1C1613] hover:bg-[#FAF7F2]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#1E6B4B]" />
              Récap copié
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copier le récap paiements
            </>
          )}
        </button>
      </div>

      {/* Orders List */}
      <div className="space-y-3">
        {filteredOrders.map((order) => {
          const total = getOrderTotal(order.items);
          const change =
            order.amountGiven !== undefined && order.amountGiven >= total
              ? order.amountGiven - total
              : null;

          return (
            <div
              key={order.id}
              className={`rounded-2xl border bg-white p-4 shadow-xs transition-colors ${
                order.paid ? 'border-[#1E6B4B]/30' : 'border-[#E5DDD0]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-lg font-bold text-[#1C1613]">
                      {order.personName}
                    </h3>
                    <span className="text-xs text-[#9E9187]">
                      {new Date(order.createdAt).toLocaleTimeString('fr-FR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="font-mono-num text-base font-bold text-[#9E1B43]">
                    {formatFCFA(total)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onTogglePaid(order.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                      order.paid
                        ? 'bg-[#1E6B4B] text-white'
                        : 'border border-[#D94E1F]/40 bg-[#D94E1F]/10 text-[#B83B12] hover:bg-[#D94E1F]/20'
                    }`}
                  >
                    {order.paid ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Payé
                      </>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5" />
                        Marquer payé
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label={`Supprimer la commande de ${order.personName}`}
                    onClick={() => onDeleteOrder(order.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#EDE6DA] text-[#6E6259] hover:border-[#D94E1F] hover:text-[#D94E1F]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <ul className="mt-3 space-y-1 border-t border-[#F2ECE2] pt-2.5 text-sm">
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
                <p className="mt-2 rounded-lg bg-[#FAF7F2] px-2.5 py-1.5 text-xs text-[#6E6259]">
                  📝 {order.note}
                </p>
              )}

              {/* Quick Change Calculator */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F2ECE2] pt-2.5">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor={`given-${order.id}`}
                    className="text-xs font-medium text-[#6E6259]"
                  >
                    Billet donné :
                  </label>
                  <input
                    id={`given-${order.id}`}
                    type="number"
                    min={0}
                    step={50}
                    placeholder="Ex: 2000"
                    value={order.amountGiven ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdateOrder(order.id, {
                        amountGiven: val ? Number(val) : undefined,
                      });
                    }}
                    className="w-24 rounded-lg border border-[#DDD3C4] bg-[#FAF7F2] px-2 py-1 font-mono-num text-xs font-bold text-[#1C1613] focus:border-[#9E1B43] focus:bg-white focus:outline-none"
                  />
                </div>
                {change !== null && (
                  <span className="rounded-lg bg-[#C97F12]/15 px-2.5 py-1 font-mono-num text-xs font-bold text-[#9A5E08]">
                    Monnaie à rendre : {formatFCFA(change)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
