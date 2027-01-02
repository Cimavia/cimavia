# CLAUDE.md — cimavia

Contexte auto-chargé par Claude Code. Garder **court et à jour** : toute dérive de qualité d'instruction vient d'un fichier trop long ou périmé.

## Projet

**cimavia** — application de suivi de la relation **coach ↔ athlète**, sans sport cible. Un coach crée des planifications, les diffuse à ses athlètes, échange avec eux et les facture ; l'athlète consulte ses séances, les débriefe avec médias, et discute avec son coach. Dev **solo**, assisté de Claude / Claude Code.

- Scope packages : `@cmv/*` · préfixe composants : `Cmv` (ex. `CmvButton`) · scheme Expo : `cimavia`
- Langue produit : **français d'abord**, anglais actif depuis #87-#89 — la langue du compte (`User.locale`), celle de l'appareil avant connexion

## Docs de référence (lire avant de coder)

- `CONTEXT.cimavia.md` — **glossaire métier** (termes canoniques : Coach, Athlete, Session, Plan, Feedback…). Utiliser ces termes tels quels.
- `architecture-choice.md` — **règles & conventions** d'archi (à respecter pour toute feature).
- `cahier-des-charges-mvp.md` — périmètre MVP (MoSCoW, modèle de données, non-fonctionnel).
- `dev-plan` (HTML) — plan en 8 phases P0→P7 ; l'avancement réel est l'objet `checked` (mis à jour à la main en fin de phase).
- `dette-technique.md` — **index du journal de décisions et de dette**, rangé par domaine sous `docs/dette/` : les raccourcis assumés (une ligne + lien vers l'issue, qui porte le raisonnement) et les **décisions tranchées en route** que le code ne justifie pas seul. Lire le domaine touché, pas tout le dossier ; un identifiant ou un « Tranché en #N » se cherche par `grep -rn … docs/dette/`. Tout raccourci pris s'ajoute à son domaine **au moment où on le prend** — une ligne suffit, l'issue peut attendre. Les dettes résolues partent à `docs/dette/archive.md` ; `pnpm check:dette` liste celles sans issue.

## Monorepo

```
apps/
  api/        # NestJS 12 — modules par feature
  mobile/     # Expo SDK 56 (RN ~0.85) — Expo Router + NativeWind
  web/        # React 19 + Vite — TanStack Router + Query (coach surtout)
packages/
  e2e/        # @cmv/e2e — outillage des e2e (port et base par worktree), devDependency api + web
  shared/     # @cmv/shared — types métier (DTO), schémas Zod, logique pure
  tokens/     # @cmv/tokens — design tokens → Tailwind (web) + NativeWind (mobile)
  tsconfig/   # @cmv/tsconfig — configs TS de base
```

Outils : **Turborepo + pnpm** (`pnpm@10.34.9`). Lint/format **Biome** (`2.6.6`, pas ESLint/Prettier). Tests **Vitest** (`5.1.0`). Hooks **Husky + commitlint** — Conventional Commits, **sujet en minuscule**. CI : GitHub Actions + **SonarCloud** (les 3 couches analysées, web et mobile inclus). Observabilité : **Pino → Axiom** + **Sentry** sur les 3 couches.

## Stack & versions (épinglées P0)

| Couche | Choix | Version épinglée |
|---|---|---|
| Runtime / Package manager | Node.js / pnpm | `22.22.3+` ou `24.15+` / `10.34.9` |
| Monorepo | Turborepo | `2.11.10` |
| TypeScript | strict partout | `6.0.3` (^6.0) |
| Lint/format | Biome | `2.6.6` |
| Tests | Vitest | `5.1.0` |
| Hooks | Husky / lint-staged / commitlint | `9.1.7` / `17.6.0` / `21.2.4` |
| API | NestJS | `12.4.0` |
| ORM / DB | Prisma + adapter-pg / PostgreSQL | `7.10.1` / PG **18** |
| Auth | Better Auth (`@thallesp/nestjs-better-auth`, `@better-auth/expo`) | `1.7.18` *(P1)* |
| Validation + env | Zod | `4.6.7` |
| Observabilité API | nestjs-pino / @sentry/nestjs + @sentry/profiling-node | `5.3.1` / `11.11.0` |
| Limite de débit API | @nestjs/throttler | `6.7.1` |
| Observabilité web | @sentry/react / @sentry/vite-plugin | `11.11.0` / `11.11.0` |
| Observabilité mobile | @sentry/react-native | `7.11.0` *(version épinglée par Expo SDK 56)* |
| Mobile | Expo SDK / React Native / NativeWind | `56.0.22` / `0.85.3` / `4.2.7` |
| Web | React / Vite / TanStack Router / TanStack Query / Tailwind | `19.2.7` / `8.3.6` / `1.170.46` / `5.107.1` / `3.4.19` |
| Storage médias | Scaleway Object Storage via `@aws-sdk/client-s3` + `s3-request-presigner` | `3.1164.0` *(P2)* |
| Push | `expo-server-sdk` + `expo-notifications` | — *(P3)* |
| i18n | i18next + expo-localization | — *(P1)* |

> **Note react-native** : résolu à `0.85.3` par `pnpm install` (Expo SDK 56 = RN ~0.85). `react` épinglé à `19.2.3` dans `@cmv/mobile` (version attendue par SDK 56) et `19.2.7` dans `@cmv/web`.

## Règles dures (non négociables)

1. **Multi-tenant** : un athlète a **0..N Coachs**, en direct ou via une entreprise, **un lien par couple** ; 1 Coach = N athlètes. 0 Coach = athlète **autonome**, ou qui s'auto-coache (`coachId = athleteId`, sans lien). Un Coach appartient à 0..N entreprises ; un compte **Entreprise** ne coache ni ne s'entraîne. Toute requête est **scopée à l'acteur courant** via le tenancy guard + **Prisma Client Extension** — jamais par la seule logique applicative : par **propriété**, par **droit d'accès** ou par **participation**. Deux capacités, deux scopes, **jamais un `OR`** entre elles. Couvrir par des tests e2e d'isolation. Détail : `architecture-choice.md` §6 ; un *(cible — #N)* dit ce que le code ne tient pas encore, et la PR de #N le retire.
2. **Types métier** : tout ce qui transite par l'API HTTP vit dans **`@cmv/shared`** (DTO). Pas de type métier dupliqué côté app.
3. **Design system** : composants préfixés **`Cmv`**. **Zéro `#xxxxxx`** hors `@cmv/tokens` / `theme/`. Couleurs exposées en classes `bg-cmv-*` / `text-cmv-*`.
4. **Pure shells** (mobile) : les fichiers sous `app/` sont un `_layout.tsx` (la navigation dans son composant, rien d'autre au niveau du fichier) ou un shell d'1 ligne `export { Screen as default } from "@/feature/<x>"`. Aucune logique dans `app/`.
5. **Nullable, pas de fallback silencieux** : une fonction sur données manquantes retourne `null`, jamais `0`/valeur par défaut. Le rendu gère le `null` (`—`).
6. **i18n dès le départ** : aucune string en dur dans l'UI — tout passe par i18next.
7. **Médias hors BDD** : photos/vidéos/audio → object storage (URLs signées). Postgres ne stocke que du relationnel.

Les règles **1** (SQL brut), **3**, **4** et **6** sont vérifiées par des plugins Biome (`scripts/lint-rules/`), comme `shared/` qui n'importe aucune feature (#372) et le mobile rien de `@react-navigation/*`, qu'expo-router embarque (#945), ni un `Pressable` sans rôle d'accessibilité (#896), ni un refus d'API ou un message de schéma écrit en dur (`refusal("clé")`, `schemaMessage("clé")`, #936). Une exception se déclare là où elle vit, `// biome-ignore lint/plugin/<règle>: <raison>` — jamais en élargissant le périmètre du plugin.

## Commandes

```bash
pnpm install
pnpm turbo dev                 # tous les apps
pnpm --filter @cmv/api dev     # API seule
pnpm --filter @cmv/mobile start
pnpm --filter @cmv/web dev
pnpm --filter @cmv/api exec prisma migrate dev   # migrations (local ; preview les applique au démarrage du conteneur)
pnpm --filter @cmv/api exec prisma migrate dev --create-only --name <nom>
                               # ⚠️ une migration NEUVE passe par là : `BEGIN;` … `COMMIT;` autour,
                               #    puis `migrate dev` (CONTRIBUTING.md, « Migrations Prisma »)
```

### Porte qualité

Tout doit passer avant de conclure une étape. Ces huit commandes sont celles des jobs CI que
regroupe le check *Lint + Typecheck + Test* (#683), à l'exception du `--strict`, exigé en local et pas en CI :

```bash
pnpm biome ci .                # ⚠️ PAS `turbo lint` : les 6 paquets ont désormais chacun leur
                               #    script (`biome check .`), mais turbo ne voit JAMAIS la racine —
                               #    biome.json, turbo.json, scripts/check-i18n-keys.mjs. C'est
                               #    celle-ci que lance la CI.
pnpm check:lint-rules          # les règles Biome maison mordent encore (fixtures)
pnpm turbo typecheck test
pnpm check:i18n                # doit sortir en 0
pnpm check:i18n --strict       # + les clés mortes — plus strict que la CI
pnpm check:tokens              # une classe *-cmv-* que Tailwind ne génère pas (+ son banc)
pnpm check:dette               # journal de dette : identifiants, suivi, archive
pnpm check:migrations          # squawk sur les migrations de la branche (+ son banc de fixtures)
```

E2E et builds de production, selon ce qui est touché. **Les deux sont des checks requis sur `main`** :
les builds tournent sur chaque PR (job *Builds de production*, filtré par app, images API et web
comprises — #414) ; les lancer en local sert à ne pas attendre la CI :

```bash
docker compose -f apps/api/docker-compose.test.yml up -d
docker compose -f apps/api/docker-compose.yml run --rm silo-setup
pnpm turbo test:e2e --filter=@cmv/api
pnpm --filter @cmv/web test:e2e:web   # parcours Coach dans Chromium — job CI NON requis (#627)
pnpm --filter @cmv/mobile test:e2e:mobile   # parcours Athlete, Maestro sur émulateur — NON requis (#638)
                               #    depuis WSL : CMV_ADB_SERVER=<passerelle>:5037 ; CMV_E2E_SKIP_BUILD=1 garde l'APK

pnpm --filter @cmv/web exec vite build
pnpm check:bundle              # construit les bundles web et android (sourcemaps comprises), puis
                               #    refuse un paquet chargé en deux copies (#760, #952) ; une seule
                               #    app : `pnpm check:bundle web` ou `mobile`. L'export mobile seul,
                               #    c'est `expo export` lancé DEPUIS apps/mobile : à la racine, il
                               #    échoue sans raison lisible
```

#### SonarCloud

Le quality gate sonar bloque les PRs. Il faut donc que la duplication de code soit < 3%, le 
coverage > 80% pour que le job Sonar soit vert. Je rajouterais que le coverage doit tendre au maximum
vers les 100%, la duplication vers 0% et le nombre d'issue vers 0.

## Façon de travailler (collaboration)

- **Toujours répondre en français** — y compris après un compactage de contexte, dont le résumé peut être en anglais : sa langue ne change pas celle de la réponse.
- **Plan d'abord** : pour toute feature/phase, proposer un plan et **attendre la validation** avant de coder.
- **Commits atomiques relus 1 par 1** : livrer par petits incréments cohérents, donner le commit à faire, et attendre qu'il soit relu/commité avant de continuer. Ne jamais committer/pousser sans demande explicite.
- **Kylian teste/vérifie lui-même** (migrations, e2e, uploads, app) : préparer de quoi tester ; il exécute et rapporte le résultat.
- **Actions sur interfaces web** (Cloudflare, Scaleway, SonarCloud, Synology, secrets, branch protection) = Kylian les fait — les **lister explicitement** plutôt que tenter.
- Qualité : la **porte ci-dessus** verte avant de conclure une étape — `turbo lint` seul ne suffit pas.
- Git flow, commits signés, secrets CI : voir `CONTRIBUTING.md`.

## Hébergement

- **Dev local** : PostgreSQL + **SILO** (object storage S3-compatible, fork maintenu de MinIO, tiré du miroir `ghcr.io/cimavia`) via `apps/api/docker-compose.yml`. Bucket privé créé au 1er démarrage. Aucun compte cloud requis — bascule prod = variables `S3_*` (`S3_FORCE_PATH_STYLE=true` pour SILO, `false` pour Scaleway).
- **Preview** : le **NAS** (Synology DS720+), exposé par Cloudflare Tunnel — `deploy/preview/`. Il porte les vraies données du Coach bêta depuis #260, tire la version **promue** (#266) et n'accepte que les inscriptions invitées (#263). Clever Cloud a été écarté pour ce tier le 2026-09-14, pour son coût.
- **Production** : **pas encore tranchée**. Les cibles étudiées restent Scaleway (Serverless Containers + Object Storage FR) et Clever Cloud (souverain) ; **pas de HDS** depuis [#259](https://github.com/Cimavia/cimavia/issues/259) — aucune donnée de santé demandée, usage en cadre de soins exclu par les CGU (« Tranché en #259 »). Ce qui est acquis : la portabilité tient aux variables d'environnement, rien de propriétaire.

## Hors périmètre (ne pas implémenter sans validation)

Le MVP est livré : cette liste n'est plus « après le MVP », c'est ce qui reste **à valider avant de coder**.

Résultats de compétition · paiement intégré (Stripe) · WebSocket temps réel (messagerie = async + polling/push) · **ressenti** par exercice · historique des modifications.

> Le **décompte** d'exécution par exercice, lui, est entré (#168) : l'athlète coche ce qu'il a fait et ça remonte avec le débrief. Ce n'est pas un ressenti par exercice, qui reste hors périmètre.

## README.md

- Tiens à jour le README.md avec les bonnes conventions
