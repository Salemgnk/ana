import { useRef, useState } from 'react';
import {
  Home,
  Lock,
  LockOpen,
  ReceiptText,
  Settings,
  Share2,
  SlidersHorizontal,
  UserPlus,
  Users,
} from 'lucide-react';
import { isSessionOpen, useNow } from '../../hooks/useNow';
import { useOrganizer } from '../../hooks/useSession';
import { api, errorMessage } from '../../lib/api';
import type { PersonOrder } from '../../types';
import { formatFCFA, getOrderTotal } from '../../utils/share';
import { KioskHeader } from '../KioskHeader';
import { Notice } from '../ui/Notice';
import { SessionBadges } from '../ui/SessionBadges';
import { StatusPage } from '../ui/StatusPage';
import { AddTab } from './AddTab';
import type { OrganizerTabProps } from './context';
import { MenuTab } from './MenuTab';
import { PeopleTab } from './PeopleTab';
import { SettingsTab } from './SettingsTab';
import { TallyTab } from './TallyTab';

const TABS = [
  { id: 'tally', label: 'Bon', icon: ReceiptText },
  { id: 'people', label: 'Gens', icon: Users },
  { id: 'add', label: 'Ajouter', icon: UserPlus },
  { id: 'menu', label: 'Menu', icon: SlidersHorizontal },
  { id: 'settings', label: 'Réglages', icon: Settings },
] as const;
type TabId = (typeof TABS)[number]['id'];

/** PIN prérempli par les premières versions : tout le groupe peut le deviner. */
const OLD_DEFAULT_PIN = '1234';

interface OrganizerViewProps {
  code: string;
  pin: string;
  onPinChanged: (pin: string, title: string) => void;
  onPinRejected: (pin: string) => void;
  onGoHome: () => void;
}

