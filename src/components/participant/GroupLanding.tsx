import { ArrowRight, Lock, Plus } from 'lucide-react';
import type { Person } from '../../lib/spaces';

interface GroupLandingProps {
  /** Personnes déjà passées par cet appareil. */
  people: Person[];
  open: boolean;
  onStart: () => void;
  onResume: (token: string) => void;
}

/** Ce que tout le groupe voit en ouvrant le lien partagé, avant d'avoir son lien personnel. */
export function GroupLanding({ people, open, onStart, onResume }: GroupLandingProps) {
  const returning = people.length > 0;
  return (
    <section className="card space-y-4 p-5">
      <h2 className="font-display text-2xl uppercase">
        {returning ? 'Te revoilà !' : 'À toi de choisir'}
      </h2>
      {people.map((p) => (
        <button
          key={p.token}
          type="button"
          onClick={() => onResume(p.token)}
          className="btn w-full bg-bissap text-white"
        >
          <span className="min-w-0 break-words">Reprendre ma commande ({p.name})</span>
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </button>
      ))}
      <button
        type="button"
        disabled={!open}
        onClick={onStart}
        className={`btn w-full ${returning ? 'bg-white' : 'bg-bissap text-white'}`}
      >
        {returning && <Plus className="h-4 w-4" aria-hidden="true" />}
        {returning ? 'Commencer une autre commande' : 'Commencer ma commande'}
        {!returning && <ArrowRight className="h-5 w-5" aria-hidden="true" />}
      </button>
      <p className="flex items-start gap-2 text-sm font-medium text-ink-soft">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-feuille" aria-hidden="true" />
        Tu reçois un lien rien qu&apos;à toi : les autres membres du groupe ne voient pas ta
        commande.
      </p>
    </section>
  );
}
