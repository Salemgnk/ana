import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { isSessionOpen, useNow } from '../../hooks/useNow';
import { useParticipant } from '../../hooks/useSession';
import {
  activePerson,
  getMe,
  getSpaces,
  identify,
  saveSpaces,
  type SessionSpaces,
} from '../../lib/spaces';
import { KioskHeader } from '../KioskHeader';
import { Notice } from '../ui/Notice';
import { SessionBadges } from '../ui/SessionBadges';
import { StatusPage } from '../ui/StatusPage';
import { IdentityForm } from './IdentityForm';
import { PersonalSpace } from './PersonalSpace';

interface ParticipantViewProps {
  code: string;
  onGoHome: () => void;
}

/** Le lien partagé dans le groupe : ouvre l'espace de la personne qui tient le téléphone. */
export function ParticipantView({ code, onGoHome }: ParticipantViewProps) {
  const [spaces, setSpaces] = useState(() => getSpaces(code));
  const [editingIdentity, setEditingIdentity] = useState(false);
  const person = activePerson(spaces);
  const { session, orders, error, reload } = useParticipant(code, person?.token ?? null);
  const now = useNow();

  const updateSpaces = (next: SessionSpaces) => {
    setSpaces(next);
    saveSpaces(code, next);
    setEditingIdentity(false);
    window.scrollTo({ top: 0 });
  };

  if (!session) {
    return error ? (
      <StatusPage
        title="Ça n'a pas marché"
        message={error}
        actions={
          <>
            <button type="button" onClick={onGoHome} className="btn bg-white">
              Accueil
            </button>
            <button type="button" onClick={() => void reload()} className="btn bg-mangue">
              Réessayer
            </button>
          </>
        }
      />
    ) : (
      <StatusPage title="Un instant" message="On prépare ton espace…" />
    );
  }

  const open = isSessionOpen(session, now);
  const others = spaces.people.filter((p) => p !== person);
  const showIdentity = !person || editingIdentity;
  const isFirstPerson = spaces.people.length === 0;

  return (
    <div className="min-h-dvh pb-48">
      <KioskHeader
        eyebrow={session.title}
        title={person ? `Salut ${person.name}` : 'Passe ta commande'}
      >
        <div className="flex flex-wrap items-center gap-2">
          <SessionBadges session={session} open={open} now={now} />
        </div>
      </KioskHeader>

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-8">
        {error && <Notice>{error}</Notice>}
        {!open && <Notice>Les commandes sont clôturées. Vois avec l&apos;organisateur.</Notice>}

        {showIdentity ? (
          <IdentityForm
            key={person?.token ?? 'vierge'}
            initial={person ?? (isFirstPerson ? getMe() : { name: '', phone: '' })}
            disabled={!open}
            onSubmit={(identity) => updateSpaces(identify(spaces, identity))}
            onCancel={person ? () => setEditingIdentity(false) : undefined}
          />
        ) : orders ? (
          <PersonalSpace
            key={person.token}
            session={session}
            person={person}
            orders={orders}
            open={open}
            reload={reload}
            onEditIdentity={() => setEditingIdentity(true)}
          />
        ) : (
          <p className="py-8 text-center font-semibold text-ink-soft" role="status">
            On retrouve ta commande…
          </p>
        )}

        {(others.length > 0 || (person && orders && orders.length > 0 && open)) && (
          <section className="space-y-3 border-t-2 border-line pt-5">
            <h2 className="text-sm font-bold text-ink-soft">
              Quelqu&apos;un d&apos;autre commande avec ce téléphone ?
            </h2>
            <div className="flex flex-wrap gap-2">
              {others.map((p) => (
                <button
                  key={p.token}
                  type="button"
                  onClick={() => updateSpaces({ ...spaces, activeToken: p.token })}
                  className="btn bg-white"
                >
                  Espace de {p.name}
                </button>
              ))}
              {person && open && (
                <button
                  type="button"
                  onClick={() => updateSpaces({ ...spaces, activeToken: null })}
                  className="btn bg-white"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Commander pour quelqu&apos;un d&apos;autre
                </button>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
