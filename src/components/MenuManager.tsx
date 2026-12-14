import { useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { CATEGORY_LABELS } from '../data/menu';
import type { MenuCategory, MenuItem } from '../types';
import { formatFCFA } from '../utils/share';

interface MenuManagerProps {
  menu: MenuItem[];
  onToggleAvailable: (id: string) => void;
  onUpdatePrice: (id: string, price: number) => void;
  onAddItem: (
    category: MenuCategory,
    name: string,
    price: number,
    spicy?: boolean,
    variantLabel?: string,
  ) => void;
  onDeleteItem: (id: string) => void;
  onResetMenu: () => void;
}

export function MenuManager({
  menu,
  onToggleAvailable,
  onUpdatePrice,
  onAddItem,
  onDeleteItem,
  onResetMenu,
}: MenuManagerProps) {
  const [category, setCategory] = useState<MenuCategory>('pain-sucre');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('600');
  const [spicyMode, setSpicyMode] = useState<'none' | 'spicy' | 'mild'>('spicy');
  const [variantLabel, setVariantLabel] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(price);
    if (!name.trim() || Number.isNaN(numericPrice) || numericPrice <= 0) return;
    const spicy =
      category === 'jus' || spicyMode === 'none'
        ? undefined
        : spicyMode === 'spicy';
    const label =
      variantLabel.trim() ||
      (spicy === true
        ? 'Pimenté'
        : spicy === false
          ? 'Sans piment'
          : `${numericPrice} F`);
    onAddItem(category, name, numericPrice, spicy, label);
    setName('');
    setVariantLabel('');
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Add Item Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-[#E5DDD0] bg-white p-4 shadow-xs space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[#1C1613]">
            Ajouter un article au menu
          </h3>
          <button
            type="button"
            onClick={onResetMenu}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#6E6259] hover:bg-[#F2ECE2] hover:text-[#1C1613]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Réinitialiser
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-4">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as MenuCategory)}
            className="rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3 py-2 text-sm font-medium focus:border-[#9E1B43] focus:bg-white focus:outline-none"
          >
            <option value="pain-sucre">Pain sucré</option>
            <option value="pain-sale">Pain salé</option>
            <option value="jus">Jus & Boissons</option>
          </select>

          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nom (ex: Thon mayo, Gingembre)"
            className="sm:col-span-2 rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#9E1B43] focus:bg-white focus:outline-none"
          />

          <input
            type="number"
            min={50}
            step={50}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Prix (FCFA)"
            className="rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3 py-2 font-mono-num text-sm font-bold focus:border-[#9E1B43] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {category !== 'jus' ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-[#6E6259]">Piment :</span>
              {(['spicy', 'mild', 'none'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSpicyMode(mode)}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${
                    spicyMode === mode
                      ? 'bg-[#1C1613] text-white'
                      : 'bg-[#F2ECE2] text-[#6E6259]'
                  }`}
                >
                  {mode === 'spicy'
                    ? 'Pimenté'
                    : mode === 'mild'
                      ? 'Sans piment'
                      : 'Non précisé'}
                </button>
              ))}
            </div>
          ) : (
            <input
              type="text"
              value={variantLabel}
              onChange={(e) => setVariantLabel(e.target.value)}
              placeholder="Format (optionnel, ex: Grand verre)"
              className="rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3 py-1.5 text-xs focus:border-[#9E1B43] focus:bg-white focus:outline-none"
            />
          )}

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#9E1B43] px-4 py-2 text-xs font-bold text-white hover:bg-[#841536]"
          >
            <Plus className="h-4 w-4" />
            Ajouter au menu
          </button>
        </div>
      </form>

      {/* Menu List by Category */}
      {(['pain-sucre', 'pain-sale', 'jus'] as MenuCategory[]).map((cat) => {
        const items = menu.filter((m) => m.category === cat);
        return (
          <section
            key={cat}
            className="rounded-2xl border border-[#E5DDD0] bg-white p-4 shadow-xs"
          >
            <h3 className="font-display text-base font-bold text-[#1C1613] mb-3">
              {CATEGORY_LABELS[cat]} ({items.length})
            </h3>
            <div className="divide-y divide-[#F2ECE2]">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleAvailable(item.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        item.available
                          ? 'bg-[#1E6B4B]/12 text-[#1E6B4B]'
                          : 'bg-[#E5DDD0] text-[#6E6259] line-through'
                      }`}
                    >
                      {item.available ? 'Dispo' : 'Épuisé'}
                    </button>
                    <div>
                      <p
                        className={`text-sm font-semibold ${
                          item.available
                            ? 'text-[#1C1613]'
                            : 'text-[#9E9187] line-through'
                        }`}
                      >
                        {item.name}
                        {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={50}
                      step={50}
                      aria-label={`Prix de ${item.name}`}
                      value={item.price}
                      onChange={(e) =>
                        onUpdatePrice(item.id, Number(e.target.value))
                      }
                      className="w-20 rounded-lg border border-[#DDD3C4] bg-[#FAF7F2] px-2 py-1 text-right font-mono-num text-xs font-bold text-[#1C1613] focus:border-[#9E1B43] focus:bg-white focus:outline-none"
                    />
                    <span className="font-mono-num text-xs text-[#6E6259] w-10">
                      {formatFCFA(item.price)}
                    </span>
                    {item.id.startsWith('custom-') && (
                      <button
                        type="button"
                        aria-label={`Supprimer ${item.name}`}
                        onClick={() => onDeleteItem(item.id)}
                        className="p-1 text-[#6E6259] hover:text-[#D94E1F]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
