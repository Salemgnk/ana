import { useState } from 'react';
import { Plus } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { personalUrl, type Person } from '../../lib/spaces';
import type { Cart, MenuCategory, PersonOrder, Session } from '../../types';
import { cartFromOrder, cartLines, changeQty } from '../../utils/cart';
import { getOrderTotal } from '../../utils/share';
import { MenuBoard } from '../MenuBoard';
import { CartBar } from '../ui/CartBar';
import { Notice } from '../ui/Notice';
import { OrderTicket } from './OrderTicket';
import { PaymentCard } from './PaymentCard';
import { PersonalLinkCard } from './PersonalLinkCard';

interface PersonalSpaceProps {
  session: Session;
  person: Person;
  orders: PersonOrder[];
  open: boolean;
  reload: () => Promise<void>;
  onEditIdentity: () => void;
}

/** `order` null = nouvelle commande. */
type Editing = { order: PersonOrder | null } | null;

/**
 * L'espace d'une seule personne. Monté avec `key={person.token}` : changer de personne
 * repart de zéro, aucun panier ne passe de l'une à l'autre.
 */
export function PersonalSpace({
  session,
  person,
  orders,
  open,
  reload,
  onEditIdentity,
}: PersonalSpaceProps) {
  const [editing, setEditing] = useState<Editing>(null);
  const [cart, setCart] = useState<Cart>({});
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<MenuCategory>('pain-sucre');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const startEditing = (order: PersonOrder | null) => {
    const { cart: nextCart, missing } = order
      ? cartFromOrder(session.menu, order.items)
      : { cart: {}, missing: [] };
    setCart(nextCart);
    setNote(order?.note ?? '');
    setError(null);
    setInfo(
      missing.length > 0 ? `Plus disponible, retiré de ton panier : ${missing.join(', ')}.` : null,
    );
    setEditing({ order });
    window.scrollTo({ top: 0 });
  };

  const handleSubmit = async () => {
    const target = editing?.order ?? null;
    setBusy(true);
    setError(null);
    try {
      if (target) {
        await api.updateMyOrder(session.code, person.token, target.id, cartLines(cart), note);
      } else {
        await api.placeMyOrder(session.code, person, cartLines(cart), note);
      }
      await reload();
      setCart({});
      setNote('');
      setEditing(null);
      setInfo(target ? 'Ta commande est modifiée.' : 'C’est noté ! Ta commande est bien partie.');
      window.scrollTo({ top: 0 });
    } catch (err) {
      // Si la réponse s'est perdue en route, la commande apparaîtra après ce rechargement.
      await reload();
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const choosing = editing !== null || orders.length === 0;

  if (choosing) {
    return (
      <div className="space-y-5">
        {info && <Notice tone="info">{info}</Notice>}
        {error && <Notice>{error}</Notice>}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl uppercase">
            {editing?.order ? 'Modifie ta commande' : 'Choisis ta commande'}
          </h2>
          {orders.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setInfo(null);
                setError(null);
              }}
              className="btn bg-white"
            >
              Retour sans changer
            </button>
          ) : (
            <button type="button" onClick={onEditIdentity} className="btn bg-white">
              Corriger mon nom
            </button>
          )}
        </div>

        <MenuBoard
          menu={session.menu}
          cart={cart}
          activeCategory={category}
          onCategoryChange={setCategory}
          onUpdateQty={(id, delta) => setCart((c) => changeQty(c, id, delta))}
          disabled={!open || busy}
        />

        <div>
          <label htmlFor="order-note" className="label">
            Une précision ? (optionnel)
          </label>
          <input
            id="order-note"
            type="text"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Bien chaud, peu de mayo…"
            className="field"
          />
        </div>

        <CartBar
          menu={session.menu}
          cart={cart}
          label={!open ? 'Clôturé' : editing?.order ? 'Enregistrer' : 'Commander'}
          busy={busy}
          disabled={!open}
          onRemove={(id) => setCart((c) => changeQty(c, id, -(c[id] ?? 0)))}
          onSubmit={handleSubmit}
        />
      </div>
    );
  }

  const unpaid = orders.filter((o) => !o.paid);
  const due = unpaid.reduce((sum, o) => sum + getOrderTotal(o.items), 0);

  return (
    <div className="space-y-5">
      {info && <Notice tone="info">{info}</Notice>}
      {orders.map((order) => (
        <OrderTicket
          key={order.id}
          order={order}
          onEdit={open && !order.paid ? () => startEditing(order) : undefined}
        />
      ))}
      {due > 0 && <PaymentCard session={session} due={due} />}
      <PersonalLinkCard url={personalUrl(session.code, person.token)} title={session.title} />
      {open && unpaid.length === 0 && (
        <button
          type="button"
          onClick={() => startEditing(null)}
          className="btn w-full bg-bissap text-white"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Commander autre chose
        </button>
      )}
    </div>
  );
}
