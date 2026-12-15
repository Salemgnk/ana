import { X } from 'lucide-react';
import type { Cart, MenuItem } from '../../types';
import { cartSummary } from '../../utils/cart';
import { formatFCFA } from '../../utils/share';

interface CartBarProps {
  menu: MenuItem[];
  cart: Cart;
  label: string;
  busy: boolean;
  disabled?: boolean;
  onRemove: (id: string) => void;
  onSubmit: () => void;
}

/** Panier fixé en bas d'écran, commun au participant et à l'organisateur. */
export function CartBar({ menu, cart, label, busy, disabled, onRemove, onSubmit }: CartBarProps) {
  const { count, total } = cartSummary(menu, cart);
  const selected = menu.filter((m) => (cart[m.id] ?? 0) > 0);

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-ink bg-mangue px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-2xl space-y-2">
        {selected.length > 0 && (
          <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Articles choisis">
            {selected.map((item) => (
              <li
                key={item.id}
                className="flex shrink-0 items-center rounded-lg border-2 border-ink bg-white pl-2.5 text-xs font-bold"
              >
                {cart[item.id]} × {item.name}
                {item.variantLabel ? ` (${item.variantLabel})` : ''}
                <button
                  type="button"
                  aria-label={`Retirer ${item.name} ${item.variantLabel ?? ''}`}
                  onClick={() => onRemove(item.id)}
                  className="flex h-10 w-10 items-center justify-center text-piment"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center justify-between gap-3">
          <div aria-live="polite">
            <p className="text-xs font-bold">
              {count} article{count > 1 ? 's' : ''}
            </p>
            <p className="font-display text-2xl leading-none">{formatFCFA(total)}</p>
          </div>
          <button
            type="button"
            disabled={disabled || busy || count === 0}
            onClick={onSubmit}
            className="btn bg-bissap text-white"
          >
            {busy ? 'Envoi…' : label}
          </button>
        </div>
      </div>
    </div>
  );
}
