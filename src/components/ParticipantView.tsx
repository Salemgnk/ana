import { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  KeyRound,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  getLocalProfiles,
  getSavedName,
  saveName,
  type LocalProfile,
} from '../lib/local';
import { useParticipant } from '../hooks/useSession';
import { formatRemaining, formatTime, isSessionOpen, useNow } from '../hooks/useNow';
import type { Cart, MenuCategory } from '../types';
import { cartLines, cartSummary, formatFCFA, getOrderTotal } from '../utils/share';
import { KioskHeader } from './KioskHeader';
import { MenuBoard } from './MenuBoard';

interface ParticipantViewProps {
  code: string;
  clientToken: string;
  onSwitchPerson: () => void;
  onSelectProfile: (profile: LocalProfile) => void;
  onUnlockOrganizer: (pin: string) => Promise<boolean>;
  onGoHome: () => void;
}

export function ParticipantView({
  code,
  clientToken,
  onSwitchPerson,
  onSelectProfile,
  onUnlockOrganizer,
  onGoHome,
}: ParticipantViewProps) {
  const { session, myOrders, loading, error, reload } = useParticipant(
    code,
    clientToken,
  );
  const now = useNow();

  const [personName, setPersonName] = useState(getSavedName);
  const [profiles, setProfiles] = useState<LocalProfile[]>(getLocalProfiles);
  const [note, setNote] = useState('');
  const [cart, setCart] = useState<Cart>({});
  const [activeCategory, setActiveCategory] = useState<MenuCategory>('pain-sucre');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [justOrdered, setJustOrdered] = useState(false);
  const [copiedMomo, setCopiedMomo] = useState(false);

  // PIN modal
  const [showPin, setShowPin] = useState(false);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [checkingPin, setCheckingPin] = useState(false);

  const updateQty = (id: string, delta: number) => {
    setCart((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  const handleOrder = async () => {
    if (!session) return;
    const lines = cartLines(cart);
    if (lines.length === 0) return;
    if (!personName.trim()) {
      setActionError('Indique ton prénom avant de commander.');
      return;
    }

    setSubmitting(true);
    setActionError(null);
    try {
      saveName(personName);
      setProfiles(getLocalProfiles());
      await api.placeOrder(code, clientToken, personName.trim(), lines, note);
      setCart({});
      setNote('');
      setJustOrdered(true);
      setTimeout(() => setJustOrdered(false), 3000);
      await reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur lors de l’envoi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (orderId: string) => {
    if (!window.confirm('Annuler ta commande ?')) return;
    try {
      await api.cancelMyOrder(code, clientToken, orderId);
      await reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Annulation impossible.');
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckingPin(true);
    setPinError('');
    const ok = await onUnlockOrganizer(pin.trim());
    setCheckingPin(false);
    if (!ok) {
      setPinError('Code PIN incorrect.');
    } else {
      setShowPin(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen">
        <KioskHeader eyebrow="ANA KIOSQUE" title="Chargement..." />
        <p className="mx-auto max-w-2xl px-4 py-12 text-center font-bold text-ink-soft">
          Récupération du menu en cours...
        </p>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen">
        <KioskHeader eyebrow="ANA KIOSQUE" title="Session introuvable" />
        <div className="mx-auto max-w-md px-4 py-10">
          <div className="card p-6 text-center space-y-4">
            <p className="font-bold text-piment">
              {error || `Aucune session avec le code « ${code} ».`}
            </p>
            <button type="button" onClick={onGoHome} className="btn bg-mangue text-ink">
              Retour à l&apos;accueil
            </button>
          </div>
        </div>
      </div>
    );
  }

  const open = isSessionOpen(session, now);
  const summary = cartSummary(session.menu, cart);
  const hasMomo = Boolean(session.mobileMoneyInfo || session.mobileMoneyLink);
  const selectedMenuItems = session.menu.filter((m) => (cart[m.id] ?? 0) > 0);
  const otherProfiles = profiles.filter((p) => p.token !== clientToken);

  return (
    <div className="min-h-screen pb-44">
      <KioskHeader
        eyebrow={`SESSION ${session.code}`}
        title={session.title}
        action={
          <button
            type="button"
            onClick={() => {
              setPin('');
              setPinError('');
              setShowPin(true);
            }}
            className="btn bg-white px-3 py-2 text-xs uppercase text-ink"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Admin
          </button>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-lg border-2 border-ink px-2.5 py-0.5 text-xs font-extrabold uppercase ${
              open ? 'bg-feuille text-white' : 'bg-piment text-white'
            }`}
          >
            {open ? 'Ouvert' : 'Clôturé'}
          </span>
          {session.deadline && (
            <span className="inline-flex items-center gap-1 rounded-lg border-2 border-ink bg-white px-2.5 py-0.5 text-xs font-extrabold text-ink">
              <Clock className="h-3.5 w-3.5" />
              {formatTime(session.deadline)}
              {open ? ` · ${formatRemaining(session.deadline, now)}` : ''}
            </span>
          )}
        </div>
      </KioskHeader>

      <main className="mx-auto max-w-2xl px-4 pt-5 space-y-5">
        {!open && (
          <div className="card bg-[#FFE7DF] p-4 text-sm font-extrabold text-piment">
            Les commandes sont clôturées pour cette session.
          </div>
        )}

        {justOrdered && (
          <div className="card bg-[#E1F5EC] p-4 text-sm font-extrabold text-feuille">
            Commande enregistrée ! Elle est transmise en direct à l&apos;organisateur.
          </div>
        )}

        {actionError && (
          <div className="card bg-[#FFE7DF] p-3 text-sm font-extrabold text-piment">
            {actionError}
          </div>
        )}

        {/* Ma commande (isolée par clientToken) */}
        {myOrders.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl uppercase">Ma commande</h2>
              <span className="text-xs font-bold text-ink-soft">
                Espace privé · visible par toi &amp; l&apos;organisateur
              </span>
            </div>

            {myOrders.map((order) => {
              const total = getOrderTotal(order.items);
              return (
                <div key={order.id} className="card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-xl uppercase">
                          {order.personName}
                        </span>
                        <span
                          className={`rounded-md border border-ink px-2 py-0.5 text-[11px] font-extrabold uppercase ${
                            order.paid
                              ? 'bg-feuille text-white'
                              : 'bg-mangue text-ink'
                          }`}
                        >
                          {order.paid ? 'Payé' : 'À payer'}
                        </span>
                      </div>
                      <p className="font-display text-2xl text-bissap">
                        {formatFCFA(total)}
                      </p>
                    </div>

                    {open && !order.paid && (
                      <button
                        type="button"
                        onClick={() => handleCancel(order.id)}
                        className="btn bg-white px-2.5 py-1.5 text-xs text-piment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Annuler
                      </button>
                    )}
                  </div>

                  <ul className="divide-y divide-line border-t-2 border-ink pt-2 text-sm font-bold">
                    {order.items.map((it, idx) => (
                      <li
                        key={`${it.menuItemId}-${idx}`}
                        className="flex justify-between py-1.5"
                      >
                        <span>
                          {it.quantity}× {it.label}
                        </span>
                        <span>{formatFCFA(it.unitPrice * it.quantity)}</span>
                      </li>
                    ))}
                  </ul>

                  {order.note && (
                    <p className="rounded-lg border border-ink bg-mangue-soft px-3 py-1.5 text-xs font-bold">
                      Note : {order.note}
                    </p>
                  )}

                  {!order.paid && hasMomo && (
                    <div className="rounded-xl border-2 border-ink bg-[#E1F5EC] p-3 space-y-2">
                      <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-feuille">
                        <Smartphone className="h-4 w-4" />
                        Payer par Mobile Money ou espèces
                      </p>
                      {session.mobileMoneyInfo && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink bg-white px-3 py-2">
                          <span className="text-xs font-extrabold">
                            {session.mobileMoneyInfo}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await navigator.clipboard.writeText(
                                session.mobileMoneyInfo!,
                              );
                              setCopiedMomo(true);
                              setTimeout(() => setCopiedMomo(false), 2000);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-ink bg-mangue px-2 py-0.5 text-[11px] font-extrabold"
                          >
                            {copiedMomo ? (
                              <>
                                <Check className="h-3 w-3" /> Copié
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Copier
                              </>
                            )}
                          </button>
                        </div>
                      )}
                      {session.mobileMoneyLink && (
                        <a
                          href={session.mobileMoneyLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn w-full bg-feuille text-white text-xs uppercase"
                        >
                          <ExternalLink className="h-4 w-4" />
                          Payer {formatFCFA(total)} via le lien
                        </a>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {/* Identité & Séparation utilisateur */}
        <section className="card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink/20 bg-mangue-soft px-3 py-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-ink">
              <ShieldCheck className="h-4 w-4 text-feuille shrink-0" />
              {personName.trim()
                ? `Connecté : ${personName.trim()} (espace isolé)`
                : 'Un seul lien pour le groupe · chacun a son espace privé'}
            </span>
            <button
              type="button"
              onClick={() => {
                onSwitchPerson();
                setPersonName('');
                setCart({});
                setNote('');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-ink bg-white px-2.5 py-1 text-[11px] font-extrabold text-ink hover:bg-mangue"
            >
              <UserPlus className="h-3 w-3" />
              Autre personne
            </button>
          </div>

          {otherProfiles.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-extrabold uppercase text-ink-soft">
                Profils sur ce tel :
              </span>
              {otherProfiles.map((p) => (
                <button
                  key={p.token}
                  type="button"
                  onClick={() => {
                    onSelectProfile(p);
                    setPersonName(p.name);
                    setCart({});
                    setNote('');
                  }}
                  className="rounded-lg border border-ink bg-white px-2.5 py-0.5 text-xs font-extrabold hover:bg-mangue-soft"
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}

          <div>
            <label htmlFor="participant-name" className="label">
              Ton prénom
            </label>
            <input
              id="participant-name"
              type="text"
              value={personName}
              onChange={(e) => {
                setPersonName(e.target.value);
                setActionError(null);
              }}
              placeholder="Ex: Amina, Kofi..."
              className="field"
            />
          </div>
          {summary.count > 0 && (
            <div>
              <label htmlFor="participant-note" className="label">
                Précision (optionnel)
              </label>
              <input
                id="participant-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ex: bien chaud, peu de mayo..."
                className="field text-sm"
              />
            </div>
          )}
        </section>

        {/* Menu */}
        <MenuBoard
          menu={session.menu}
          cart={cart}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          onUpdateQty={updateQty}
          disabled={!open || submitting}
        />
      </main>

      {/* Sticky Bottom Cart + Aperçu rapide */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t-2 border-ink bg-mangue px-4 py-3">
        <div className="mx-auto max-w-2xl space-y-2">
          {selectedMenuItems.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {selectedMenuItems.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-ink bg-white px-2 py-0.5 text-[11px] font-extrabold"
                >
                  {cart[item.id]}× {item.name}
                  {item.variantLabel ? ` (${item.variantLabel})` : ''}
                  <button
                    type="button"
                    aria-label={`Retirer ${item.name}`}
                    onClick={() => updateQty(item.id, -(cart[item.id] ?? 0))}
                    className="text-piment hover:text-ink"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-ink bg-white">
                <ShoppingBag className="h-5 w-5 text-bissap" />
              </div>
              <div>
                <p className="text-[11px] font-extrabold uppercase text-ink-soft">
                  {summary.count} article{summary.count > 1 ? 's' : ''}
                </p>
                <p className="font-display text-2xl leading-none text-ink">
                  {formatFCFA(summary.total)}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!open || summary.count === 0 || submitting}
              onClick={handleOrder}
              className="btn bg-bissap text-white uppercase px-5 py-3"
            >
              {submitting
                ? 'Envoi...'
                : open
                  ? 'Valider ma commande'
                  : 'Clôturé'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal PIN Organisateur */}
      {showPin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handlePinSubmit} className="card w-full max-w-xs p-5 space-y-3">
            <h2 className="font-display text-2xl uppercase">Accès Organisateur</h2>
            <p className="text-xs font-semibold text-ink-soft">
              Entre le code PIN de cette session pour voir le récapitulatif et
              gérer les paiements.
            </p>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setPinError('');
              }}
              placeholder="Code PIN"
              className="field text-center font-display text-2xl tracking-widest"
            />
            {pinError && (
              <p className="text-xs font-extrabold text-piment">{pinError}</p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowPin(false)}
                className="btn bg-white text-xs"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={checkingPin || !pin.trim()}
                className="btn bg-bissap text-white text-xs uppercase"
              >
                {checkingPin ? '...' : 'Ouvrir'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