export function OrganizerView({
  code,
  pin,
  onPinChanged,
  onPinRejected,
  onGoHome,
}: OrganizerViewProps) {
  const { session, orders, setOrders, setSession, error, reload } = useOrganizer(
    code,
    pin,
    onPinRejected,
  );
  const now = useNow();
  const [tab, setTab] = useState<TabId>('tally');
  const [toast, setToast] = useState<{ text: string; failed: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const showToast = (text: string, failed = false) => {
    clearTimeout(toastTimer.current);
    setToast({ text, failed });
    toastTimer.current = setTimeout(() => setToast(null), failed ? 5000 : 2500);
  };

  if (!session) {
    return error ? (
      <StatusPage
        title="Ça n'a pas marché"
        message={error}
        actions={
          <>
            <button type="button" onClick={onGoHome} className="btn bg-white">
              Accueil
            </button>
            <button type="button" onClick={() => void reload()} className="btn bg-mangue">
              Réessayer
            </button>
          </>
        }
      />
    ) : (
      <StatusPage title="Un instant" message="On récupère les commandes…" />
    );
  }

  const attempt = async (action: () => Promise<unknown>, success?: string) => {
    try {
      await action();
      if (success) showToast(success);
      return true;
    } catch (err) {
      showToast(`Pas enregistré. ${errorMessage(err)}`, true);
      return false;
    }
  };

  const run: OrganizerTabProps['run'] = async (action, success) => {
    const ok = await attempt(action, success);
    await reload();
    return ok;
  };

  const patchSession: OrganizerTabProps['patchSession'] = async (patch, success) => {
    if (patch.menu) setSession({ ...session, menu: patch.menu });
    const ok = await attempt(async () => {
      setSession(await api.adminUpdateSession(code, pin, patch));
      if (patch.newPin) onPinChanged(patch.newPin, patch.title ?? session.title);
    }, success);
    if (!ok) await reload(); // annule l'affichage anticipé du menu
    return ok;
  };

  const copy: OrganizerTabProps['copy'] = async (text, success) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(success);
    } catch {
      showToast('Copie impossible sur ce navigateur.', true);
    }
  };

  const patchOrder = (order: PersonOrder, patch: Partial<PersonOrder>) =>
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, ...patch } : o)));

  const handleTogglePaid = (order: PersonOrder) => {
    patchOrder(order, { paid: !order.paid });
    void run(() => api.adminUpdateOrder(code, pin, order.id, { paid: !order.paid }));
  };

  const handleAmountGiven = (order: PersonOrder, amountGiven: number | null) => {
    patchOrder(order, { amountGiven: amountGiven ?? undefined });
    void run(() => api.adminUpdateOrder(code, pin, order.id, { amountGiven }));
  };

  const handleDelete = (order: PersonOrder) => {
    if (!window.confirm(`Supprimer la commande de ${order.personName} ?`)) return;
    void run(() => api.adminDeleteOrder(code, pin, order.id), 'Commande supprimée');
  };

  const open = isSessionOpen(session, now);
  const participantUrl = `${window.location.origin}${window.location.pathname}?s=${session.code}`;
  const copyLink = () => void copy(participantUrl, 'Lien du groupe copié');
  const total = orders.reduce((sum, o) => sum + getOrderTotal(o.items), 0);
  const unpaidCount = orders.filter((o) => !o.paid).length;

  const toggleOpen = () => {
    if (open) return void patchSession({ status: 'closed' }, 'Commandes clôturées');
    // Une heure limite dépassée refermerait aussitôt la session.
    const expired = session.deadline !== undefined && session.deadline <= now;
    void patchSession(
      { status: 'open', ...(expired ? { deadline: null } : {}) },
      'Commandes rouvertes',
    );
  };

  const tabProps: OrganizerTabProps = { session, orders, run, copy, patchSession };

  return (
    <div className="min-h-dvh pb-16">
      <KioskHeader
        eyebrow="Espace organisateur"
        title={session.title}
        action={
          <button type="button" aria-label="Accueil" onClick={onGoHome} className="btn bg-white px-3">
            <Home className="h-5 w-5" />
          </button>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <SessionBadges session={session} open={open} now={now} />
          <span className="badge bg-white">
            {orders.length} commande{orders.length > 1 ? 's' : ''} · {formatFCFA(total)}
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={copyLink} className="btn bg-bissap text-white">
            <Share2 className="h-4 w-4" aria-hidden="true" />
            Copier le lien
          </button>
          <button type="button" onClick={toggleOpen} className="btn bg-white">
            {open ? (
              <Lock className="h-4 w-4" aria-hidden="true" />
            ) : (
              <LockOpen className="h-4 w-4" aria-hidden="true" />
            )}
            {open ? 'Clôturer' : 'Rouvrir'}
          </button>
        </div>
      </KioskHeader>

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-5 z-50 flex justify-center px-4"
      >
        {toast && (
          <p
            className={`rounded-xl border-2 border-ink px-4 py-2.5 text-sm font-bold shadow-hard ${
              toast.failed ? 'bg-piment text-white' : 'bg-ink text-mangue'
            }`}
          >
            {toast.text}
          </p>
        )}
      </div>

      <div className="mx-auto max-w-2xl space-y-5 px-4 pt-8">
        {error && <Notice>{error}</Notice>}
        {pin === OLD_DEFAULT_PIN && (
          <Notice>
            <p>
              Ton PIN est encore 1234 : n&apos;importe qui dans le groupe peut le deviner et voir
              les numéros.
            </p>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className="btn mt-3 bg-white text-ink"
            >
              Changer le PIN
            </button>
          </Notice>
        )}

        <nav aria-label="Sections" className="grid grid-cols-5 gap-1.5">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => setTab(id)}
              className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border-2 border-ink text-xs font-bold ${
                tab === id ? 'bg-ink text-white' : 'bg-white'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {label}
              {id === 'people' && unpaidCount > 0 && (
                <span className="absolute -top-2 -right-1 min-w-5 rounded-full border-2 border-ink bg-mangue px-1 text-center text-xs text-ink">
                  {unpaidCount}
                  <span className="sr-only"> à payer</span>
                </span>
              )}
            </button>
          ))}
        </nav>

        <main>
          {tab === 'tally' && <TallyTab {...tabProps} onCopyLink={copyLink} />}
          {tab === 'people' && (
            <PeopleTab
              {...tabProps}
              onTogglePaid={handleTogglePaid}
              onAmountGiven={handleAmountGiven}
              onDelete={handleDelete}
            />
          )}
          {tab === 'add' && <AddTab {...tabProps} pin={pin} />}
          {tab === 'menu' && <MenuTab {...tabProps} />}
          {tab === 'settings' && (
            <SettingsTab {...tabProps} pin={pin} participantUrl={participantUrl} />
          )}
        </main>
      </div>
    </div>
  );
}
