import { useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { CATEGORY_LABELS, INITIAL_MENU } from '../../data/menu';
import type { MenuCategory, MenuItem } from '../../types';
import { CATEGORY_ORDER } from '../../utils/share';
import { DraftNumberInput } from '../ui/DraftNumberInput';
import type { OrganizerTabProps } from './context';

type Spice = 'spicy' | 'mild' | 'none';
const SPICE_LABELS: Record<Spice, string> = {
  spicy: 'Pimenté',
  mild: 'Sans piment',
  none: 'Sans précision',
};

/** Articles, prix et disponibilité. */
export function MenuTab({ session, patchSession }: OrganizerTabProps) {
  const [category, setCategory] = useState<MenuCategory>('pain-sucre');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('600');
  const [spice, setSpice] = useState<Spice>('spicy');

  const saveMenu = (menu: MenuItem[], success?: string) => patchSession({ menu }, success);
  const patchItem = (id: string, patch: Partial<MenuItem>) =>
    saveMenu(session.menu.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Math.round(Number(price));
    const effective: Spice = category === 'jus' ? 'none' : spice;
    const item: MenuItem = {
      id: `custom-${crypto.randomUUID().slice(0, 8)}`,
      category,
      name: name.trim(),
      price: value,
      available: true,
      ...(effective === 'none'
        ? { variantLabel: `${value} F` }
        : { spicy: effective === 'spicy', variantLabel: SPICE_LABELS[effective] }),
    };
    if (await saveMenu([...session.menu, item], 'Article ajouté')) setName('');
  };

  return (
    <div className="space-y-4">
      {CATEGORY_ORDER.map((cat) => {
        const items = session.menu.filter((m) => m.category === cat);
        return (
          <section key={cat} className="card p-4">
            <h2 className="font-display text-xl uppercase">{CATEGORY_LABELS[cat]}</h2>
            <ul className="divide-y divide-line">
              {items.map((item) => {
                const label = `${item.name}${item.variantLabel ? ` · ${item.variantLabel}` : ''}`;
                return (
                  <li key={item.id} className="flex flex-wrap items-center gap-2 py-2.5">
                    <span
                      className={`w-full text-sm sm:w-auto sm:flex-1 font-semibold ${
                        item.available ? '' : 'text-ink-soft line-through'
                      }`}
                    >
                      {label}
                    </span>
                    <button
                      type="button"
                      aria-label={`${label} : ${item.available ? 'marquer épuisé' : 'remettre en vente'}`}
                      onClick={() => void patchItem(item.id, { available: !item.available })}
                      className={`min-h-11 rounded-lg border-2 border-ink px-3 text-sm font-bold ${
                        item.available ? 'bg-feuille-soft text-feuille' : 'bg-line text-ink-soft'
                      }`}
                    >
                      {item.available ? 'En vente' : 'Épuisé'}
                    </button>
                    <DraftNumberInput
                      label={`Prix de ${label}`}
                      value={item.price}
                      min={1}
                      onCommit={(p) => {
                        if (p !== null) void patchItem(item.id, { price: p });
                      }}
                      className="w-20 text-right"
                    />
                    {item.id.startsWith('custom-') && (
                      <button
                        type="button"
                        aria-label={`Supprimer ${label}`}
                        onClick={() =>
                          void saveMenu(
                            session.menu.filter((m) => m.id !== item.id),
                            'Article supprimé',
                          )
                        }
                        className="flex h-11 w-11 items-center justify-center text-piment"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <form onSubmit={handleAdd} className="card grid gap-4 p-4 sm:grid-cols-2">
        <h2 className="font-display text-xl uppercase sm:col-span-2">Ajouter un article</h2>
        <div className="sm:col-span-2">
          <label htmlFor="item-name" className="label">
            Nom
          </label>
          <input
            id="item-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Thon mayo"
            className="field"
          />
        </div>
        <div>
          <label htmlFor="item-category" className="label">
            Catégorie
          </label>
          <select
            id="item-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as MenuCategory)}
            className="field"
          >
            {CATEGORY_ORDER.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="item-price" className="label">
            Prix (F)
          </label>
          <input
            id="item-price"
            type="number"
            inputMode="numeric"
            required
            min={1}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="field"
          />
        </div>
        {category !== 'jus' && (
          <div className="sm:col-span-2">
            <label htmlFor="item-spice" className="label">
              Piment
            </label>
            <select
              id="item-spice"
              value={spice}
              onChange={(e) => setSpice(e.target.value as Spice)}
              className="field"
            >
              {(Object.keys(SPICE_LABELS) as Spice[]).map((s) => (
                <option key={s} value={s}>
                  {SPICE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        )}
        <button
          type="submit"
          disabled={!name.trim()}
          className="btn bg-bissap text-white sm:col-span-2"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Ajouter au menu
        </button>
      </form>

      <button
        type="button"
        onClick={() => {
          if (window.confirm('Revenir au menu de départ ? Tes articles et tes prix seront perdus.')) {
            void saveMenu(INITIAL_MENU, 'Menu de départ rétabli');
          }
        }}
        className="btn w-full bg-white"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Revenir au menu de départ
      </button>
    </div>
  );
}
