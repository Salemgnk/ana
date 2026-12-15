import { useState } from 'react';
import { Copy, MessageCircle, Save, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { MIN_PIN_LENGTH, saveMomoDefaults } from '../../lib/local';
import { parseDeadline, toTimeInput } from '../../utils/time';
import { Notice } from '../ui/Notice';
import { openWhatsApp, type OrganizerTabProps } from './context';

interface SettingsTabProps extends OrganizerTabProps {
  pin: string;
  participantUrl: string;
}

/** Lien du groupe et réglages de la session. */
export function SettingsTab({
  session,
  orders,
  pin,
  participantUrl,
  run,
  copy,
  patchSession,
}: SettingsTabProps) {
  const initialDeadline = toTimeInput(session.deadline);
  const [title, setTitle] = useState(session.title);
  const [deadline, setDeadline] = useState(initialDeadline);
  const [momoInfo, setMomoInfo] = useState(session.mobileMoneyInfo ?? '');
  const [momoLink, setMomoLink] = useState(session.mobileMoneyLink ?? '');
  const [newPin, setNewPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const adminUrl = `${participantUrl}&admin=1`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const pinToSet = newPin.trim();
    if (pinToSet && pinToSet.length < MIN_PIN_LENGTH) {
      setError(`Le nouveau PIN doit faire au moins ${MIN_PIN_LENGTH} caractères.`);
      return;
    }
    try {
      const nextTitle = title.trim() || session.title;
      const ok = await patchSession(
        {
          title: nextTitle,
          mobileMoneyInfo: momoInfo.trim() || null,
          mobileMoneyLink: momoLink.trim() || null,
          // Intacte si on n'y touche pas : sinon l'heure serait reportée à aujourd'hui.
          ...(deadline !== initialDeadline ? { deadline: parseDeadline(deadline) } : {}),
          ...(pinToSet ? { newPin: pinToSet } : {}),
        },
        'Réglages enregistrés',
      );
      if (!ok) return;
      saveMomoDefaults(momoInfo, momoLink);
      setNewPin('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <section className="card space-y-3 p-4">
        <h2 className="font-display text-xl uppercase">Le lien du groupe</h2>
        <p className="text-sm font-medium text-ink-soft">
          Un seul lien à partager : chacun y obtient ensuite son lien personnel.
        </p>
        <p className="rounded-lg bg-mangue-soft px-3 py-2 text-sm font-semibold break-all select-all">
          {participantUrl}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              openWhatsApp(`*${session.title}*\nPasse ta commande ici :\n${participantUrl}`)
            }
            className="btn flex-auto bg-feuille text-white"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Envoyer sur WhatsApp
          </button>
          <button
            type="button"
            onClick={() => void copy(participantUrl, 'Lien du groupe copié')}
            className="btn flex-auto bg-white"
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            Copier
          </button>
        </div>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-display text-xl uppercase">Ton accès organisateur</h2>
        <p className="text-sm font-medium text-ink-soft">
          Pour gérer la session depuis un autre appareil. Ne l&apos;envoie pas dans le groupe.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-bold">
            PIN : <span className="font-display text-xl tracking-wider">{pin}</span>
          </p>
          <button
            type="button"
            onClick={() => void copy(adminUrl, 'Lien organisateur copié')}
            className="btn bg-white"
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            Copier mon lien
          </button>
        </div>
      </section>

      <form onSubmit={handleSave} className="card space-y-4 p-4">
        <h2 className="font-display text-xl uppercase">Réglages</h2>
        {error && <Notice>{error}</Notice>}
        <div>
          <label htmlFor="set-title" className="label">
            Nom de la commande
          </label>
          <input
            id="set-title"
            type="text"
            maxLength={60}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="field"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-deadline" className="label">
              Heure limite (aujourd&apos;hui)
            </label>
            <input
              id="set-deadline"
              type="time"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="set-pin" className="label">
              Nouveau PIN (optionnel)
            </label>
            <input
              id="set-pin"
              type="text"
              autoComplete="off"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              className="field"
            />
          </div>
        </div>
        <div>
          <label htmlFor="set-momo" className="label">
            Numéro Mobile Money
          </label>
          <input
            id="set-momo"
            type="text"
            value={momoInfo}
            onChange={(e) => setMomoInfo(e.target.value)}
            placeholder="Wave : 07 00 00 00 00"
            className="field"
          />
        </div>
        <div>
          <label htmlFor="set-momo-link" className="label">
            Lien de paiement (optionnel)
          </label>
          <input
            id="set-momo-link"
            type="url"
            value={momoLink}
            onChange={(e) => setMomoLink(e.target.value)}
            placeholder="https://pay.wave.com/…"
            className="field"
          />
        </div>
        <button type="submit" className="btn w-full bg-bissap text-white">
          <Save className="h-4 w-4" aria-hidden="true" />
          Enregistrer
        </button>
      </form>

      {orders.length > 0 && (
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`Supprimer les ${orders.length} commandes ? C'est définitif.`)) {
              void run(() => api.adminClearOrders(session.code, pin), 'Commandes supprimées');
            }
          }}
          className="btn w-full bg-white text-piment"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Supprimer toutes les commandes
        </button>
      )}
    </div>
  );
}
