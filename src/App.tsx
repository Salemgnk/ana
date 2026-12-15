import { useEffect, useState } from 'react';
import { HomeView } from './components/HomeView';
import { OrganizerView } from './components/organizer/OrganizerView';
import { PinGate } from './components/organizer/PinGate';
import { ParticipantView } from './components/participant/ParticipantView';
import { getOrganizerPin, rememberOrganizerSession } from './lib/local';
import { parseToken } from './lib/spaces';

interface Route {
  code: string | null;
  admin: boolean;
  pin: string | null;
  /** Jeton du lien personnel d'un participant. */
  token: string | null;
}

/**
 * `?s=CODE` : lien du groupe. `?s=CODE#jeton` : lien personnel d'un participant.
 * `?s=CODE&admin=1` : organisateur, protégé par PIN.
 */
function readRoute(): Route {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('s')?.trim().toUpperCase() || null;
  const admin = params.get('admin') === '1';
  return {
    code,
    admin,
    pin: code && admin ? (getOrganizerPin(code) ?? null) : null,
    token: code && !admin ? parseToken(window.location.hash) : null,
  };
}

export function App() {
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const onPopState = () => setRoute(readRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (target: Partial<Route>) => {
    const next: Route = { code: null, admin: false, pin: null, token: null, ...target };
    const query = next.code
      ? `?s=${encodeURIComponent(next.code)}${next.admin ? '&admin=1' : ''}`
      : '';
    window.history.pushState({}, '', `${window.location.pathname}${query}${next.token ? `#${next.token}` : ''}`);
    window.scrollTo({ top: 0 });
    setRoute(next);
  };
  const goHome = () => navigate({});

  const { code, admin, pin, token } = route;

  if (!code) {
    return (
      <HomeView
        onOpenOrganizer={(c, p) => navigate({ code: c, admin: true, pin: p })}
        onJoinSession={(c) => navigate({ code: c })}
      />
    );
  }

  if (!admin) {
    return (
      <ParticipantView
        key={code}
        code={code}
        token={token}
        onOpenToken={(t) => navigate({ code, token: t })}
        onGoHome={goHome}
      />
    );
  }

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
