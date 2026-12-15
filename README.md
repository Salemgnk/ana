# ANA

Commandes groupées de pain sucré, pain salé et jus. L'organisateur partage **un seul lien** dans
le groupe WhatsApp ; chaque personne y ouvre **son propre espace**, et l'organisateur obtient le
bon à envoyer au vendeur.

## Comment les espaces sont séparés

- `?s=CODE` : le lien du groupe. À la première visite, le téléphone crée un jeton secret par
  personne (`src/lib/spaces.ts`). Seul ce jeton permet de lire ou modifier ses commandes.
- `?s=CODE&admin=1` : l'organisateur, protégé par un PIN. Après 5 erreurs en 15 minutes,
  l'adresse qui essaie est bloquée.
- Les tables ne sont jamais lues directement : tout passe par les fonctions SQL de
  `supabase/migrations`.

Effacer les données du navigateur efface le jeton : la commande existe toujours côté
organisateur, mais la personne ne la retrouve plus sur son téléphone.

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
