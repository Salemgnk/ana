import { Clock } from 'lucide-react';
import { formatRemaining, formatTime } from '../../hooks/useNow';
import type { Session } from '../../types';

export function SessionBadges({
  session,
  open,
  now,
}: {
  session: Session;
  open: boolean;
  now: number;
}) {
  return (
    <>
      <span className={`badge uppercase text-white ${open ? 'bg-feuille' : 'bg-piment'}`}>
        {open ? 'Ouvert' : 'Clôturé'}
      </span>
      {session.deadline && (
        <span className="badge bg-white">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {formatTime(session.deadline)}
          {open ? ` · ${formatRemaining(session.deadline, now)}` : ''}
        </span>
      )}
    </>
  );
}
