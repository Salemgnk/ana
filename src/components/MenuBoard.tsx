import { Flame, Leaf, Minus, Plus } from 'lucide-react';
import { CATEGORY_LABELS } from '../data/menu';
import type { Cart, MenuCategory, MenuItem } from '../types';
import { CATEGORY_ORDER, formatFCFA } from '../utils/share';
import { CategoryFoodIcon, DrinkIllustration } from './FoodArt';

interface MenuBoardProps {
  menu: MenuItem[];
  cart: Cart;
  activeCategory: MenuCategory;
  onCategoryChange: (cat: MenuCategory) => void;
  onUpdateQty: (id: string, delta: number) => void;
  disabled?: boolean;
}

function getIngredientTags(name: string): string[] {
  const lower = name.toLowerCase();
  const tags: string[] = [];
  if (lower.includes('jambon')) tags.push('🥓 Jambon');
  if (lower.includes('poulet')) tags.push('🍗 Poulet');
  if (lower.includes('viande')) tags.push('🥩 Viande hachée');
  if (lower.includes('fromage')) tags.push('🧀 Fromage');
  if (lower.includes('mayo')) tags.push('🥚 Mayo');
  return tags;
}

export function MenuBoard({
  menu,
  cart,
  activeCategory,
  onCategoryChange,
  onUpdateQty,
  disabled = false,
}: MenuBoardProps) {
  const available = menu.filter((m) => m.available);

  const countByCat = (cat: MenuCategory) =>
    available
      .filter((m) => m.category === cat)
      .reduce((sum, m) => sum + (cart[m.id] ?? 0), 0);

  const itemsInCat = available.filter((m) => m.category === activeCategory);
  const grouped = new Map<string, MenuItem[]>();
  for (const item of itemsInCat) {
    const list = grouped.get(item.name) ?? [];
    list.push(item);
    grouped.set(item.name, list);
  }
  const groups = Array.from(grouped.entries());

  return (
    <div className="space-y-4">
      {/* Category Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {CATEGORY_ORDER.map((cat) => {
          const active = activeCategory === cat;
          const count = countByCat(cat);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onCategoryChange(cat)}
              className={`btn gap-1 px-1.5 py-2.5 text-[10.5px] sm:gap-2 sm:px-2 sm:text-sm uppercase ${
                active
                  ? 'bg-ink text-white'
                  : 'bg-white text-ink hover:bg-mangue-soft'
              }`}
            >
              <CategoryFoodIcon category={cat} className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              <span className="whitespace-nowrap">{CATEGORY_LABELS[cat]}</span>
              {count > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-mangue px-1.5 text-[11px] font-extrabold text-ink border border-ink">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Items Grid */}
      {groups.length === 0 ? (
        <div className="card p-6 text-center text-sm font-bold text-ink-soft">
          Aucun article disponible dans cette catégorie.
        </div>
      ) : activeCategory === 'jus' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {groups.map(([drinkName, variants]) => (
            <div key={drinkName} className="card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <DrinkIllustration name={drinkName} className="h-10 w-10 shrink-0" />
                  <h3 className="font-display text-2xl uppercase leading-none text-ink">
                    {drinkName}
                  </h3>
                </div>
                <span className="rounded-md border-2 border-ink bg-bissap px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">
                  Frais
                </span>
              </div>

              <div className="space-y-2">
                {[...variants]
                  .sort((a, b) => a.price - b.price)
                  .map((item) => {
                    const qty = cart[item.id] ?? 0;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between rounded-xl border-2 border-ink px-3 py-2 ${
                          qty > 0 ? 'bg-mangue-soft' : 'bg-white'
                        }`}
                      >
                        <span className="font-display text-lg text-ink">
                          {formatFCFA(item.price)}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Retirer ${item.name} ${item.price}`}
                            disabled={disabled || qty === 0}
                            onClick={() => onUpdateQty(item.id, -1)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-ink bg-white text-ink disabled:opacity-30 active:translate-y-0.5"
                          >
                            <Minus className="h-4 w-4 stroke-[2.5]" />
                          </button>
                          <span className="w-6 text-center font-display text-xl">
                            {qty}
                          </span>
                          <button
                            type="button"
                            aria-label={`Ajouter ${item.name} ${item.price}`}
                            disabled={disabled}
                            onClick={() => onUpdateQty(item.id, 1)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-ink bg-bissap text-white disabled:opacity-30 active:translate-y-0.5"
                          >
                            <Plus className="h-4 w-4 stroke-[2.5]" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {groups.map(([sandwichName, variants]) => {
            const basePrice = variants[0]?.price ?? 0;
            const sorted = [...variants].sort((a, b) =>
              a.spicy === b.spicy ? 0 : a.spicy ? -1 : 1,
            );
            const tags = getIngredientTags(sandwichName);
            return (
              <div key={sandwichName} className="card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <CategoryFoodIcon
                        category={activeCategory}
                        className="h-5 w-5 text-ink shrink-0"
                      />
                      <span
                        className={`inline-block rounded-md border border-ink px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          activeCategory === 'pain-sucre'
                            ? 'bg-mangue-soft text-ink'
                            : 'bg-ink text-white'
                        }`}
                      >
                        {CATEGORY_LABELS[activeCategory]}
                      </span>
                    </div>
                    <h3 className="font-display text-xl uppercase leading-tight text-ink">
                      {sandwichName}
                    </h3>
                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {tags.map((t) => (
                          <span
                            key={t}
                            className="rounded-md bg-mangue-soft/80 px-1.5 py-0.5 text-[11px] font-bold text-ink border border-ink/20"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="price-tag">{formatFCFA(basePrice)}</span>
                </div>

                <div className="space-y-2">
                  {sorted.map((item) => {
                    const qty = cart[item.id] ?? 0;
                    const isSpicy = item.spicy === true;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between rounded-xl border-2 border-ink px-3 py-2 ${
                          qty > 0
                            ? isSpicy
                              ? 'bg-[#FFE7DF]'
                              : 'bg-[#E1F5EC]'
                            : 'bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          {item.spicy !== undefined &&
                            (isSpicy ? (
                              <Flame className="h-4 w-4 text-piment stroke-[2.5]" />
                            ) : (
                              <Leaf className="h-4 w-4 text-feuille stroke-[2.5]" />
                            ))}
                          <span
                            className={`text-xs font-extrabold uppercase ${
                              item.spicy === undefined
                                ? 'text-ink'
                                : isSpicy
                                  ? 'text-piment'
                                  : 'text-feuille'
                            }`}
                          >
                            {item.variantLabel || 'Standard'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Retirer ${item.name} ${item.variantLabel ?? ''}`}
                            disabled={disabled || qty === 0}
                            onClick={() => onUpdateQty(item.id, -1)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-ink bg-white text-ink disabled:opacity-30 active:translate-y-0.5"
                          >
                            <Minus className="h-4 w-4 stroke-[2.5]" />
                          </button>
                          <span className="w-6 text-center font-display text-xl">
                            {qty}
                          </span>
                          <button
                            type="button"
                            aria-label={`Ajouter ${item.name} ${item.variantLabel ?? ''}`}
                            disabled={disabled}
                            onClick={() => onUpdateQty(item.id, 1)}
                            className={`flex h-9 w-9 items-center justify-center rounded-lg border-2 border-ink text-white disabled:opacity-30 active:translate-y-0.5 ${
                              isSpicy ? 'bg-piment' : 'bg-feuille'
                            }`}
                          >
                            <Plus className="h-4 w-4 stroke-[2.5]" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
