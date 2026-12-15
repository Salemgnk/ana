import { useEffect, useState } from 'react';
import { HomeView } from './components/HomeView';
import { OrganizerView } from './components/organizer/OrganizerView';
import { PinGate } from './components/organizer/PinGate';
import { ParticipantView } from './components/participant/ParticipantView';
import { getOrganizerPin, rememberOrganizerSession } from './lib/local';

interface Route {
  code: string | null;
  admin: boolean;
  pin: string | null;
}

/** `?s=CODE` : lien du groupe. `?s=CODE&admin=1` : organisateur, protégé par PIN. */
function readRoute(): Route {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('s')?.trim().toUpperCase() || null;
  const admin = params.get('admin') === '1';
  return { code, admin, pin: code && admin ? (getOrganizerPin(code) ?? null) : null };
}

export function App() {
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const onPopState = () => setRoute(readRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (next: Route) => {
    const query = next.code
      ? `?s=${encodeURIComponent(next.code)}${next.admin ? '&admin=1' : ''}`
      : '';
    window.history.pushState({}, '', `${window.location.pathname}${query}`);
    window.scrollTo({ top: 0 });
    setRoute(next);
  };
  const goHome = () => navigate({ code: null, admin: false, pin: null });

  const { code, admin, pin } = route;

  if (!code) {
    return (
      <HomeView
        onOpenOrganizer={(c, p) => navigate({ code: c, admin: true, pin: p })}
        onJoinSession={(c) => navigate({ code: c, admin: false, pin: null })}
      />
    );
  }

  if (!admin) return <ParticipantView key={code} code={code} onGoHome={goHome} />;

  if (!pin) {
    return (
      <PinGate
        key={code}
        code={code}
        onUnlock={(p) => setRoute({ ...route, pin: p })}
        onGoHome={goHome}
      />
    );
  }

  return (
    <OrganizerView
      key={code}
      code={code}
      pin={pin}
      onPinChanged={(newPin, title) => {
        rememberOrganizerSession({ code, pin: newPin, title, createdAt: Date.now() });
        setRoute((r) => ({ ...r, pin: newPin }));
      }}
      // Comparé au PIN courant : un refus en retard ne doit pas annuler un PIN changé entre-temps.
      onPinRejected={(rejected) => setRoute((r) => (r.pin === rejected ? { ...r, pin: null } : r))}
      onGoHome={goHome}
    />
  );
}

export default App;
