import { useState } from 'react';
import { HomeView } from './components/HomeView';
import { OrganizerView } from './components/OrganizerView';
import { ParticipantView } from './components/ParticipantView';
import { api } from './lib/api';
import {
  getClientToken,
  getOrganizerPin,
  rememberOrganizerSession,
  rotateClientToken,
  switchToProfile,
} from './lib/local';

function readUrlCode(): string | null {
  const s = new URLSearchParams(window.location.search).get('s');
  return s ? s.trim().toUpperCase() : null;
}

export function App() {
  const [clientToken, setClientToken] = useState(getClientToken);
  const [routeCode, setRouteCode] = useState<string | null>(readUrlCode);
  const [adminPin, setAdminPin] = useState<string | null>(() => {
    const c = readUrlCode();
    return c ? (getOrganizerPin(c) ?? null) : null;
  });

  const navigate = (code: string | null, pin: string | null = null) => {
    const url = code
      ? `${window.location.pathname}?s=${encodeURIComponent(code)}`
      : window.location.pathname;
    window.history.pushState({}, '', url);
    setRouteCode(code);
    setAdminPin(pin);
  };

  if (!routeCode) {
    return (
      <HomeView
        onOpenOrganizer={(code, pin) => navigate(code, pin)}
        onJoinSession={(code) => navigate(code, getOrganizerPin(code) ?? null)}
      />
    );
  }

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
        onGoHome={() => navigate(null, null)}
        onSwitchToParticipant={() => setAdminPin(null)}
      />
    );
  }

  return (
    <ParticipantView
      code={routeCode}
      clientToken={clientToken}
      onSwitchPerson={() => setClientToken(rotateClientToken())}
      onSelectProfile={(profile) => setClientToken(switchToProfile(profile))}
      onUnlockOrganizer={async (pin) => {
        try {
          const data = await api.adminGet(routeCode, pin);
          rememberOrganizerSession({
            code: routeCode,
            pin,
            title: data.session.title,
            createdAt: data.session.createdAt,
          });
          setAdminPin(pin);
          return true;
        } catch {
          return false;
        }
      }}
      onGoHome={() => navigate(null, null)}
    />
  );
}

export default App;
