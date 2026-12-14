import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Flame,
  Leaf,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Upload,
} from 'lucide-react';
import { CATEGORY_LABELS, formatMenuItemLabel } from '../data/menu';
import type { MenuCategory, MenuItem, OrderItem } from '../types';
import {
  buildPersonalShareMessage,
  decodeOrderToken,
  formatFCFA,
} from '../utils/share';

interface OrderBuilderProps {
  menu: MenuItem[];
  recentNames: string[];
  sessionClosed: boolean;
  onAddOrder: (
    personName: string,
    items: OrderItem[],
    note?: string,
    paid?: boolean,
  ) => void;
  onOpenImportSuccess: (name: string) => void;
}

export function OrderBuilder({
  menu,
  recentNames,
  sessionClosed,
  onAddOrder,
  onOpenImportSuccess,
}: OrderBuilderProps) {
  const [personName, setPersonName] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [note, setNote] = useState('');
  const [paid, setPaid] = useState(false);
  const [activeCategory, setActiveCategory] = useState<MenuCategory>('pain-sucre');
  const [justAdded, setJustAdded] = useState(false);
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');

  const availableMenu = useMemo(
    () => menu.filter((item) => item.available),
    [menu],
  );

  const selectedItems: OrderItem[] = useMemo(() => {
    const list: OrderItem[] = [];
    for (const item of menu) {
      const qty = quantities[item.id] ?? 0;
      if (qty > 0) {
        list.push({
          menuItemId: item.id,
          label: formatMenuItemLabel(item),
          category: item.category,
          spicy: item.spicy,
          unitPrice: item.price,
          quantity: qty,
        });
      }
    }
    return list;
  }, [menu, quantities]);

  const totalAmount = useMemo(
    () =>
      selectedItems.reduce(
        (sum, item) => sum + item.unitPrice * item.quantity,
        0,
      ),
    [selectedItems],
  );

  const totalCount = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.quantity, 0),
    [selectedItems],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<MenuCategory, number> = {
      'pain-sucre': 0,
      'pain-sale': 0,
      jus: 0,
    };
    for (const item of selectedItems) {
      counts[item.category] += item.quantity;
    }
    return counts;
  }, [selectedItems]);

  const updateQty = (id: string, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  const resetForm = () => {
    setQuantities({});
    setNote('');
    setPaid(false);
    setPersonName('');
  };

  const handleSubmit = () => {
    if (selectedItems.length === 0 || sessionClosed) return;
    onAddOrder(personName.trim() || 'Anonyme', selectedItems, note, paid);
    resetForm();
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 2200);
  };

  const handleSendWhatsApp = () => {
    if (selectedItems.length === 0) return;
    const msg = buildPersonalShareMessage(
      personName.trim() || 'Moi',
      selectedItems,
      note,
    );
    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopyPersonalTicket = async () => {
    if (selectedItems.length === 0) return;
    const msg = buildPersonalShareMessage(
      personName.trim() || 'Moi',
      selectedItems,
      note,
    );
    await navigator.clipboard.writeText(msg);
    setCopiedTicket(true);
    setTimeout(() => setCopiedTicket(false), 2000);
  };

  const handleImportSubmit = () => {
    const parsed = decodeOrderToken(importText);
    if (!parsed) {
      setImportError(
        "Aucun code ANA1 valide trouvé. Colle le message WhatsApp complet contenant « ANA1:... ».",
      );
      return;
    }
    onAddOrder(parsed.personName, parsed.items, parsed.note, false);
    setImportText('');
    setImportError('');
    setShowImport(false);
    onOpenImportSuccess(parsed.personName);
  };

  // Group items by name inside the active category
  const groupedCategoryItems = useMemo(() => {
    const items = availableMenu.filter((i) => i.category === activeCategory);
    const groups = new Map<string, MenuItem[]>();
    for (const item of items) {
      const existing = groups.get(item.name) ?? [];
      existing.push(item);
      groups.set(item.name, existing);
    }
    return Array.from(groups.entries());
  }, [availableMenu, activeCategory]);

  return (
    <div className="space-y-5 pb-32">
      {/* Person & Import Bar */}
      <section className="rounded-2xl border border-[#E5DDD0] bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <label
            htmlFor="person-name-input"
            className="text-sm font-semibold text-[#1C1613]"
          >
            Qui commande ?
          </label>
          <button
            type="button"
            onClick={() => {
              setShowImport((v) => !v);
              setImportError('');
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DDD0] bg-[#FAF7F2] px-3 py-1 text-xs font-semibold text-[#6E6259] hover:border-[#9E1B43] hover:text-[#9E1B43] transition-colors"
          >
            <Upload className="h-3.5 w-3.5" />
            Importer un ticket WhatsApp
          </button>
        </div>

        {showImport && (
          <div className="mb-4 rounded-xl border border-[#9E1B43]/25 bg-[#FAF7F2] p-3 space-y-2">
            <p className="text-xs text-[#6E6259]">
              Colle ici le message reçu sur WhatsApp (contenant le code{' '}
              <span className="font-mono-num font-bold text-[#1C1613]">
                ANA1:...
              </span>
              ) pour l&apos;ajouter directement à la commande groupée :
            </p>
            <textarea
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                setImportError('');
              }}
              rows={3}
              placeholder="Colle le message ici..."
              className="w-full rounded-lg border border-[#DDD3C4] bg-white p-2.5 text-sm focus:border-[#9E1B43] focus:outline-none"
            />
            {importError && (
              <p className="text-xs font-medium text-[#D94E1F]">{importError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#6E6259] hover:bg-black/5"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                disabled={!importText.trim() || sessionClosed}
                className="rounded-lg bg-[#9E1B43] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
              >
                Importer
              </button>
            </div>
          </div>
        )}

        <input
          id="person-name-input"
          type="text"
          value={personName}
          onChange={(e) => setPersonName(e.target.value)}
          placeholder="Ex: Amina, Kofi, Salem..."
          className="w-full rounded-xl border border-[#DDD3C4] bg-[#FAF7F2]/60 px-3.5 py-2.5 text-base font-medium text-[#1C1613] placeholder:text-[#9E9187] focus:border-[#9E1B43] focus:bg-white focus:outline-none"
        />

        {recentNames.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {recentNames.slice(0, 8).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setPersonName(name)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                  personName.toLowerCase() === name.toLowerCase()
                    ? 'bg-[#1C1613] text-white'
                    : 'bg-[#F2ECE2] text-[#574D45] hover:bg-[#E7DEC9]'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Category Tabs */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#EFE8DC] p-1.5">
        {(['pain-sucre', 'pain-sale', 'jus'] as MenuCategory[]).map((cat) => {
          const isActive = activeCategory === cat;
          const count = categoryCounts[cat];
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`relative flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs sm:text-sm font-bold transition-all ${
                isActive
                  ? 'bg-white text-[#1C1613] shadow-xs'
                  : 'text-[#6E6259] hover:text-[#1C1613]'
              }`}
            >
              <span>{CATEGORY_LABELS[cat]}</span>
              {count > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#9E1B43] px-1.5 font-mono-num text-[11px] font-bold text-white">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Menu Cards */}
      <section className="space-y-3">
        {groupedCategoryItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DDD3C4] bg-white/70 p-8 text-center text-sm text-[#6E6259]">
            Aucun article disponible dans cette catégorie. Vérifie l&apos;onglet
            Menu.
          </div>
        ) : activeCategory === 'jus' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {groupedCategoryItems.map(([drinkName, variants]) => (
              <div
                key={drinkName}
                className="rounded-2xl border border-[#E5DDD0] bg-white p-4 shadow-xs"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-lg font-bold text-[#1C1613]">
                    {drinkName}
                  </h3>
                  <span className="rounded-full bg-[#9E1B43]/10 px-2.5 py-0.5 text-xs font-semibold text-[#9E1B43]">
                    Boisson
                  </span>
                </div>
                <div className="space-y-2">
                  {variants
                    .sort((a, b) => a.price - b.price)
                    .map((item) => {
                      const qty = quantities[item.id] ?? 0;
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 transition-colors ${
                            qty > 0
                              ? 'border-[#9E1B43] bg-[#9E1B43]/5'
                              : 'border-[#EDE6DA] bg-[#FAF7F2]/60'
                          }`}
                        >
                          <span className="font-mono-num text-sm font-bold text-[#1C1613]">
                            {formatFCFA(item.price)}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              aria-label={`Retirer ${item.name} ${item.price}`}
                              onClick={() => updateQty(item.id, -1)}
                              disabled={qty === 0}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDD3C4] bg-white text-[#1C1613] disabled:opacity-30 active:scale-95"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-5 text-center font-mono-num text-sm font-bold">
                              {qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Ajouter ${item.name} ${item.price}`}
                              onClick={() => updateQty(item.id, 1)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#9E1B43] text-white hover:bg-[#841536] active:scale-95"
                            >
                              <Plus className="h-3.5 w-3.5" />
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
            {groupedCategoryItems.map(([sandwichName, variants]) => {
              const basePrice = variants[0]?.price ?? 0;
              const sortedVariants = [...variants].sort((a, b) =>
                a.spicy === b.spicy ? 0 : a.spicy ? -1 : 1,
              );
              return (
                <div
                  key={sandwichName}
                  className="rounded-2xl border border-[#E5DDD0] bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider mb-1 ${
                          activeCategory === 'pain-sucre'
                            ? 'bg-[#C97F12]/15 text-[#9A5E08]'
                            : 'bg-[#1C1613]/10 text-[#1C1613]'
                        }`}
                      >
                        {CATEGORY_LABELS[activeCategory]}
                      </span>
                      <h3 className="font-display text-base font-bold leading-snug text-[#1C1613]">
                        {sandwichName}
                      </h3>
                    </div>
                    <span className="shrink-0 rounded-lg bg-[#F2ECE2] px-2.5 py-1 font-mono-num text-sm font-bold text-[#1C1613]">
                      {formatFCFA(basePrice)}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {sortedVariants.map((item) => {
                      const qty = quantities[item.id] ?? 0;
                      const isSpicy = item.spicy === true;
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 transition-colors ${
                            qty > 0
                              ? isSpicy
                                ? 'border-[#D94E1F] bg-[#D94E1F]/5'
                                : 'border-[#1E6B4B] bg-[#1E6B4B]/5'
                              : 'border-[#EDE6DA] bg-[#FAF7F2]/60'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            {item.spicy !== undefined &&
                              (isSpicy ? (
                                <Flame className="h-4 w-4 text-[#D94E1F]" />
                              ) : (
                                <Leaf className="h-4 w-4 text-[#1E6B4B]" />
                              ))}
                            <span
                              className={`text-xs font-bold ${
                                item.spicy === undefined
                                  ? 'text-[#1C1613]'
                                  : isSpicy
                                    ? 'text-[#B83B12]'
                                    : 'text-[#1E6B4B]'
                              }`}
                            >
                              {item.variantLabel || 'Standard'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              aria-label={`Retirer ${item.name} ${item.variantLabel ?? ''}`}
                              onClick={() => updateQty(item.id, -1)}
                              disabled={qty === 0}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDD3C4] bg-white text-[#1C1613] disabled:opacity-30 active:scale-95"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-5 text-center font-mono-num text-sm font-bold">
                              {qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Ajouter ${item.name} ${item.variantLabel ?? ''}`}
                              onClick={() => updateQty(item.id, 1)}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg text-white active:scale-95 ${
                                isSpicy
                                  ? 'bg-[#D94E1F] hover:bg-[#B83B12]'
                                  : 'bg-[#1E6B4B] hover:bg-[#17553B]'
                              }`}
                            >
                              <Plus className="h-3.5 w-3.5" />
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
      </section>

      {/* Optional Note & Payment Toggle */}
      {selectedItems.length > 0 && (
        <section className="rounded-2xl border border-[#E5DDD0] bg-white p-4 shadow-xs space-y-3">
          <div>
            <label
              htmlFor="order-note"
              className="block text-xs font-semibold text-[#6E6259] mb-1"
            >
              Précision (optionnel)
            </label>
            <input
              id="order-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex: bien chaud, peu de mayo, sans oignon..."
              className="w-full rounded-xl border border-[#DDD3C4] bg-[#FAF7F2]/60 px-3 py-2 text-sm focus:border-[#9E1B43] focus:bg-white focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={paid}
              onChange={(e) => setPaid(e.target.checked)}
              className="h-4 w-4 rounded border-[#DDD3C4] accent-[#1E6B4B]"
            />
            <span className="text-sm font-medium text-[#1C1613]">
              Déjà payé
            </span>
          </label>
        </section>
      )}

      {/* Feedback Toast */}
      {justAdded && (
        <div className="fixed top-20 left-1/2 z-40 -translate-x-1/2 flex items-center gap-2 rounded-full bg-[#1E6B4B] px-4 py-2 text-sm font-semibold text-white shadow-lg">
          <Sparkles className="h-4 w-4" />
          Commande ajoutée au récapitulatif !
        </div>
      )}

      {/* Sticky Bottom Cart Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E5DDD0] bg-white/95 backdrop-blur-md px-4 py-3 shadow-[0_-8px_24px_rgba(28,22,19,0.08)]">
        <div className="mx-auto flex max-w-4xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between sm:justify-start sm:gap-4">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#9E1B43]/10 text-[#9E1B43]">
                <ShoppingBag className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#6E6259]">
                  {totalCount === 0
                    ? 'Aucun article sélectionné'
                    : `${totalCount} article${totalCount > 1 ? 's' : ''}`}
                </p>
                <p className="font-mono-num text-lg font-bold leading-tight text-[#1C1613]">
                  {formatFCFA(totalAmount)}
                </p>
              </div>
            </div>

            {selectedItems.length > 0 && (
              <div className="flex items-center gap-1.5 sm:hidden">
                <button
                  type="button"
                  onClick={handleCopyPersonalTicket}
                  title="Copier mon ticket"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] text-[#1C1613]"
                >
                  {copiedTicket ? (
                    <Check className="h-4 w-4 text-[#1E6B4B]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  title="Envoyer ma commande sur WhatsApp"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1E6B4B] text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {selectedItems.length > 0 && (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyPersonalTicket}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3 py-2.5 text-xs font-semibold text-[#1C1613] hover:bg-[#EFE8DC]"
                >
                  {copiedTicket ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#1E6B4B]" />
                      Copié
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copier ticket
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E6B4B]/30 bg-[#1E6B4B]/10 px-3 py-2.5 text-xs font-semibold text-[#1E6B4B] hover:bg-[#1E6B4B]/20"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Envoyer via WhatsApp
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleSubmit}
              disabled={selectedItems.length === 0 || sessionClosed}
              className="flex-1 sm:flex-none rounded-xl bg-[#9E1B43] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#841536] disabled:opacity-40 active:scale-[0.99] transition-all"
            >
              {sessionClosed
                ? 'Session clôturée'
                : 'Ajouter à la commande'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
