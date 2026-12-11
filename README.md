# eclasify-front

Interface web d'Eclesify : **back-office des églises** et **console Super Admin**, dans une seule application.

Vite · React 19 · TypeScript · Mantine · TanStack Query · React Router.

## Démarrage

```bash
npm install
cp .env.example .env      # facultatif en développement
npm run dev               # http://localhost:5173
```

L'API (`eclasify-back`) doit tourner. En développement, Vite relaie `/api` vers `http://localhost:3000`. Pour une autre adresse :

```bash
API_PROXY_TARGET=http://localhost:3100 npm run dev -- --port 5180
```

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Vérification des types + build de production (`dist/`) |
| `npm run lint` | Lint (oxlint) |
| `npm run preview` | Prévisualiser le build |

## Espaces

| Espace | Accès | Pages |
|---|---|---|
| Connexion | Public | Téléphone + code OTP, ou e-mail + mot de passe ; inscription par e-mail |
| Inscription du ministère | Connecté, sans organisation | `/onboarding` |
| Back-office | Membre d'une organisation | `/o/:orgId` : tableau de bord, enseignements (création, envoi audio et couverture, publication, programmation, validation), séries et podcasts, à valider, branches et équipes, paramètres |
| Console Super Admin | Super Admin | `/admin` : ministères (vérifier, refuser, suspendre), pays et moyens de paiement |

« Mon profil » (menu de l'utilisateur, dans les deux espaces) : nom, e-mail, mot de passe, numéro confirmé par code. Le tableau de bord rappelle de compléter le profil tant que le nom manque.

Le menu s'adapte aux rôles : « À valider » et « Paramètres » sont réservés à l'administrateur de l'organisation.

## Design

Style inspiré des interfaces Apple : barre latérale grise pleine hauteur (espace de travail en haut, sections, utilisateur en bas), grands titres, cartes d'indicateurs sur fond gris, cartes blanches arrondies, boutons bleus arrondis, pastilles de statut douces.

- Thème Mantine : `src/theme.ts` (bleu #0071e3, police système SF Pro, rayons, champs « filled »).
- Styles globaux : `src/styles.css` (variables `--app-*`).
- Cadre commun : `src/layouts/AppFrame.tsx`. Composants : `PageHeader`, `StatCard`, `SectionCard`, `ListCard`, `StatusBadge`, `ItemIcon`.
- Graphiques : `@mantine/charts` (Recharts).

## Organisation du code

```
src/
  api/          Client HTTP (jetons, renouvellement de session), types, hooks communs
  auth/         Contexte de connexion, gardes de routes
  layouts/      Mises en page : connexion, back-office, console Super Admin
  components/   Composants partagés (envoi de fichiers, sélecteurs, badges…)
  pages/        auth/, backoffice/, admin/
  utils/        Libellés français, formats, arbre des branches, notifications
  router.tsx    Routes
```

## Notes

- Les jetons sont gardés dans `localStorage` ; la session est renouvelée automatiquement.
- L'audio est compressé côté serveur après l'envoi : la page suit son traitement jusqu'à « Prêt ».
