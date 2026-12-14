import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Phone,
  Plus,
  ShoppingBag,
  Smartphone,
  User,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { useParticipant } from '../hooks/useSession';
import { formatRemaining, formatTime, isSessionOpen, useNow } from '../hooks/useNow';
import type { Cart, MenuCategory, PersonOrder } from '../types';
import { cartLines, cartSummary, formatFCFA, getOrderTotal } from '../utils/share';
import { KioskHeader } from './KioskHeader';
import { MenuBoard } from './MenuBoard';

interface ParticipantViewProps {
  code: string;
  onGoHome: () => void;
}

type Step = 'identity' | 'menu' | 'confirmed';

export function ParticipantView({ code, onGoHome }: ParticipantViewProps) {
  const { session, loading, error } = useParticipant(code);
  const now = useNow();

  const [step, setStep] = useState<Step>('identity');
  const [personName, setPersonName] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [note, setNote] = useState('');
  const [cart, setCart] = useState<Cart>({});
  const [activeCategory, setActiveCategory] = useState<MenuCategory>('pain-sucre');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<PersonOrder | null>(null);
  const [copiedMomo, setCopiedMomo] = useState(false);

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

  const handleContinueToMenu = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = personName.trim();
    const digits = whatsappPhone.replace(/\D/g, '');
    if (!cleanName) {
      setActionError('Indique ton nom ou prénom.');
      return;
    }
    if (digits.length < 8) {
      setActionError('Indique un numéro WhatsApp valide (au moins 8 chiffres).');
      return;
    }
    setActionError(null);
    setStep('menu');
  };

  const handleOrder = async () => {
    if (!session) return;
    const lines = cartLines(cart);
    if (lines.length === 0) return;

    setSubmitting(true);
    setActionError(null);
    try {
      const created = await api.placeOrder(
        code,
        personName.trim(),
        whatsappPhone.trim(),
        lines,
        note,
      );
      setConfirmedOrder(created);
      setCart({});
      setNote('');
      setStep('confirmed');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur lors de l’envoi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNewOrder = () => {
    setPersonName('');
    setWhatsappPhone('');
    setNote('');
    setCart({});
    setConfirmedOrder(null);
    setActionError(null);
    setStep('identity');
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

  return (
    <div className={`min-h-screen ${step === 'menu' ? 'pb-44' : 'pb-16'}`}>
      <KioskHeader eyebrow={`SESSION ${session.code}`} title={session.title}>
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

      <main className="mx-auto max-w-2xl px-4 pt-6 space-y-5">
        {!open && (
          <div className="card bg-[#FFE7DF] p-4 text-sm font-extrabold text-piment">
            Les commandes sont clôturées pour cette session.
          </div>
        )}

        {actionError && (
          <div className="card bg-[#FFE7DF] p-3 text-sm font-extrabold text-piment">
            {actionError}
          </div>
        )}

        {/* ÉTAPE 1 : IDENTIFICATION (Nom + Numéro WhatsApp) */}
        {step === 'identity' && (
          <form onSubmit={handleContinueToMenu} className="card p-5 space-y-4">
            <div className="space-y-1">
              <span className="inline-block rounded-md border border-ink bg-mangue-soft px-2 py-0.5 text-[11px] font-extrabold uppercase text-ink">
                Étape 1 / 2
              </span>
              <h2 className="font-display text-2xl uppercase">
                Qui passe commande ?
              </h2>
              <p className="text-xs font-semibold text-ink-soft">
                Entre ton nom et ton numéro WhatsApp pour accéder au menu.
                Chacun passe sa propre commande séparément.
              </p>
            </div>

            <div>
              <label htmlFor="participant-name" className="label">
                <User className="inline h-3.5 w-3.5 mr-1" />
                Nom ou Prénom
              </label>
              <input
                id="participant-name"
                type="text"
                autoComplete="name"
                value={personName}
                onChange={(e) => {
                  setPersonName(e.target.value);
                  setActionError(null);
                }}
                placeholder="Ex: Amina, Kofi..."
                className="field"
              />
            </div>

            <div>
              <label htmlFor="participant-phone" className="label">
                <Phone className="inline h-3.5 w-3.5 mr-1" />
                Numéro WhatsApp
              </label>
              <input
                id="participant-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={whatsappPhone}
                onChange={(e) => {
                  setWhatsappPhone(e.target.value);
                  setActionError(null);
                }}
                placeholder="Ex: 07 00 00 00 00 ou +229..."
                className="field"
              />
            </div>

            <button
              type="submit"
              disabled={!open}
              className="btn w-full bg-bissap text-white uppercase py-3.5 text-base"
            >
              {open ? (
                <>
                  Voir le menu &amp; choisir
                  <ArrowRight className="h-5 w-5" />
                </>
              ) : (
                'Commandes clôturées'
              )}
            </button>
          </form>
        )}

        {/* ÉTAPE 2 : MENU */}
        {step === 'menu' && (
          <>
            <section className="card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-extrabold uppercase text-ink-soft">
                    Étape 2 / 2 · Commande pour
                  </p>
                  <p className="font-display text-xl uppercase text-ink">
                    {personName.trim()}{' '}
                    <span className="font-sans text-sm font-bold text-bissap">
                      · {whatsappPhone.trim()}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('identity')}
                  className="btn bg-white px-3 py-1.5 text-xs"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Modifier
                </button>
              </div>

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
            </section>

            <MenuBoard
              menu={session.menu}
              cart={cart}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              onUpdateQty={updateQty}
              disabled={!open || submitting}
            />
          </>
        )}

        {/* ÉTAPE 3 : CONFIRMATION (ticket local uniquement) */}
        {step === 'confirmed' && confirmedOrder && (
          <section className="space-y-4">
            <div className="card bg-[#E1F5EC] p-5 space-y-2">
              <div className="flex items-center gap-2 text-feuille">
                <CheckCircle2 className="h-6 w-6 shrink-0" />
                <h2 className="font-display text-2xl uppercase">
                  Commande enregistrée !
                </h2>
              </div>
              <p className="text-sm font-bold text-ink">
                Merci <strong>{confirmedOrder.personName}</strong> (
                {confirmedOrder.whatsappPhone}). Ta commande a bien été envoyée
                à l&apos;organisateur.
              </p>
            </div>

            <div className="card p-5 space-y-3">
              <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
                <span className="font-display text-xl uppercase">
                  Récapitulatif
                </span>
                <span className="font-display text-2xl text-bissap">
                  {formatFCFA(getOrderTotal(confirmedOrder.items))}
                </span>
              </div>

              <ul className="divide-y divide-line text-sm font-bold">
                {confirmedOrder.items.map((it, idx) => (
                  <li
                    key={`${it.menuItemId}-${idx}`}
                    className="flex justify-between py-2"
                  >
                    <span>
                      {it.quantity}× {it.label}
                    </span>
                    <span>{formatFCFA(it.unitPrice * it.quantity)}</span>
                  </li>
                ))}
              </ul>

              {confirmedOrder.note && (
                <p className="rounded-lg border border-ink bg-mangue-soft px-3 py-1.5 text-xs font-bold">
                  Note : {confirmedOrder.note}
                </p>
              )}

              {hasMomo && (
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
                      Payer {formatFCFA(getOrderTotal(confirmedOrder.items))} via le lien
                    </a>
                  )}
                </div>
              )}
            </div>

            {open && (
              <button
                type="button"
                onClick={handleNewOrder}
                className="btn w-full bg-mangue text-ink uppercase py-3"
              >
                <Plus className="h-4 w-4" />
                Passer une commande pour quelqu&apos;un d&apos;autre
              </button>
            )}
          </section>
        )}
      </main>

      {/* Sticky Bottom Cart (uniquement à l'étape menu) */}
      {step === 'menu' && (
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
      )}
    </div>
  );
}
