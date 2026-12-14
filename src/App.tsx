import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { HomeView } from './components/HomeView';
import { KioskHeader } from './components/KioskHeader';
import { OrganizerView } from './components/OrganizerView';
import { ParticipantView } from './components/ParticipantView';
import { api } from './lib/api';
import { getOrganizerPin, rememberOrganizerSession } from './lib/local';

function readUrlState() {
  const params = new URLSearchParams(window.location.search);
  const s = params.get('s');
  const admin = params.get('admin') === '1';
  return {
    code: s ? s.trim().toUpperCase() : null,
    isAdminUrl: admin,
  };
}

export function App() {
  const initial = readUrlState();
  const [routeCode, setRouteCode] = useState<string | null>(initial.code);
  const [isAdminUrl, setIsAdminUrl] = useState<boolean>(initial.isAdminUrl);
  const [adminPin, setAdminPin] = useState<string | null>(() => {
    if (!initial.code || !initial.isAdminUrl) return null;
    return getOrganizerPin(initial.code) ?? null;
  });

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [checkingPin, setCheckingPin] = useState(false);

  const navigate = (
    code: string | null,
    pin: string | null = null,
    adminMode = false,
  ) => {
    const query = code
      ? `?s=${encodeURIComponent(code)}${adminMode ? '&admin=1' : ''}`
      : '';
    window.history.pushState({}, '', `${window.location.pathname}${query}`);
    setRouteCode(code);
    setIsAdminUrl(adminMode);
    setAdminPin(pin);
  };

  if (!routeCode) {
    return (
      <HomeView
        onOpenOrganizer={(code, pin) => navigate(code, pin, true)}
        onJoinSession={(code) => navigate(code, null, false)}
      />
    );
  }

  // Lien Organisateur (?s=CODE&admin=1)
  if (isAdminUrl) {
    if (adminPin) {
      return (
        <OrganizerView
          code={routeCode}
          pin={adminPin}
          onPinChanged={(newPin) => {
            setAdminPin(newPin);
            rememberOrganizerSession({
              code: routeCode,
              pin: newPin,
              title: `Session ${routeCode}`,
              createdAt: Date.now(),
            });
          }}
          onGoHome={() => navigate(null, null, false)}
          onSwitchToParticipant={() => navigate(routeCode, null, false)}
        />
      );
    }

    const handleUnlock = async (e: React.FormEvent) => {
      e.preventDefault();
      setCheckingPin(true);
      setPinError('');
      try {
        const data = await api.adminGet(routeCode, pinInput.trim());
        rememberOrganizerSession({
          code: routeCode,
          pin: pinInput.trim(),
          title: data.session.title,
          createdAt: data.session.createdAt,
        });
        setAdminPin(pinInput.trim());
      } catch {
        setPinError('Code PIN incorrect.');
      } finally {
        setCheckingPin(false);
      }
    };

    return (
      <div className="min-h-screen">
        <KioskHeader
          eyebrow={`ORGANISATEUR · ${routeCode}`}
          title="Accès Protégé"
        />
        <div className="mx-auto max-w-sm px-4 py-10">
          <form onSubmit={handleUnlock} className="card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-bissap" />
              <h2 className="font-display text-2xl uppercase">Code PIN</h2>
            </div>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              placeholder="Entre ton code PIN"
              className="field text-center font-display text-2xl tracking-widest"
            />
            {pinError && (
              <p className="text-xs font-extrabold text-piment">{pinError}</p>
            )}
            <div className="flex justify-between gap-2">
              <button
                type="button"
                onClick={() => navigate(null, null, false)}
                className="btn bg-white text-xs"
              >
                Accueil
              </button>
              <button
                type="submit"
                disabled={checkingPin || !pinInput.trim()}
                className="btn bg-bissap text-white text-xs uppercase"
              >
                {checkingPin ? '...' : 'Ouvrir'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Lien groupe WhatsApp (?s=CODE) : 100% participant, aucun bouton Admin
  return (
    <ParticipantView
      code={routeCode}
      onGoHome={() => navigate(null, null, false)}
    />
  );
}

export default App;
