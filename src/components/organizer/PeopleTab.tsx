import { useState } from 'react';
import { Check, Copy, MessageCircle, Trash2 } from 'lucide-react';
import type { PersonOrder } from '../../types';
import { buildPaymentsText, formatFCFA, getOrderTotal } from '../../utils/share';
import { DraftNumberInput } from '../ui/DraftNumberInput';
import type { OrganizerTabProps } from './context';

interface PeopleTabProps extends OrganizerTabProps {
  onTogglePaid: (order: PersonOrder) => void;
  onAmountGiven: (order: PersonOrder, amount: number | null) => void;
  onDelete: (order: PersonOrder) => void;
}

type Filter = 'all' | 'unpaid' | 'paid';

/** Qui a commandé quoi, qui a payé, et la monnaie à rendre. */
export function PeopleTab({
  session,
  orders,
  copy,
  onTogglePaid,
  onAmountGiven,
  onDelete,
}: PeopleTabProps) {
  const [filter, setFilter] = useState<Filter>('all');

  const sum = (list: PersonOrder[]) => list.reduce((s, o) => s + getOrderTotal(o.items), 0);
  const paid = orders.filter((o) => o.paid);
  const unpaid = orders.filter((o) => !o.paid);
  const visible = filter === 'paid' ? paid : filter === 'unpaid' ? unpaid : orders;

  if (orders.length === 0) {
    return (
      <p className="card p-8 text-center font-semibold text-ink-soft">
        Les personnes qui commandent apparaîtront ici.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <dl className="card grid grid-cols-2 divide-x-2 divide-ink overflow-hidden">
        <div className="bg-feuille-soft p-3.5">
          <dt className="text-sm font-bold text-feuille">Encaissé</dt>
          <dd className="font-display text-2xl">{formatFCFA(sum(paid))}</dd>
        </div>
        <div className="bg-piment-soft p-3.5">
          <dt className="text-sm font-bold text-piment">Reste à encaisser</dt>
          <dd className="font-display text-2xl">{formatFCFA(sum(unpaid))}</dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: `Tous (${orders.length})` },
            { id: 'unpaid', label: `À payer (${unpaid.length})` },
            { id: 'paid', label: `Payés (${paid.length})` },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`btn px-3 text-sm ${filter === f.id ? 'bg-ink text-white' : 'bg-white'}`}
          >
            {f.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => void copy(buildPaymentsText(session.title, orders), 'Paiements copiés')}
          className="btn bg-white px-3 text-sm"
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copier la liste
        </button>
      </div>

      <ul className="space-y-3">
        {visible.map((o) => (
          <OrderCard
            key={o.id}
            order={o}
            onTogglePaid={onTogglePaid}
            onAmountGiven={onAmountGiven}
            onDelete={onDelete}
          />
        ))}
      </ul>
    </div>
  );
}

function OrderCard({
  order: o,
  onTogglePaid,
  onAmountGiven,
  onDelete,
}: { order: PersonOrder } & Pick<
  PeopleTabProps,
  'onTogglePaid' | 'onAmountGiven' | 'onDelete'
>) {
  const total = getOrderTotal(o.items);
  const [draftGiven, setDraftGiven] = useState<number | null | undefined>(undefined);
  const given = draftGiven === undefined ? o.amountGiven : draftGiven;

  return (
    <li className="card space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl uppercase break-words">{o.personName}</h3>
          {o.whatsappPhone && (
            <a
              href={`https://wa.me/${o.whatsappPhone.replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-feuille underline"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              {o.whatsappPhone}
            </a>
          )}
        </div>
        <p className="shrink-0 font-display text-2xl text-bissap">{formatFCFA(total)}</p>
      </div>

      <ul className="space-y-1 border-t-2 border-line pt-3 text-sm font-semibold">
        {o.items.map((it) => (
          <li key={it.menuItemId} className="flex justify-between gap-3">
            <span>
              {it.quantity} × {it.label}
            </span>
            <span className="shrink-0">{formatFCFA(it.unitPrice * it.quantity)}</span>
          </li>
        ))}
      </ul>

      {o.note && (
        <p className="rounded-lg bg-mangue-soft px-3 py-2 text-sm font-medium">
          Précision : {o.note}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
        <span aria-hidden="true">Billet reçu</span>
        <DraftNumberInput
          label={`Billet reçu de ${o.personName}`}
          value={o.amountGiven}
          onDraft={setDraftGiven}
          onCommit={(amount) => onAmountGiven(o, amount)}
          className="w-24"
        />
        {given != null && given > total && (
          <span className="badge bg-mangue">À rendre : {formatFCFA(given - total)}</span>
        )}
        {given != null && given < total && (
          <span className="badge bg-piment-soft text-piment">
            Il manque {formatFCFA(total - given)}
          </span>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          aria-pressed={o.paid}
          onClick={() => onTogglePaid(o)}
          className={`btn flex-1 ${o.paid ? 'bg-feuille text-white' : 'bg-mangue'}`}
        >
          {o.paid && <Check className="h-4 w-4" aria-hidden="true" />}
          {o.paid ? 'Payé' : 'Marquer payé'}
        </button>
        <button
          type="button"
          aria-label={`Supprimer la commande de ${o.personName}`}
          onClick={() => onDelete(o)}
          className="btn bg-white px-3 text-piment"
        >
          <Trash2 className="h-5 w-5" />
        </button>
      </div>
    </li>
  );
}
