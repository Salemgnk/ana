import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  FolderPlus,
  KeyRound,
  Lock,
  LockOpen,
  ReceiptText,
  Settings,
  Share2,
  SlidersHorizontal,
  Trash,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { MenuManager } from './components/MenuManager';
import { MyTicket } from './components/MyTicket';
import { OrderBuilder } from './components/OrderBuilder';
import { PeopleOrders } from './components/PeopleOrders';
import { SessionSettings } from './components/SessionSettings';
import { VendorTally } from './components/VendorTally';
import { useOrderStore } from './store/useOrderStore';
import { formatFCFA, getOrderTotal } from './utils/share';

type TabId = 'order' | 'tally' | 'people' | 'menu' | 'settings';

const STORAGE_KEY_UNLOCKED = 'ana_unlocked_sessions_v1';

function loadUnlockedIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_UNLOCKED);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function formatCountdown(deadlineMs: number, nowMs: number): string {
  const diff = deadlineMs - nowMs;
  if (diff <= 0) return 'Clôturée';
  const totalMin = Math.ceil(diff / 60000);
  if (totalMin < 60) return `encore ${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `encore ${h}h${m > 0 ? String(m).padStart(2, '0') : ''}`;
}

export function App() {
  const {
    clientToken,
    menu,
    sessions,
    activeSession,
    recentNames,
    loading,
    syncError,
    isSupabaseConfigured,
    setActiveSessionId,
    addOrder,
    updateOrder,
    deleteOrder,
    togglePaid,
    createNewSession,
    updateSessionSettings,
    toggleSessionStatus,
    clearCurrentSessionOrders,
    toggleMenuItemAvailability,
    updateMenuItemPrice,
    addMenuItem,
    deleteMenuItem,
    resetMenuToDefault,
  } = useOrderStore();

  const [activeTab, setActiveTab] = useState<TabId>('order');
  const [importToast, setImportToast] = useState<string | null>(null);
  const [showNewSessionInput, setShowNewSessionInput] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Organizer PIN unlock state
  const [unlockedIds, setUnlockedIds] = useState<string[]>(loadUnlockedIds);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Tick every 30s for deadline countdown
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Determine if this browser is Organizer for activeSession
  // If user arrived via ?s=CODE without creating it locally, require PIN unless unlocked
  const isSharedParticipantUrl = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get('s'));
  }, []);

  const isOrganizer = useMemo(() => {
    if (!activeSession) return false;
    const params = new URLSearchParams(window.location.search);
    const adminParam = params.get('admin');
    if (adminParam && adminParam === activeSession.adminPin) return true;
    if (!isSharedParticipantUrl && !isSupabaseConfigured) return true;
    return unlockedIds.includes(activeSession.id);
  }, [activeSession, isSharedParticipantUrl, isSupabaseConfigured, unlockedIds]);

  const currentTab: TabId = isOrganizer ? activeTab : 'order';

  const unlockSession = (sessionId: string) => {
    setUnlockedIds((prev) => {
      if (prev.includes(sessionId)) return prev;
      const next = [...prev, sessionId];
      localStorage.setItem(STORAGE_KEY_UNLOCKED, JSON.stringify(next));
      return next;
    });
  };

  const deadlinePassed = Boolean(
    activeSession?.deadline && nowMs > activeSession.deadline,
  );
  const isSessionClosed =
    activeSession?.status === 'closed' || deadlinePassed;

  const myOrders = useMemo(() => {
    if (!activeSession) return [];
    return activeSession.orders.filter((o) => o.clientToken === clientToken);
  }, [activeSession, clientToken]);

  const sessionStats = useMemo(() => {
    if (!activeSession) {
      return { peopleCount: 0, itemCount: 0, total: 0, unpaidCount: 0 };
    }
    let itemCount = 0;
    let total = 0;
    let unpaidCount = 0;
    for (const order of activeSession.orders) {
      total += getOrderTotal(order.items);
      if (!order.paid) unpaidCount += 1;
      for (const item of order.items) {
        itemCount += item.quantity;
      }
    }
    return {
      peopleCount: activeSession.orders.length,
      itemCount,
      total,
      unpaidCount,
    };
  }, [activeSession]);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await createNewSession({ title: newSessionTitle });
    if (created) {
      unlockSession(created.id);
      setActiveTab('settings');
    }
    setNewSessionTitle('');
    setShowNewSessionInput(false);
  };

  const handleImportSuccess = (name: string) => {
    setImportToast(`Commande de ${name} importée !`);
    setTimeout(() => setImportToast(null), 2500);
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;
    if (pinInput.trim() === activeSession.adminPin) {
      unlockSession(activeSession.id);
      setShowPinModal(false);
      setPinInput('');
      setPinError('');
    } else {
      setPinError('Code PIN incorrect.');
    }
  };

  const handleCopyShareLink = async () => {
    if (!activeSession) return;
    const url = `${window.location.origin}${window.location.pathname}?s=${activeSession.code}`;
    await navigator.clipboard.writeText(url);
    setImportToast('Lien participant copié !');
    setTimeout(() => setImportToast(null), 2200);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#9E1B43] font-display text-lg font-extrabold text-white animate-pulse">
            ANA
          </div>
          <p className="text-sm font-medium text-[#6E6259]">
            Chargement de la session...
          </p>
        </div>
      </div>
    );
  }

  if (!activeSession) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
        <div className="max-w-sm rounded-2xl border border-[#E5DDD0] bg-white p-6 text-center space-y-3">
          <h1 className="font-display text-lg font-bold text-[#1C1613]">
            Session introuvable
          </h1>
          <p className="text-sm text-[#6E6259]">
            {syncError || "Cette session n'existe pas ou a été supprimée."}
          </p>
          <button
            type="button"
            onClick={() => {
              window.location.href = window.location.pathname;
            }}
            className="rounded-xl bg-[#9E1B43] px-4 py-2 text-xs font-bold text-white"
          >
            Retour à l&apos;accueil
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1613]">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[#E5DDD0] bg-[#FAF7F2]/95 backdrop-blur-md">
        <div className="mx-auto max-w-4xl px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#9E1B43] font-display text-lg font-extrabold tracking-tight text-white shadow-xs">
                ANA
              </div>
              <div>
                <h1 className="font-display text-base font-extrabold leading-tight text-[#1C1613]">
                  {activeSession.title}
                </h1>
                {isOrganizer ? (
                  <p className="text-xs text-[#6E6259]">
                    {sessionStats.peopleCount} pers. · {sessionStats.itemCount}{' '}
                    article{sessionStats.itemCount > 1 ? 's' : ''} ·{' '}
                    <span className="font-mono-num font-bold text-[#9E1B43]">
                      {formatFCFA(sessionStats.total)}
                    </span>
                  </p>
                ) : (
                  <p className="text-xs text-[#6E6259]">
                    Code <span className="font-mono-num font-bold">{activeSession.code}</span>
                    {activeSession.deadline
                      ? ` · Clôture ${new Date(activeSession.deadline).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
                      : ''}
                  </p>
                )}
              </div>
            </div>

            {/* Right Header Controls */}
            <div className="flex items-center gap-1.5">
              {isOrganizer ? (
                <>
                  <select
                    aria-label="Session active"
                    value={activeSession.id}
                    onChange={(e) => setActiveSessionId(e.target.value)}
                    className="max-w-[140px] sm:max-w-[180px] truncate rounded-xl border border-[#DDD3C4] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1C1613] focus:border-[#9E1B43] focus:outline-none"
                  >
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.status === 'closed' ? '🔒 ' : ''}
                        {s.title} ({s.orders.length})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    title="Copier le lien participant"
                    onClick={handleCopyShareLink}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#DDD3C4] bg-white text-[#1E6B4B] hover:border-[#1E6B4B]"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    title="Nouvelle session de commande"
                    onClick={() => setShowNewSessionInput((v) => !v)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#DDD3C4] bg-white text-[#1C1613] hover:border-[#9E1B43] hover:text-[#9E1B43]"
                  >
                    <FolderPlus className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    title={
                      activeSession.status === 'open'
                        ? 'Clôturer la session'
                        : 'Rouvrir la session'
                    }
                    onClick={() => toggleSessionStatus(activeSession.id)}
                    className={`flex h-8 w-8 items-center justify-center rounded-xl border bg-white ${
                      activeSession.status === 'closed'
                        ? 'border-[#C97F12] text-[#C97F12]'
                        : 'border-[#DDD3C4] text-[#6E6259] hover:text-[#1C1613]'
                    }`}
                  >
                    {activeSession.status === 'closed' ? (
                      <Lock className="h-4 w-4" />
                    ) : (
                      <LockOpen className="h-4 w-4" />
                    )}
                  </button>

                  {activeSession.orders.length > 0 && (
                    <button
                      type="button"
                      title="Vider les commandes de cette session"
                      onClick={() => {
                        if (
                          window.confirm(
                            'Vider toutes les commandes de cette session ?',
                          )
                        ) {
                          clearCurrentSessionOrders();
                        }
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#DDD3C4] bg-white text-[#6E6259] hover:border-[#D94E1F] hover:text-[#D94E1F]"
                    >
                      <Trash className="h-4 w-4" />
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setPinError('');
                    setPinInput('');
                    setShowPinModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD3C4] bg-white px-3 py-1.5 text-xs font-bold text-[#6E6259] hover:border-[#9E1B43] hover:text-[#9E1B43]"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Organisateur
                </button>
              )}
            </div>
          </div>

          {showNewSessionInput && isOrganizer && (
            <form
              onSubmit={handleCreateSession}
              className="mt-2.5 flex items-center gap-2 rounded-xl border border-[#E5DDD0] bg-white p-2"
            >
              <input
                type="text"
                value={newSessionTitle}
                onChange={(e) => setNewSessionTitle(e.target.value)}
                placeholder="Nom (ex: Pause 10h, Déjeuner vendredi...)"
                className="flex-1 rounded-lg bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#9E1B43] px-3 py-1.5 text-xs font-bold text-white"
              >
                Créer
              </button>
            </form>
          )}

          {/* Organizer Navigation Tabs */}
          {isOrganizer && (
            <nav className="mt-3 grid grid-cols-5 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('order')}
                className={`flex items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-xs font-bold transition-all ${
                  activeTab === 'order'
                    ? 'bg-[#1C1613] text-white shadow-xs'
                    : 'bg-white text-[#6E6259] hover:text-[#1C1613]'
                }`}
              >
                <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline truncate">Commander</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('tally')}
                className={`flex items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-xs font-bold transition-all ${
                  activeTab === 'tally'
                    ? 'bg-[#1C1613] text-white shadow-xs'
                    : 'bg-white text-[#6E6259] hover:text-[#1C1613]'
                }`}
              >
                <ReceiptText className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline truncate">Récap</span>
                {sessionStats.itemCount > 0 && (
                  <span className="rounded-full bg-[#9E1B43] px-1.5 py-0.5 font-mono-num text-[10px] leading-none text-white">
                    {sessionStats.itemCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('people')}
                className={`flex items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-xs font-bold transition-all ${
                  activeTab === 'people'
                    ? 'bg-[#1C1613] text-white shadow-xs'
                    : 'bg-white text-[#6E6259] hover:text-[#1C1613]'
                }`}
              >
                <Users className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline truncate">Personnes</span>
                {sessionStats.unpaidCount > 0 && (
                  <span className="rounded-full bg-[#D94E1F] px-1.5 py-0.5 font-mono-num text-[10px] leading-none text-white">
                    {sessionStats.unpaidCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('menu')}
                className={`flex items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-xs font-bold transition-all ${
                  activeTab === 'menu'
                    ? 'bg-[#1C1613] text-white shadow-xs'
                    : 'bg-white text-[#6E6259] hover:text-[#1C1613]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline truncate">Menu</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className={`flex items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-xs font-bold transition-all ${
                  activeTab === 'settings'
                    ? 'bg-[#1C1613] text-white shadow-xs'
                    : 'bg-white text-[#6E6259] hover:text-[#1C1613]'
                }`}
              >
                <Settings className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline truncate">Partage</span>
              </button>
            </nav>
          )}
        </div>
      </header>

      {/* PIN Modal */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handlePinSubmit}
            className="w-full max-w-xs rounded-2xl border border-[#E5DDD0] bg-white p-5 shadow-xl space-y-3"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#9E1B43]" />
              <h2 className="font-display text-lg font-bold text-[#1C1613]">
                Accès Organisateur
              </h2>
            </div>
            <p className="text-xs text-[#6E6259]">
              Entre le code PIN de la session pour voir le récapitulatif global
              et gérer les paiements.
            </p>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              placeholder="Code PIN (défaut: 1234)"
              className="w-full rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3 py-2 font-mono-num text-center text-lg font-bold tracking-widest focus:border-[#9E1B43] focus:bg-white focus:outline-none"
            />
            {pinError && (
              <p className="text-xs font-semibold text-[#D94E1F]">{pinError}</p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="rounded-xl px-3 py-2 text-xs font-semibold text-[#6E6259] hover:bg-[#F2ECE2]"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#9E1B43] px-4 py-2 text-xs font-bold text-white"
              >
                Déverrouiller
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Import / Copy Toast */}
      {importToast && (
        <div className="fixed top-20 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#1C1613] px-4 py-2 text-xs font-bold text-white shadow-lg">
          {importToast}
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-4xl px-4 pt-5 space-y-5">
        {syncError && (
          <div className="rounded-xl border border-[#D94E1F]/30 bg-[#D94E1F]/10 px-4 py-2.5 text-xs font-semibold text-[#B83B12]">
            {syncError}
          </div>
        )}

        {/* Deadline / Closed Banner */}
        {currentTab === 'order' && activeSession.deadline && !isSessionClosed && (
          <div className="flex items-center justify-between rounded-xl border border-[#C97F12]/35 bg-[#C97F12]/10 px-4 py-2.5 text-xs font-semibold text-[#9A5E08]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              Heure limite :{' '}
              {new Date(activeSession.deadline).toLocaleTimeString('fr-FR', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
            <span className="font-mono-num font-bold">
              {formatCountdown(activeSession.deadline, nowMs)}
            </span>
          </div>
        )}

        {isSessionClosed && currentTab === 'order' && (
          <div className="rounded-xl border border-[#D94E1F]/35 bg-[#D94E1F]/10 px-4 py-2.5 text-xs font-semibold text-[#B83B12]">
            {deadlinePassed
              ? 'Les commandes sont clôturées (heure limite dépassée).'
              : 'Cette session est clôturée. Les nouvelles commandes sont désactivées.'}
          </div>
        )}

        {currentTab === 'order' && (
          <>
            <MyTicket
              session={activeSession}
              myOrders={myOrders}
              sessionClosed={isSessionClosed}
              onCancelOrder={deleteOrder}
            />
            <OrderBuilder
              menu={menu}
              recentNames={recentNames}
              sessionClosed={isSessionClosed}
              onAddOrder={addOrder}
              onOpenImportSuccess={handleImportSuccess}
            />
          </>
        )}

        {isOrganizer && currentTab === 'tally' && (
          <VendorTally session={activeSession} />
        )}

        {isOrganizer && currentTab === 'people' && (
          <PeopleOrders
            session={activeSession}
            onTogglePaid={togglePaid}
            onUpdateOrder={updateOrder}
            onDeleteOrder={deleteOrder}
          />
        )}

        {isOrganizer && currentTab === 'menu' && (
          <MenuManager
            menu={menu}
            onToggleAvailable={toggleMenuItemAvailability}
            onUpdatePrice={updateMenuItemPrice}
            onAddItem={addMenuItem}
            onDeleteItem={deleteMenuItem}
            onResetMenu={resetMenuToDefault}
          />
        )}

        {isOrganizer && currentTab === 'settings' && (
          <SessionSettings
            session={activeSession}
            isSupabaseConfigured={isSupabaseConfigured}
            onUpdateSettings={updateSessionSettings}
          />
        )}
      </main>
    </div>
  );
}

export default App;
