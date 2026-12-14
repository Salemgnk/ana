import { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  KeyRound,
  MessageCircle,
  Save,
  Share2,
  Smartphone,
} from 'lucide-react';
import type { OrderSession } from '../types';

interface SessionSettingsProps {
  session: OrderSession;
  isSupabaseConfigured: boolean;
  onUpdateSettings: (
    sessionId: string,
    patch: Partial<
      Pick<
        OrderSession,
        | 'title'
        | 'deadline'
        | 'mobileMoneyInfo'
        | 'mobileMoneyLink'
        | 'adminPin'
      >
    >,
  ) => void;
}

function toTimeInputValue(timestamp?: number): string {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function fromTimeInputToday(timeStr: string): number | undefined {
  if (!timeStr) return undefined;
  const [hh, mm] = timeStr.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return undefined;
  const d = new Date();
  d.setHours(hh, mm, 0, 0);
  return d.getTime();
}

export function SessionSettings({
  session,
  isSupabaseConfigured,
  onUpdateSettings,
}: SessionSettingsProps) {
  const [title, setTitle] = useState(session.title);
  const [deadlineTime, setDeadlineTime] = useState(
    toTimeInputValue(session.deadline),
  );
  const [momoInfo, setMomoInfo] = useState(session.mobileMoneyInfo ?? '');
  const [momoLink, setMomoLink] = useState(session.mobileMoneyLink ?? '');
  const [adminPin, setAdminPin] = useState(session.adminPin);
  const [saved, setSaved] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const participantUrl = `${window.location.origin}${window.location.pathname}?s=${session.code}`;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(session.id, {
      title: title.trim() || session.title,
      deadline: fromTimeInputToday(deadlineTime),
      mobileMoneyInfo: momoInfo.trim() || undefined,
      mobileMoneyLink: momoLink.trim() || undefined,
      adminPin: adminPin.trim() || '1234',
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(participantUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleShareWhatsApp = () => {
    const deadlineLabel = deadlineTime
      ? `\n⏰ Clôture des commandes à *${deadlineTime}*`
      : '';
    const msg =
      `🍽️ *${session.title}*\n` +
      `Passe ta commande directement ici (sans sondage) :${deadlineLabel}\n` +
      participantUrl;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(msg)}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Share Link Card */}
      <section className="rounded-2xl border border-[#9E1B43]/25 bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-[#9E1B43]" />
            <h3 className="font-display text-base font-bold text-[#1C1613]">
              Lien de commande pour le groupe
            </h3>
          </div>
          <span className="rounded-full bg-[#F2ECE2] px-2.5 py-0.5 font-mono-num text-xs font-bold text-[#1C1613]">
            Code : {session.code}
          </span>
        </div>

        {!isSupabaseConfigured && (
          <p className="rounded-xl border border-[#C97F12]/40 bg-[#C97F12]/10 px-3 py-2 text-xs text-[#9A5E08]">
            Mode local actif : ajoute tes clés Supabase dans{' '}
            <code className="font-mono-num font-bold">.env.local</code> pour
            activer la synchronisation temps réel multi-téléphones.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3 py-2">
          <span className="flex-1 truncate font-mono-num text-xs text-[#1C1613]">
            {participantUrl}
          </span>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-[#1C1613] border border-[#DDD3C4] hover:bg-[#EFE8DC]"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#1E6B4B]" />
                Copié
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copier
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={handleShareWhatsApp}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E6B4B] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#17553B]"
        >
          <MessageCircle className="h-4 w-4" />
          Partager le lien dans le groupe WhatsApp
        </button>
      </section>

      {/* Session Settings Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[#E5DDD0] bg-white p-4 shadow-xs space-y-4"
      >
        <h3 className="font-display text-base font-bold text-[#1C1613]">
          Paramètres de la session
        </h3>

        <div>
          <label
            htmlFor="session-title"
            className="block text-xs font-semibold text-[#6E6259] mb-1"
          >
            Nom de la session
          </label>
          <input
            id="session-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3 py-2 text-sm font-medium focus:border-[#9E1B43] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="session-deadline"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#6E6259] mb-1"
            >
              <Clock className="h-3.5 w-3.5" />
              Heure limite (optionnel)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="session-deadline"
                type="time"
                value={deadlineTime}
                onChange={(e) => setDeadlineTime(e.target.value)}
                className="flex-1 rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3 py-2 font-mono-num text-sm font-bold focus:border-[#9E1B43] focus:bg-white focus:outline-none"
              />
              {deadlineTime && (
                <button
                  type="button"
                  onClick={() => setDeadlineTime('')}
                  className="rounded-lg px-2.5 py-2 text-xs font-semibold text-[#6E6259] hover:bg-[#F2ECE2]"
                >
                  Effacer
                </button>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="session-pin"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#6E6259] mb-1"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Code PIN organisateur
            </label>
            <input
              id="session-pin"
              type="text"
              value={adminPin}
              onChange={(e) => setAdminPin(e.target.value)}
              placeholder="1234"
              className="w-full rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3 py-2 font-mono-num text-sm font-bold focus:border-[#9E1B43] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="border-t border-[#F2ECE2] pt-3 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E6B4B]">
            <Smartphone className="h-4 w-4" />
            Infos Mobile Money (affichées sur le ticket du participant)
          </div>

          <div>
            <label
              htmlFor="momo-info"
              className="block text-xs font-semibold text-[#6E6259] mb-1"
            >
              Numéro / Instructions (Wave, MTN, Moov, Orange...)
            </label>
            <input
              id="momo-info"
              type="text"
              value={momoInfo}
              onChange={(e) => setMomoInfo(e.target.value)}
              placeholder="Ex: Wave : 07 00 00 00 00 · MTN : 05 00 00 00 00"
              className="w-full rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#9E1B43] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="momo-link"
              className="block text-xs font-semibold text-[#6E6259] mb-1"
            >
              Lien de paiement direct (optionnel)
            </label>
            <input
              id="momo-link"
              type="url"
              value={momoLink}
              onChange={(e) => setMomoLink(e.target.value)}
              placeholder="https://pay.wave.com/..."
              className="w-full rounded-xl border border-[#DDD3C4] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#9E1B43] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#9E1B43] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#841536]"
          >
            {saved ? (
              <>
                <Check className="h-4 w-4" />
                Enregistré !
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Enregistrer les paramètres
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
