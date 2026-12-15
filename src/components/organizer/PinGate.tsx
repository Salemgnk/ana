import { useState } from 'react';
import { api, errorMessage } from '../../lib/api';
import { rememberOrganizerSession } from '../../lib/local';
import { KioskHeader } from '../KioskHeader';

interface PinGateProps {
  code: string;
  onUnlock: (pin: string) => void;
  onGoHome: () => void;
}

export function PinGate({ code, onUnlock, onGoHome }: PinGateProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecking(true);
    setError('');
    try {
      const { session } = await api.adminGet(code, pin.trim());
      rememberOrganizerSession({
        code,
        pin: pin.trim(),
        title: session.title,
        createdAt: session.createdAt,
      });
      onUnlock(pin.trim());
    } catch (err) {
      setError(errorMessage(err));
      setChecking(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <KioskHeader eyebrow="Espace organisateur" title="Entre ton PIN" />
      <div className="mx-auto max-w-sm px-4 py-10">
        <form onSubmit={handleSubmit} className="card space-y-4 p-5">
          <div>
            <label htmlFor="pin" className="label">
              PIN organisateur
            </label>
            <input
              id="pin"
              type="password"
              autoComplete="off"
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setError('');
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'pin-error' : undefined}
              className="field text-center font-display text-2xl tracking-widest"
            />
            {error && (
              <p id="pin-error" role="alert" className="field-error">
                {error}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onGoHome} className="btn bg-white">
              Accueil
            </button>
            <button
              type="submit"
              disabled={checking || !pin.trim()}
              className="btn flex-1 bg-bissap text-white"
            >
              {checking ? 'Vérification…' : 'Ouvrir'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
