import { CheckCircle2, Clock, Pencil } from 'lucide-react';
import { formatTime } from '../../hooks/useNow';
import type { PersonOrder } from '../../types';
import { formatFCFA, getOrderTotal } from '../../utils/share';

interface OrderTicketProps {
  order: PersonOrder;
  /** Absent si la commande ne peut plus être modifiée. */
  onEdit?: () => void;
}

export function OrderTicket({ order, onEdit }: OrderTicketProps) {
  return (
    <article className="card space-y-3 p-5">
      <div className="flex items-start justify-between gap-3 border-b-2 border-dashed border-ink pb-3">
        <div>
          <h3 className="font-display text-xl uppercase">Commande envoyée</h3>
          <p className="text-sm font-medium text-ink-soft">à {formatTime(order.createdAt)}</p>
        </div>
        <span className={`badge ${order.paid ? 'bg-feuille text-white' : 'bg-mangue-soft'}`}>
          {order.paid ? (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {order.paid ? 'Payée' : 'À payer'}
        </span>
      </div>

      <ul className="divide-y divide-line text-sm font-semibold">
        {order.items.map((it) => (
          <li key={it.menuItemId} className="flex justify-between gap-3 py-2">
            <span>
              {it.quantity} × {it.label}
            </span>
            <span className="shrink-0">{formatFCFA(it.unitPrice * it.quantity)}</span>
          </li>
        ))}
      </ul>

      {order.note && (
        <p className="rounded-lg bg-mangue-soft px-3 py-2 text-sm font-medium">
          Précision : {order.note}
        </p>
      )}

      <div className="flex items-center justify-between gap-3 border-t-2 border-ink pt-3">
        <p className="font-display text-2xl">{formatFCFA(getOrderTotal(order.items))}</p>
        {onEdit && (
          <button type="button" onClick={onEdit} className="btn bg-white">
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Modifier
          </button>
        )}
      </div>
    </article>
  );
}
