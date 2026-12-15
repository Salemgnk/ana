# ANA

Commandes groupées de pain sucré, pain salé et jus. L'organisateur partage **un seul lien** dans
le groupe WhatsApp ; chaque personne y obtient **son lien personnel**, et l'organisateur obtient le
bon à envoyer au vendeur.

## Comment les commandes sont séparées

- `?s=CODE` : le lien du groupe, identique pour tous. « Commencer ma commande » crée un lien
  personnel.
- `?s=CODE#jeton` : le lien personnel (`src/lib/spaces.ts`). Le jeton est la seule clé pour lire
  ou modifier la commande. Sur un appareil inconnu, ANA demande « Tu es bien … ? » : c'est un
  garde-fou contre un lien collé par erreur, pas une protection.
- `?s=CODE&admin=1` : l'organisateur, protégé par un PIN. Après 5 erreurs en 15 minutes,
  l'adresse qui essaie est bloquée.
- Les tables ne sont jamais lues directement : tout passe par les fonctions SQL de
  `supabase/migrations`.

Après avoir effacé les données du navigateur, seul le lien personnel permet de retrouver sa
commande. L'organisateur, lui, la voit toujours.

## Développement

```sh
cp .env.example .env.local   # clés du projet Supabase
npm install
npm run dev
npm test
```

`supabase/tests/espaces_et_pin.sql` vérifie l'isolement et le PIN. À lancer sur une base jetable,
jamais sur la base en ligne.

## Mise en ligne

Toujours la base **avant** le site, sinon le nouveau site appelle des fonctions inexistantes :

1. `supabase db push`
2. déployer le site
