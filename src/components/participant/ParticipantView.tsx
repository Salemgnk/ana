import { useEffect, useState, type ReactNode } from 'react';
import { UserPlus } from 'lucide-react';
import { isSessionOpen, useNow } from '../../hooks/useNow';
import { useParticipant } from '../../hooks/useSession';
import { getMe, getPeople, rememberPerson, type Person } from '../../lib/spaces';
import { KioskHeader } from '../KioskHeader';
import { Notice } from '../ui/Notice';
import { SessionBadges } from '../ui/SessionBadges';
import { StatusPage } from '../ui/StatusPage';
import { ConfirmOwner } from './ConfirmOwner';
import { GroupLanding } from './GroupLanding';
import { IdentityForm } from './IdentityForm';
import { PersonalSpace } from './PersonalSpace';

interface ParticipantViewProps {
  code: string;
  /** Jeton du lien personnel, ou null sur le lien du groupe. */
  token: string | null;
  onOpenToken: (token: string) => void;
  onGoHome: () => void;
}

export function ParticipantView({ code, token, onOpenToken, onGoHome }: ParticipantViewProps) {
  const [people, setPeople] = useState(() => getPeople(code));
  const [editingIdentityOf, setEditingIdentityOf] = useState<string | null>(null);
  const { session, orders, error, reload } = useParticipant(code, token);
  const now = useNow();

  // Une commande commencée dans un autre onglet doit apparaître ici aussi.
  useEffect(() => {
    const refresh = () => setPeople(getPeople(code));
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [code]);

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
      <StatusPage title="Un instant" message="On ouvre la commande groupée…" />
    );
  }

  const open = isSessionOpen(session, now);
  const person = people.find((p) => p.token === token);
  const named = people.filter((p) => p.name);
  const others = named.filter((p) => p !== person);

  const remember = (p: Person) => {
    setPeople(rememberPerson(code, p));
    setEditingIdentityOf(null);
    window.scrollTo({ top: 0 });
  };

  const start = () => {
    const fresh: Person = { token: crypto.randomUUID(), name: '', phone: '' };
    remember(fresh);
    onOpenToken(fresh.token);
  };

  let content: ReactNode;
  if (!token || (!person && orders?.length === 0)) {
    // Un lien personnel inconnu et sans commande ne doit pas servir à deux personnes :
    // on repart du lien du groupe, qui en créera un nouveau.
    content = <GroupLanding people={named} open={open} onStart={start} onResume={onOpenToken} />;
  } else if (person && (!person.name || editingIdentityOf === token)) {
    content = (
      <IdentityForm
        key={token}
        initial={person.name ? person : named.length === 0 ? getMe() : person}
        disabled={!open}
        onSubmit={(identity) => remember({ token, ...identity })}
        onCancel={person.name ? () => setEditingIdentityOf(null) : undefined}
      />
    );
  } else if (!orders) {
    content = (
      <p className="py-8 text-center font-semibold text-ink-soft" role="status">
        On retrouve ta commande…
      </p>
    );
  } else if (!person) {
    const { personName: name, whatsappPhone } = orders[0];
    content = (
      <ConfirmOwner
        name={name}
        open={open}
        onConfirm={() => remember({ token, name, phone: whatsappPhone ?? '' })}
        onStartOwn={start}
      />
    );
  } else {
    content = (
      <>
        <PersonalSpace
          key={token}
          session={session}
          person={person}
          orders={orders}
          open={open}
          reload={reload}
          onEditIdentity={() => setEditingIdentityOf(token)}
        />
        {(others.length > 0 || (orders.length > 0 && open)) && (
          <section className="space-y-3 border-t-2 border-line pt-5">
            <h2 className="text-sm font-bold text-ink-soft">
              Quelqu&apos;un d&apos;autre commande avec cet appareil ?
            </h2>
            <div className="flex flex-wrap gap-2">
              {others.map((p) => (
                <button
                  key={p.token}
                  type="button"
                  onClick={() => onOpenToken(p.token)}
                  className="btn bg-white"
                >
                  Commande de {p.name}
                </button>
              ))}
              {open && (
                <button type="button" onClick={start} className="btn bg-white">
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Commander pour quelqu&apos;un d&apos;autre
                </button>
              )}
            </div>
          </section>
        )}
      </>
    );
  }

  return (
    <div className="min-h-dvh pb-48">
      <KioskHeader
        eyebrow={session.title}
        title={person?.name ? `Salut ${person.name}` : 'Passe ta commande'}
      >
        <div className="flex flex-wrap items-center gap-2">
          <SessionBadges session={session} open={open} now={now} />
        </div>
      </KioskHeader>

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-8">
        {error && <Notice>{error}</Notice>}
        {!open && <Notice>Les commandes sont clôturées. Vois avec l&apos;organisateur.</Notice>}
        {content}
      </main>
    </div>
  );
}
