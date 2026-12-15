import { useState } from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import type { Identity } from '../../lib/spaces';

interface IdentityFormProps {
  initial: Identity;
  disabled: boolean;
  onSubmit: (identity: Identity) => void;
  onCancel?: () => void;
}

export function IdentityForm({ initial, disabled, onSubmit, onCancel }: IdentityFormProps) {
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone);
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Indique ton nom ou ton prénom.';
    if (phone.replace(/\D/g, '').length < 8) {
      next.phone = 'Il faut au moins 8 chiffres.';
    }
    setErrors(next);
    if (next.name || next.phone) {
      e.currentTarget
        .querySelector<HTMLInputElement>(next.name ? '#identity-name' : '#identity-phone')
        ?.focus();
      return;
    }
    onSubmit({ name, phone });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="card space-y-4 p-5">
      <div className="space-y-2">
        <h2 className="font-display text-2xl uppercase">C&apos;est pour qui ?</h2>
        <p className="flex items-start gap-2 text-sm font-medium text-ink-soft">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-feuille" aria-hidden="true" />
          Tu ouvres ton propre espace : les autres membres du groupe ne voient pas ta commande.
        </p>
      </div>

      <div>
        <label htmlFor="identity-name" className="label">
          Nom ou prénom
        </label>
        <input
          id="identity-name"
          type="text"
          autoComplete="name"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? 'identity-name-error' : undefined}
          className="field"
        />
        {errors.name && (
          <p id="identity-name-error" className="field-error">
            {errors.name}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="identity-phone" className="label">
          Numéro WhatsApp
        </label>
        <input
          id="identity-phone"
          type="tel"
          autoComplete="tel"
          maxLength={30}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          aria-invalid={Boolean(errors.phone)}
          aria-describedby={errors.phone ? 'identity-phone-error' : 'identity-phone-help'}
          className="field"
        />
        {errors.phone ? (
          <p id="identity-phone-error" className="field-error">
            {errors.phone}
          </p>
        ) : (
          <p id="identity-phone-help" className="mt-1.5 text-sm font-medium text-ink-soft">
            Visible seulement par l&apos;organisateur.
          </p>
        )}
      </div>

      <div className="flex gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn bg-white">
            Retour
          </button>
        )}
        <button type="submit" disabled={disabled} className="btn flex-1 bg-bissap text-white">
          {disabled ? 'Commandes clôturées' : 'Voir le menu'}
          {!disabled && <ArrowRight className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>
    </form>
  );
}
