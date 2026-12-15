import { useState } from 'react';
import { ArrowRight, KeyRound, Plus, Trash2 } from 'lucide-react';
import { INITIAL_MENU } from '../data/menu';
import { api } from '../lib/api';
import {
  forgetOrganizerSession,
  getMomoDefaults,
  getOrganizerSessions,
  MIN_PIN_LENGTH,
  randomPin,
  rememberOrganizerSession,
  type OrganizerSessionRef,
} from '../lib/local';
import { isSupabaseConfigured } from '../lib/supabase';
import { parseDeadline } from '../utils/time';
import { KioskHeader } from './KioskHeader';
import { Notice } from './ui/Notice';

interface HomeViewProps {
  onOpenOrganizer: (code: string, pin: string) => void;
  onJoinSession: (code: string) => void;
}

function defaultTitle(): string {
  const d = new Date().toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  return `Commande · ${d}`;
}

export function HomeView({ onOpenOrganizer, onJoinSession }: HomeViewProps) {
  const momo = getMomoDefaults();
  const [title, setTitle] = useState(defaultTitle);
  const [pin, setPin] = useState(randomPin);
  const [deadlineTime, setDeadlineTime] = useState('');
  const [momoInfo, setMomoInfo] = useState(momo.info);
  const [momoLink, setMomoLink] = useState(momo.link);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [joinCode, setJoinCode] = useState('');
  const [recent, setRecent] = useState<OrganizerSessionRef[]>(getOrganizerSessions);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim().length < MIN_PIN_LENGTH) {
      setError(`Le code PIN doit faire au moins ${MIN_PIN_LENGTH} caractères.`);
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const deadline = parseDeadline(deadlineTime) ?? undefined;
      const session = await api.createSession({
        title: title.trim() || defaultTitle(),
        pin: pin.trim(),
        menu: INITIAL_MENU,
        deadline,
        mobileMoneyInfo: momoInfo.trim() || undefined,
        mobileMoneyLink: momoLink.trim() || undefined,
      });
      rememberOrganizerSession({
        code: session.code,
        pin: pin.trim(),
        title: session.title,
        createdAt: session.createdAt,
      });
      onOpenOrganizer(session.code, pin.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création.');
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (clean) onJoinSession(clean);
  };

  return (
    <div className="min-h-dvh pb-16">
      <KioskHeader eyebrow="Commandes groupées" title="ANA">
        <p className="text-sm font-bold text-ink">
          Un lien dans le groupe WhatsApp, un lien personnel pour chacun, et un
          seul bon à envoyer au vendeur.
        </p>
      </KioskHeader>

      <main className="mx-auto max-w-2xl px-4 pt-8 space-y-6">
        {!isSupabaseConfigured && (
          <Notice>
            Base Supabase non configurée : ajoute <code>VITE_SUPABASE_URL</code>{' '}
            et <code>VITE_SUPABASE_ANON_KEY</code> pour activer les sessions
            partagées en temps réel.
          </Notice>
        )}

        {/* Créer une commande groupée */}
        <form onSubmit={handleCreate} className="card p-5 space-y-4">
          <h2 className="font-display text-2xl uppercase">
            Nouvelle commande groupée
          </h2>

          {error && (
            <Notice>{error}</Notice>
          )}

          <div>
            <label htmlFor="new-title" className="label">
              Nom de la commande
            </label>
            <input
              id="new-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="field"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="new-deadline" className="label">
                Heure limite (optionnel)
              </label>
              <input
                id="new-deadline"
                type="time"
                value={deadlineTime}
                onChange={(e) => setDeadlineTime(e.target.value)}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="new-pin" className="label">
                <KeyRound className="inline h-3.5 w-3.5 mr-1" aria-hidden="true" />
                Ton PIN organisateur
              </label>
              <input
                id="new-pin"
                type="text"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                autoComplete="off"
                aria-describedby="new-pin-help"
                className="field"
              />
              <p id="new-pin-help" className="mt-1.5 text-sm font-medium text-ink-soft">
                Gardé sur ce téléphone. Ne le donne pas au groupe.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="new-momo" className="label">
                Mobile Money (optionnel)
              </label>
              <input
                id="new-momo"
                type="text"
                value={momoInfo}
                onChange={(e) => setMomoInfo(e.target.value)}
                placeholder="Wave : 07 00 00 00 00"
                className="field text-sm"
              />
            </div>
            <div>
              <label htmlFor="new-momo-link" className="label">
                Lien Wave / Paiement (optionnel)
              </label>
              <input
                id="new-momo-link"
                type="url"
                value={momoLink}
                onChange={(e) => setMomoLink(e.target.value)}
                placeholder="https://pay.wave.com/..."
                className="field text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creating || !isSupabaseConfigured}
            className="btn w-full bg-bissap text-white"
          >
            <Plus className="h-5 w-5" />
            {creating ? 'Création…' : 'Créer et obtenir le lien'}
          </button>
        </form>

        {/* Rejoindre avec un code */}
        <form onSubmit={handleJoin} className="card p-5 space-y-3">
          <h2 className="font-display text-xl uppercase">
            <label htmlFor="join-code">J&apos;ai un code</label>
          </h2>
          <div className="flex gap-2">
            <input
              id="join-code"
              type="text"
              autoComplete="off"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="K7MPQ2"
              className="field uppercase tracking-widest"
            />
            <button
              type="submit"
              disabled={!joinCode.trim()}
              className="btn bg-mangue shrink-0"
            >
              Ouvrir
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        {/* Sessions récentes de cet organisateur */}
        {recent.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="font-display text-xl uppercase">
              Mes commandes groupées
            </h2>
            <div className="space-y-2">
              {recent.map((s) => (
                <div
                  key={s.code}
                  className="card flex items-center justify-between gap-2 p-3.5"
                >
                  <button
                    type="button"
                    onClick={() => onOpenOrganizer(s.code, s.pin)}
                    className="flex-1 text-left"
                  >
                    <p className="font-display text-lg uppercase">{s.title}</p>
                    <p className="text-xs font-bold text-ink-soft">
                      Code : {s.code}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label={`Retirer ${s.title} de la liste`}
                    onClick={() => {
                      forgetOrganizerSession(s.code);
                      setRecent(getOrganizerSessions());
                    }}
                    className="flex h-11 w-11 items-center justify-center text-ink-soft hover:text-piment"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
