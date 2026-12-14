import { useState } from 'react';
import { ArrowRight, KeyRound, Plus, Trash2 } from 'lucide-react';
import { INITIAL_MENU } from '../data/menu';
import { api } from '../lib/api';
import {
  forgetOrganizerSession,
  getMomoDefaults,
  getOrganizerSessions,
  rememberOrganizerSession,
  type OrganizerSessionRef,
} from '../lib/local';
import { isSupabaseConfigured } from '../lib/supabase';
import { KioskHeader } from './KioskHeader';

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
  const [pin, setPin] = useState('1234');
  const [deadlineTime, setDeadlineTime] = useState('');
  const [momoInfo, setMomoInfo] = useState(momo.info);
  const [momoLink, setMomoLink] = useState(momo.link);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [joinCode, setJoinCode] = useState('');
  const [recent, setRecent] = useState<OrganizerSessionRef[]>(getOrganizerSessions);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim().length < 4) {
      setError('Le code PIN doit faire au moins 4 caractères.');
      return;
    }
    setCreating(true);
    setError(null);
    try {
      let deadline: number | undefined;
      if (deadlineTime) {
        const [hh, mm] = deadlineTime.split(':').map(Number);
        const d = new Date();
        d.setHours(hh, mm, 0, 0);
        deadline = d.getTime();
      }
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
    <div className="min-h-screen bg-white pb-16">
      <KioskHeader eyebrow="KIOSQUE À COMMANDES" title="ANA">
        <p className="text-sm font-bold text-ink">
          Centralise les commandes de pain sucré, pain salé et jus — fini les
          sondages WhatsApp.
        </p>
      </KioskHeader>

      <main className="mx-auto max-w-2xl px-4 pt-6 space-y-6">
        {!isSupabaseConfigured && (
          <div className="card bg-[#FFE7DF] p-4 text-xs font-extrabold text-piment">
            Base Supabase non configurée : ajoute <code>VITE_SUPABASE_URL</code>{' '}
            et <code>VITE_SUPABASE_ANON_KEY</code> pour activer les sessions
            partagées en temps réel.
          </div>
        )}

        {/* Créer une commande groupée */}
        <form onSubmit={handleCreate} className="card p-5 space-y-4">
          <h2 className="font-display text-2xl uppercase">
            Nouvelle commande groupée
          </h2>

          {error && (
            <p className="rounded-lg border border-ink bg-[#FFE7DF] p-2.5 text-xs font-extrabold text-piment">
              {error}
            </p>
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
                <KeyRound className="inline h-3.5 w-3.5 mr-1" />
                Code PIN organisateur
              </label>
              <input
                id="new-pin"
                type="text"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="field"
              />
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
            className="btn w-full bg-bissap text-white uppercase py-3"
          >
            <Plus className="h-5 w-5" />
            {creating ? 'Création...' : 'Lancer la session & obtenir le lien'}
          </button>
        </form>

        {/* Rejoindre avec un code */}
        <form onSubmit={handleJoin} className="card p-5 space-y-3">
          <h2 className="font-display text-xl uppercase">
            Rejoindre une session existante
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Code (ex: ANA482)"
              className="field uppercase tracking-widest"
            />
            <button
              type="submit"
              disabled={!joinCode.trim()}
              className="btn bg-mangue text-ink uppercase shrink-0"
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
              Mes sessions récentes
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
                    aria-label="Retirer de la liste"
                    onClick={() => {
                      forgetOrganizerSession(s.code);
                      setRecent(getOrganizerSessions());
                    }}
                    className="p-2 text-ink-soft hover:text-piment"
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
