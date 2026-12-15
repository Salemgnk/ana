import type { SessionPatch } from '../../lib/api';
import type { PersonOrder, Session } from '../../types';

/** Ce que chaque onglet reçoit de la vue organisateur. */
export interface OrganizerTabProps {
  session: Session;
  orders: PersonOrder[];
  /** Exécute une action ; en cas d'échec, prévient et recharge l'état réel. Renvoie true si réussie. */
  run: (action: () => Promise<unknown>, success?: string) => Promise<boolean>;
  copy: (text: string, success: string) => Promise<void>;
  patchSession: (patch: SessionPatch, success?: string) => Promise<boolean>;
}

export function openWhatsApp(text: string) {
  window.open(
    `https://wa.me/?text=${encodeURIComponent(text)}`,
    '_blank',
    'noopener,noreferrer',
  );
}
