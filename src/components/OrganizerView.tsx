import { useMemo, useState } from 'react';
import {
  Clock,
  Copy,
  Flame,
  Home,
  Leaf,
  Lock,
  LockOpen,
  MessageCircle,
  Phone,
  Plus,
  ReceiptText,
  RotateCcw,
  Save,
  Settings,
  Share2,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { CATEGORY_LABELS, INITIAL_MENU } from '../data/menu';
import { api } from '../lib/api';
import { saveMomoDefaults } from '../lib/local';
import { useOrganizer } from '../hooks/useSession';
import { formatRemaining, formatTime, isSessionOpen, useNow } from '../hooks/useNow';
import type { Cart, MenuCategory, MenuItem } from '../types';
import {
  buildPaymentsText,
  buildVendorText,
  cartLines,
  cartSummary,
  CATEGORY_ORDER,
  computeGroupedTally,
  formatFCFA,
  getOrderTotal,
  shortLabel,
} from '../utils/share';
import { KioskHeader } from './KioskHeader';
import { MenuBoard } from './MenuBoard';

type AdminTab = 'tally' | 'people' | 'add' | 'menu' | 'settings';

interface OrganizerViewProps {
  code: string;
  pin: string;
  onPinChanged: (newPin: string) => void;
  onGoHome: () => void;
  onSwitchToParticipant: () => void;
}

function toTimeInput(ts?: number): string {
  if (!ts) return '';
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function fromTimeInputToday(t: string): number | null {
  if (!t) return null;
  const [hh, mm] = t.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
  const d = new Date();
  d.setHours(hh, mm, 0, 0);
  return d.getTime();
}

export function OrganizerView({
  code,
  pin,
  onPinChanged,
  onGoHome,
  onSwitchToParticipant,
}: OrganizerViewProps) {
  const { session, orders, setOrders, setSession, loading, error, reload } =
    useOrganizer(code, pin);
  const now = useNow();

  const [tab, setTab] = useState<AdminTab>('tally');
  const [toast, setToast] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'unpaid' | 'paid'>('all');

  // Add order for someone else
  const [addName, setAddName] = useState('');
  const [addPhone, setAddPhone] = useState('');
  const [addNote, setAddNote] = useState('');
  const [addPaid, setAddPaid] = useState(false);
  const [addCart, setAddCart] = useState<Cart>({});
  const [addCategory, setAddCategory] = useState<MenuCategory>('pain-sucre');
  const [adding, setAdding] = useState(false);

  // Menu editor
  const [newCat, setNewCat] = useState<MenuCategory>('pain-sucre');
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('600');
  const [newSpicy, setNewSpicy] = useState<'spicy' | 'mild' | 'none'>('spicy');

  // Settings form
  const [editTitle, setEditTitle] = useState<string | null>(null);
  const [editDeadline, setEditDeadline] = useState<string | null>(null);
  const [editMomoInfo, setEditMomoInfo] = useState<string | null>(null);
  const [editMomoLink, setEditMomoLink] = useState<string | null>(null);
  const [editPin, setEditPin] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const tally = useMemo(() => computeGroupedTally(orders), [orders]);

  const stats = useMemo(() => {
    let total = 0;
    let paid = 0;
    let itemsCount = 0;
    let unpaidCount = 0;
    for (const o of orders) {
      const t = getOrderTotal(o.items);
      total += t;
      if (o.paid) paid += t;
      else unpaidCount += 1;
      for (const i of o.items) itemsCount += i.quantity;
    }
    return { total, paid, unpaid: total - paid, itemsCount, unpaidCount };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (filter === 'paid') return orders.filter((o) => o.paid);
    if (filter === 'unpaid') return orders.filter((o) => !o.paid);
    return orders;
  }, [orders, filter]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <KioskHeader eyebrow="ORGANISATEUR" title="Chargement..." />
        <p className="px-4 py-12 text-center font-bold text-ink-soft">
          Synchronisation de la session...
        </p>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-white">
        <KioskHeader eyebrow="ORGANISATEUR" title="Erreur" />
        <div className="mx-auto max-w-md px-4 py-10">
          <div className="card p-6 text-center space-y-4">
            <p className="font-bold text-piment">
              {error || 'Impossible de charger la session.'}
            </p>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={onGoHome} className="btn bg-white">
                Accueil
              </button>
              <button
                type="button"
                onClick={onSwitchToParticipant}
                className="btn bg-mangue"
              >
                Vue participant
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const open = isSessionOpen(session, now);
  const participantUrl = `${window.location.origin}${window.location.pathname}?s=${session.code}`;
  const adminUrl = `${participantUrl}&admin=1`;
  const addSummary = cartSummary(session.menu, addCart);

  const handleToggleStatus = async () => {
    const next = session.status === 'open' ? 'closed' : 'open';
    const updated = await api.adminUpdateSession(code, pin, { status: next });
    setSession(updated);
    showToast(next === 'closed' ? 'Session clôturée' : 'Session rouverte');
  };

  const handleCopyShareLink = async () => {
    await navigator.clipboard.writeText(participantUrl);
    showToast('Lien participant copié !');
  };

  const handleTogglePaid = async (orderId: string, currentPaid: boolean) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, paid: !currentPaid } : o)),
    );
    await api.adminUpdateOrder(code, pin, orderId, { paid: !currentPaid });
  };

  const handleAmountGiven = async (orderId: string, raw: string) => {
    const amountGiven = raw ? Number(raw) : null;
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, amountGiven: amountGiven ?? undefined }
          : o,
      ),
    );
    await api.adminUpdateOrder(code, pin, orderId, { amountGiven });
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!window.confirm('Supprimer cette commande ?')) return;
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    await api.adminDeleteOrder(code, pin, orderId);
  };

  const handleAdminAddOrder = async () => {
    const lines = cartLines(addCart);
    if (lines.length === 0) return;
    setAdding(true);
    try {
      await api.adminPlaceOrder(
        code,
        pin,
        addName.trim() || 'Anonyme',
        lines,
        addPhone.trim() || undefined,
        addNote,
        addPaid,
      );
      setAddName('');
      setAddPhone('');
      setAddNote('');
      setAddPaid(false);
      setAddCart({});
      showToast('Commande ajoutée !');
      await reload();
    } finally {
      setAdding(false);
    }
  };

  const updateMenu = async (nextMenu: MenuItem[]) => {
    setSession((prev) => (prev ? { ...prev, menu: nextMenu } : prev));
    const updated = await api.adminUpdateSession(code, pin, { menu: nextMenu });
    setSession(updated);
  };

  const handleAddMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number(newPrice);
    if (!newName.trim() || Number.isNaN(p) || p <= 0) return;
    const spicy =
      newCat === 'jus' || newSpicy === 'none' ? undefined : newSpicy === 'spicy';
    const item: MenuItem = {
      id: `custom-${crypto.randomUUID().slice(0, 8)}`,
      category: newCat,
      name: newName.trim(),
      price: p,
      spicy,
      variantLabel:
        spicy === true
          ? 'Pimenté'
          : spicy === false
            ? 'Sans piment'
            : `${p} F`,
      available: true,
    };
    await updateMenu([...session.menu, item]);
    setNewName('');
    showToast('Article ajouté au menu');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const titleVal = (editTitle ?? session.title).trim() || session.title;
    const deadlineVal = fromTimeInputToday(
      editDeadline ?? toTimeInput(session.deadline),
    );
    const momoInfoVal = (editMomoInfo ?? session.mobileMoneyInfo ?? '').trim();
    const momoLinkVal = (editMomoLink ?? session.mobileMoneyLink ?? '').trim();

    const updated = await api.adminUpdateSession(code, pin, {
      title: titleVal,
      deadline: deadlineVal,
      mobileMoneyInfo: momoInfoVal || null,
      mobileMoneyLink: momoLinkVal || null,
      ...(editPin.trim().length >= 4 ? { newPin: editPin.trim() } : {}),
    });
    setSession(updated);
    saveMomoDefaults(momoInfoVal, momoLinkVal);
    if (editPin.trim().length >= 4) {
      onPinChanged(editPin.trim());
      setEditPin('');
    }
    showToast('Paramètres enregistrés !');
  };

  return (
    <div className="min-h-screen pb-16">
      <KioskHeader
        eyebrow={`ADMIN · ${session.code}`}
        title={session.title}
        action={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              title="Partager le lien"
              onClick={handleCopyShareLink}
              className="btn bg-feuille px-2.5 py-2 text-white text-xs"
            >
              <Share2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              title={open ? 'Clôturer' : 'Rouvrir'}
              onClick={handleToggleStatus}
              className={`btn px-2.5 py-2 text-xs ${
                open ? 'bg-white text-ink' : 'bg-piment text-white'
              }`}
            >
              {open ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            </button>
            <button
              type="button"
              title="Accueil"
              onClick={onGoHome}
              className="btn bg-white px-2.5 py-2 text-ink text-xs"
            >
              <Home className="h-4 w-4" />
            </button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          <span className="rounded-lg border-2 border-ink bg-white px-2.5 py-0.5">
            {orders.length} pers. · {stats.itemsCount} art.
          </span>
          <span className="rounded-lg border-2 border-ink bg-bissap px-2.5 py-0.5 text-white">
            Total : {formatFCFA(stats.total)}
          </span>
          {session.deadline && (
            <span className="inline-flex items-center gap-1 rounded-lg border-2 border-ink bg-white px-2.5 py-0.5">
              <Clock className="h-3.5 w-3.5" />
              {formatTime(session.deadline)}
              {open ? ` · ${formatRemaining(session.deadline, now)}` : ''}
            </span>
          )}
        </div>
      </KioskHeader>

      {toast && (
        <div className="fixed top-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border-2 border-ink bg-ink px-4 py-2 text-xs font-extrabold uppercase text-mangue shadow-hard">
          {toast}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mx-auto max-w-2xl px-4 pt-5">
        <nav className="grid grid-cols-5 gap-1.5 mb-5">
          {(
            [
              { id: 'tally', label: 'Récap', icon: ReceiptText, badge: stats.itemsCount },
              { id: 'people', label: 'Gens', icon: Users, badge: stats.unpaidCount },
              { id: 'add', label: 'Ajouter', icon: UserPlus },
              { id: 'menu', label: 'Menu', icon: SlidersHorizontal },
              { id: 'settings', label: 'Partage', icon: Settings },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`btn px-1 py-2 text-[11px] sm:text-xs uppercase ${
                  active ? 'bg-bissap text-white' : 'bg-white text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">{item.label}</span>
                {'badge' in item && item.badge !== undefined && item.badge > 0 && (
                  <span className="rounded-full border border-ink bg-mangue px-1.5 text-[10px] font-extrabold text-ink">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* TAB 1: RÉCAP VENDEUR */}
        {tab === 'tally' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="card p-8 text-center space-y-3">
                <p className="font-display text-2xl uppercase">
                  Aucune commande pour l&apos;instant
                </p>
                <p className="text-sm font-semibold text-ink-soft">
                  Partage le lien dans ton groupe WhatsApp pour recevoir les
                  commandes en direct.
                </p>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="btn bg-mangue text-ink text-xs uppercase"
                >
                  <Copy className="h-4 w-4" />
                  Copier le lien participant
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(
                        buildVendorText(session.title, orders),
                      );
                      showToast('Bon vendeur copié !');
                    }}
                    className="btn bg-mangue text-ink text-xs uppercase flex-1 sm:flex-none"
                  >
                    <Copy className="h-4 w-4" />
                    Copier pour le vendeur
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const txt = buildVendorText(session.title, orders);
                      window.open(
                        `https://wa.me/?text=${encodeURIComponent(txt)}`,
                        '_blank',
                        'noopener,noreferrer',
                      );
                    }}
                    className="btn bg-feuille text-white text-xs uppercase flex-1 sm:flex-none"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </button>
                </div>

                <article className="card p-5 space-y-5">
                  <div className="flex items-baseline justify-between border-b-2 border-dashed border-ink pb-3">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-bissap">
                        Bon de commande groupé
                      </p>
                      <h2 className="font-display text-2xl uppercase">
                        {session.title}
                      </h2>
                    </div>
                    <span className="font-display text-3xl text-bissap">
                      {formatFCFA(stats.total)}
                    </span>
                  </div>

                  {CATEGORY_ORDER.map((cat) => {
                    const items = tally.filter((t) => t.category === cat);
                    if (items.length === 0) return null;
                    const catTotal = items.reduce((s, i) => s + i.subtotal, 0);
                    return (
                      <section key={cat} className="space-y-2">
                        <div className="flex items-center justify-between border-b-2 border-ink pb-1">
                          <h3 className="font-display text-lg uppercase">
                            {CATEGORY_LABELS[cat]}
                          </h3>
                          <span className="text-xs font-extrabold text-ink-soft">
                            {formatFCFA(catTotal)}
                          </span>
                        </div>
                        <ul className="divide-y divide-line">
                          {items.map((item) => (
                            <li
                              key={item.key}
                              className="flex items-start justify-between gap-3 py-2"
                            >
                              <div className="flex items-start gap-2.5">
                                <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg border-2 border-ink bg-mangue px-1.5 font-display text-base">
                                  {item.quantity}×
                                </span>
                                <div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-sm font-extrabold">
                                      {shortLabel(item.label)}
                                    </span>
                                    {item.spicy === true && (
                                      <span className="inline-flex items-center gap-0.5 rounded border border-ink bg-piment px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                                        <Flame className="h-3 w-3" /> PIMENT
                                      </span>
                                    )}
                                    {item.spicy === false && (
                                      <span className="inline-flex items-center gap-0.5 rounded border border-ink bg-feuille px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                                        <Leaf className="h-3 w-3" /> SANS
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs font-semibold text-ink-soft">
                                    {item.buyers
                                      .map((b) =>
                                        b.quantity > 1
                                          ? `${b.name} (${b.quantity})`
                                          : b.name,
                                      )
                                      .join(', ')}
                                  </p>
                                </div>
                              </div>
                              <span className="font-display text-lg shrink-0">
                                {formatFCFA(item.subtotal)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </article>
              </>
            )}
          </div>
        )}

        {/* TAB 2: PERSONNES & PAIEMENTS */}
        {tab === 'people' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="card p-3">
                <p className="text-[11px] font-extrabold uppercase text-ink-soft">
                  Total
                </p>
                <p className="font-display text-xl">{formatFCFA(stats.total)}</p>
              </div>
              <div className="card bg-[#E1F5EC] p-3">
                <p className="text-[11px] font-extrabold uppercase text-feuille">
                  Encaissé
                </p>
                <p className="font-display text-xl text-feuille">
                  {formatFCFA(stats.paid)}
                </p>
              </div>
              <div className="card bg-[#FFE7DF] p-3">
                <p className="text-[11px] font-extrabold uppercase text-piment">
                  Reste ({stats.unpaidCount})
                </p>
                <p className="font-display text-xl text-piment">
                  {formatFCFA(stats.unpaid)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'all', label: `Tous (${orders.length})` },
                    { id: 'unpaid', label: `À payer (${stats.unpaidCount})` },
                    { id: 'paid', label: 'Payés' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={`btn px-3 py-1.5 text-xs ${
                      filter === f.id ? 'bg-ink text-white' : 'bg-white text-ink'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              {orders.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      buildPaymentsText(session.title, orders),
                    );
                    showToast('Récap paiements copié !');
                  }}
                  className="btn bg-white px-3 py-1.5 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copier
                </button>
              )}
            </div>

            <div className="space-y-3">
              {filteredOrders.map((o) => {
                const total = getOrderTotal(o.items);
                const change =
                  o.amountGiven !== undefined && o.amountGiven >= total
                    ? o.amountGiven - total
                    : null;
                return (
                  <div key={o.id} className="card p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-xl uppercase">
                          {o.personName}
                        </h3>
                        {o.whatsappPhone && (
                          <a
                            href={`https://wa.me/${o.whatsappPhone.replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-extrabold text-feuille hover:underline"
                          >
                            <Phone className="h-3 w-3" />
                            {o.whatsappPhone}
                          </a>
                        )}
                        <p className="font-display text-xl text-bissap">
                          {formatFCFA(total)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleTogglePaid(o.id, o.paid)}
                          className={`btn px-3 py-1.5 text-xs uppercase ${
                            o.paid
                              ? 'bg-feuille text-white'
                              : 'bg-mangue text-ink'
                          }`}
                        >
                          {o.paid ? 'Payé ✓' : 'Marquer payé'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Supprimer ${o.personName}`}
                          onClick={() => handleDeleteOrder(o.id)}
                          className="btn bg-white px-2.5 py-1.5 text-piment"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <ul className="border-t-2 border-line pt-2 text-xs font-bold space-y-1">
                      {o.items.map((it, idx) => (
                        <li key={idx} className="flex justify-between">
                          <span>
                            {it.quantity}× {it.label}
                          </span>
                          <span>{formatFCFA(it.unitPrice * it.quantity)}</span>
                        </li>
                      ))}
                    </ul>

                    {o.note && (
                      <p className="rounded-lg border border-ink bg-mangue-soft px-2.5 py-1 text-xs font-bold">
                        Note : {o.note}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                      <label className="flex items-center gap-2 text-xs font-bold text-ink-soft">
                        Billet :
                        <input
                          type="number"
                          min={0}
                          step={50}
                          placeholder="2000"
                          value={o.amountGiven ?? ''}
                          onChange={(e) => handleAmountGiven(o.id, e.target.value)}
                          className="w-24 rounded-lg border-2 border-ink bg-white px-2 py-1 text-xs font-extrabold text-ink"
                        />
                      </label>
                      {change !== null && (
                        <span className="rounded-lg border border-ink bg-mangue px-2.5 py-1 text-xs font-extrabold">
                          Monnaie : {formatFCFA(change)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: AJOUTER POUR QUELQU'UN */}
        {tab === 'add' && (
          <div className="space-y-4 pb-24">
            <div className="card p-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="admin-add-name" className="label">
                    Prénom de la personne
                  </label>
                  <input
                    id="admin-add-name"
                    type="text"
                    value={addName}
                    onChange={(e) => setAddName(e.target.value)}
                    placeholder="Ex: Moussa"
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="admin-add-phone" className="label">
                    WhatsApp (optionnel)
                  </label>
                  <input
                    id="admin-add-phone"
                    type="tel"
                    value={addPhone}
                    onChange={(e) => setAddPhone(e.target.value)}
                    placeholder="Ex: 07 00 00 00 00"
                    className="field"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={addNote}
                  onChange={(e) => setAddNote(e.target.value)}
                  placeholder="Note (optionnel)"
                  className="field text-sm"
                />
                <label className="flex items-center gap-2 font-extrabold text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addPaid}
                    onChange={(e) => setAddPaid(e.target.checked)}
                    className="h-5 w-5 accent-feuille"
                  />
                  Déjà payé
                </label>
              </div>
            </div>

            <MenuBoard
              menu={session.menu}
              cart={addCart}
              activeCategory={addCategory}
              onCategoryChange={setAddCategory}
              onUpdateQty={(id, d) =>
                setAddCart((prev) => {
                  const next = Math.max(0, (prev[id] ?? 0) + d);
                  if (next === 0) {
                    const c = { ...prev };
                    delete c[id];
                    return c;
                  }
                  return { ...prev, [id]: next };
                })
              }
            />

            {addSummary.count > 0 && (
              <div className="fixed bottom-0 left-0 right-0 z-30 border-t-2 border-ink bg-mangue px-4 py-3">
                <div className="mx-auto flex max-w-2xl items-center justify-between">
                  <div>
                    <p className="text-xs font-extrabold uppercase text-ink-soft">
                      {addSummary.count} article{addSummary.count > 1 ? 's' : ''}
                    </p>
                    <p className="font-display text-2xl">
                      {formatFCFA(addSummary.total)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={adding}
                    onClick={handleAdminAddOrder}
                    className="btn bg-bissap text-white uppercase"
                  >
                    {adding ? 'Ajout...' : 'Ajouter la commande'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: MENU */}
        {tab === 'menu' && (
          <div className="space-y-4">
            <form onSubmit={handleAddMenuItem} className="card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl uppercase">
                  Ajouter un article
                </h3>
                <button
                  type="button"
                  onClick={() => updateMenu(INITIAL_MENU)}
                  className="btn bg-white px-2.5 py-1 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Réinitialiser
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as MenuCategory)}
                  className="field text-sm"
                >
                  <option value="pain-sucre">Pain sucré</option>
                  <option value="pain-sale">Pain salé</option>
                  <option value="jus">Jus</option>
                </select>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nom (ex: Thon mayo)"
                  className="field text-sm sm:col-span-2"
                />
                <input
                  type="number"
                  min={50}
                  step={50}
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="field text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {newCat !== 'jus' && (
                  <div className="flex gap-1.5">
                    {(['spicy', 'mild', 'none'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setNewSpicy(m)}
                        className={`btn px-2.5 py-1 text-xs ${
                          newSpicy === m ? 'bg-ink text-white' : 'bg-white text-ink'
                        }`}
                      >
                        {m === 'spicy'
                          ? 'Pimenté'
                          : m === 'mild'
                            ? 'Sans piment'
                            : 'Neutre'}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="submit"
                  className="btn bg-bissap text-white text-xs uppercase ml-auto"
                >
                  <Plus className="h-4 w-4" />
                  Ajouter
                </button>
              </div>
            </form>

            {CATEGORY_ORDER.map((cat) => {
              const items = session.menu.filter((m) => m.category === cat);
              return (
                <section key={cat} className="card p-4 space-y-2">
                  <h3 className="font-display text-xl uppercase">
                    {CATEGORY_LABELS[cat]}
                  </h3>
                  <div className="divide-y divide-line">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateMenu(
                                session.menu.map((m) =>
                                  m.id === item.id
                                    ? { ...m, available: !m.available }
                                    : m,
                                ),
                              )
                            }
                            className={`rounded-lg border-2 border-ink px-2 py-0.5 text-[11px] font-extrabold uppercase ${
                              item.available
                                ? 'bg-feuille text-white'
                                : 'bg-line text-ink-soft line-through'
                            }`}
                          >
                            {item.available ? 'Dispo' : 'Épuisé'}
                          </button>
                          <span
                            className={`text-sm font-bold ${
                              !item.available ? 'line-through text-ink-soft' : ''
                            }`}
                          >
                            {item.name}
                            {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={50}
                            step={50}
                            value={item.price}
                            onChange={(e) => {
                              const p = Number(e.target.value);
                              if (!Number.isNaN(p) && p >= 0) {
                                updateMenu(
                                  session.menu.map((m) =>
                                    m.id === item.id ? { ...m, price: p } : m,
                                  ),
                                );
                              }
                            }}
                            className="w-20 rounded-lg border-2 border-ink px-2 py-1 text-right text-xs font-extrabold"
                          />
                          {item.id.startsWith('custom-') && (
                            <button
                              type="button"
                              onClick={() =>
                                updateMenu(
                                  session.menu.filter((m) => m.id !== item.id),
                                )
                              }
                              className="p-1 text-piment"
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
        )}

        {/* TAB 5: PARTAGE & RÉGLAGES */}
        {tab === 'settings' && (
          <div className="space-y-4">
            <section className="card p-4 space-y-3">
              <h3 className="font-display text-xl uppercase">
                Lien pour le groupe WhatsApp
              </h3>
              <div className="flex items-center gap-2 rounded-xl border-2 border-ink bg-mangue-soft px-3 py-2">
                <span className="flex-1 truncate text-xs font-extrabold">
                  {participantUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="btn bg-white px-2.5 py-1 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copier
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const msg =
                    `🍽️ *${session.title}*\n` +
                    `Passe ta commande ici (sans sondage) :\n${participantUrl}`;
                  window.open(
                    `https://wa.me/?text=${encodeURIComponent(msg)}`,
                    '_blank',
                    'noopener,noreferrer',
                  );
                }}
                className="btn w-full bg-feuille text-white text-xs uppercase"
              >
                <MessageCircle className="h-4 w-4" />
                Envoyer le lien sur WhatsApp
              </button>

              <div className="border-t border-line pt-3 space-y-1.5">
                <p className="text-[11px] font-extrabold uppercase text-ink-soft">
                  Ton lien organisateur (avec PIN) :
                </p>
                <div className="flex items-center gap-2 rounded-xl border border-ink bg-white px-3 py-1.5">
                  <span className="flex-1 truncate text-xs font-bold text-ink-soft">
                    {adminUrl}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(adminUrl);
                      showToast('Lien organisateur copié !');
                    }}
                    className="btn bg-mangue px-2.5 py-1 text-xs"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copier
                  </button>
                </div>
              </div>
            </section>

            <form onSubmit={handleSaveSettings} className="card p-4 space-y-3">
              <h3 className="font-display text-xl uppercase">
                Paramètres de la session
              </h3>
              <div>
                <label className="label">Nom de la session</label>
                <input
                  type="text"
                  value={editTitle ?? session.title}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="field text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Heure limite (aujourd&apos;hui)</label>
                  <input
                    type="time"
                    value={editDeadline ?? toTimeInput(session.deadline)}
                    onChange={(e) => setEditDeadline(e.target.value)}
                    className="field text-sm"
                  />
                </div>
                <div>
                  <label className="label">Nouveau PIN (optionnel)</label>
                  <input
                    type="text"
                    value={editPin}
                    onChange={(e) => setEditPin(e.target.value)}
                    placeholder="Laisser vide pour garder"
                    className="field text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="label">Numéro / Infos Mobile Money</label>
                <input
                  type="text"
                  value={editMomoInfo ?? session.mobileMoneyInfo ?? ''}
                  onChange={(e) => setEditMomoInfo(e.target.value)}
                  placeholder="Wave : 07 00 00 00 00 · MTN : 05..."
                  className="field text-sm"
                />
              </div>
              <div>
                <label className="label">Lien Wave / Mobile Money (optionnel)</label>
                <input
                  type="url"
                  value={editMomoLink ?? session.mobileMoneyLink ?? ''}
                  onChange={(e) => setEditMomoLink(e.target.value)}
                  placeholder="https://pay.wave.com/..."
                  className="field text-sm"
                />
              </div>
              <div className="flex flex-wrap justify-between gap-2 pt-2">
                {orders.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (window.confirm('Vider toutes les commandes ?')) {
                        await api.adminClearOrders(code, pin);
                        setOrders([]);
                        showToast('Commandes vidées');
                      }
                    }}
                    className="btn bg-white text-piment text-xs"
                  >
                    Vider les commandes
                  </button>
                )}
                <button
                  type="submit"
                  className="btn bg-bissap text-white text-xs uppercase ml-auto"
                >
                  <Save className="h-4 w-4" />
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
