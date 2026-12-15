import { useState } from 'react';
import { api } from '../../lib/api';
import type { Cart, MenuCategory } from '../../types';
import { cartLines, changeQty } from '../../utils/cart';
import { MenuBoard } from '../MenuBoard';
import { CartBar } from '../ui/CartBar';
import type { OrganizerTabProps } from './context';

const EMPTY = { name: '', phone: '', note: '', paid: false };

/** Saisie d'une commande pour quelqu'un qui n'utilise pas le lien. */
export function AddTab({ session, pin, run }: OrganizerTabProps & { pin: string }) {
  const [form, setForm] = useState(EMPTY);
  const [cart, setCart] = useState<Cart>({});
  const [category, setCategory] = useState<MenuCategory>('pain-sucre');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setBusy(true);
    const ok = await run(
      () =>
        api.adminPlaceOrder(
          session.code,
          pin,
          form.name.trim() || 'Anonyme',
          cartLines(cart),
          form.phone.trim() || undefined,
          form.note,
          form.paid,
        ),
      'Commande ajoutée',
    );
    setBusy(false);
    if (ok) {
      setForm(EMPTY);
      setCart({});
      window.scrollTo({ top: 0 });
    }
  };

  return (
    <div className="space-y-5 pb-36">
      <section className="card grid gap-4 p-4 sm:grid-cols-2">
        <div>
          <label htmlFor="add-name" className="label">
            Prénom de la personne
          </label>
          <input
            id="add-name"
            type="text"
            maxLength={40}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="add-phone" className="label">
            WhatsApp (optionnel)
          </label>
          <input
            id="add-phone"
            type="tel"
            maxLength={30}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="add-note" className="label">
            Précision (optionnel)
          </label>
          <input
            id="add-note"
            type="text"
            maxLength={200}
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            className="field"
          />
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 self-end font-bold">
          <input
            type="checkbox"
            checked={form.paid}
            onChange={(e) => setForm({ ...form, paid: e.target.checked })}
            className="h-6 w-6 accent-feuille"
          />
          Déjà payé
        </label>
      </section>

      <MenuBoard
        menu={session.menu}
        cart={cart}
        activeCategory={category}
        onCategoryChange={setCategory}
        onUpdateQty={(id, delta) => setCart((c) => changeQty(c, id, delta))}
        disabled={busy}
      />

      <CartBar
        menu={session.menu}
        cart={cart}
        label="Ajouter"
        busy={busy}
        onRemove={(id) => setCart((c) => changeQty(c, id, -(c[id] ?? 0)))}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
