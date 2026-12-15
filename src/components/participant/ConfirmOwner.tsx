interface ConfirmOwnerProps {
  name: string;
  open: boolean;
  onConfirm: () => void;
  onStartOwn: () => void;
}

/** Lien personnel ouvert sur un appareil inconnu : autre téléphone, ou lien collé dans le groupe. */
export function ConfirmOwner({ name, open, onConfirm, onStartOwn }: ConfirmOwnerProps) {
  return (
    <section className="card space-y-4 p-5">
      <h2 className="font-display text-2xl uppercase break-words">Tu es bien {name} ?</h2>
      <p className="text-sm font-medium text-ink-soft">
        Ce lien personnel ouvre la commande de {name}.
      </p>
      <button type="button" onClick={onConfirm} className="btn w-full bg-bissap text-white">
        Oui, c&apos;est ma commande
      </button>
      <button
        type="button"
        disabled={!open}
        onClick={onStartOwn}
        className="btn w-full bg-white"
      >
        Non, je commence la mienne
      </button>
    </section>
  );
}
