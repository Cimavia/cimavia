# cimavia

Application de suivi de la relation **coach ↔ athlète**, quel que soit le sport.

## Structure

```
apps/api      — @cmv/api    : NestJS 12 + Prisma 7 + PostgreSQL
apps/mobile   — @cmv/mobile : Expo SDK 56 + Expo Router + NativeWind
apps/web      — @cmv/web    : React 19 + Vite + TanStack Router/Query + Tailwind v3
packages/e2e     — @cmv/e2e     : Outillage des e2e — port et base par worktree (#630)
packages/shared  — @cmv/shared  : DTOs, schémas Zod (partagés front/back)
packages/tokens  — @cmv/tokens  : Design tokens → Tailwind (web) + NativeWind (mobile)
packages/tsconfig — @cmv/tsconfig : Configs TypeScript de base
```

## Prérequis

- Node.js 22.22.3+ ou 24.15+ — la 23 et les 24 plus anciennes sont hors de la plage de `@nestjs/schematics` 12
- pnpm 10.34.9 (`corepack enable && corepack use pnpm@10.34.9`)
- Docker (pour PostgreSQL, SILO — object storage S3-compatible, fork maintenu de MinIO — et Mailpit — serveur SMTP local)
- Pour le mobile sur **appareil physique** uniquement (débrief, médias, push) : compte
  [Expo](https://expo.dev) + `eas-cli`, un projet Firebase pour les notifications Android, et une
  adhésion à l'**Apple Developer Program** pour tout ce qui touche iOS — voir « Développer sur un
  téléphone » plus bas.

## Démarrage

```bash
pnpm install
# Variables d'env : copier les modèles et renseigner les secrets
cp apps/api/.env.example apps/api/.env       # DATABASE_URL, BETTER_AUTH_SECRET (openssl rand -base64 32), CORS_ORIGINS, SIGNUP_MODE (open en local, sans défaut), S3_* (clé dédiée créée par silo-setup), SMTP_* (Mailpit local)
cp apps/web/.env.example apps/web/.env        # CMV_API_URL, CMV_APP_ENV : servis en /config.js au démarrage, pas figés au build (#417)
cp apps/mobile/.env.example apps/mobile/.env  # EXPO_PUBLIC_API_URL (IP LAN sur appareil/émulateur, pas localhost)
# Démarrer PostgreSQL + SILO + Mailpit (apps/api) — SILO crée le bucket privé au 1er démarrage
docker compose -f apps/api/docker-compose.yml up -d   # S3 :9000, console SILO :9001, SMTP :1025, boîte Mailpit :8025
# Migrer la base
pnpm --filter @cmv/api exec prisma migrate dev
# Lancer tout
pnpm turbo dev
```

> **Dans un worktree** (`git worktree add`, herdr, Claude Code) : `pnpm install` y recopie les `.env`
> ignorés du dépôt principal, sans écraser ceux déjà là (`scripts/worktree-env.mjs`, #630).

> **Un `.env` en retard ou une migration oubliée se lisent au lancement de l'API** (#212) : une ligne
> `StartupReportService` par groupe optionnel (mail, storage, push, tick, sentry, axiom), en `warn`
> s'il manque une variable, et une ligne `error` qui nomme les migrations en attente. L'API démarre
> quand même.

> **Passage de MinIO à SILO** (#257), une seule fois sur un poste qui avait déjà le compose :
> `docker compose -f apps/api/docker-compose.yml up -d --remove-orphans`. Le service s'appelle
> désormais `silo` ; sans `--remove-orphans`, les anciens conteneurs `cimavia_minio*` restent
> là. Le volume `api_minio_data` est repris tel quel, sous son ancien nom : les médias de dev ne
> bougent pas.

## Commandes

```bash
pnpm turbo dev                           # toutes les apps
pnpm --filter @cmv/api dev               # API seule
pnpm --filter @cmv/mobile start          # Mobile seule
pnpm --filter @cmv/web dev               # Web seule
pnpm biome ci .                          # lint+format — PAS `turbo lint`, qui saute @cmv/shared
pnpm check:lint-rules                    # les règles Biome maison mordent encore (fixtures)
pnpm turbo typecheck test                # (la CI bloque aussi sur les e2e, plus bas)
pnpm check:i18n                          # clés i18n assemblées (idem — cf. plus bas)
pnpm check:i18n --strict                 # + les clés mortes — exigé en local, pas en CI
pnpm check:tokens                        # une classe *-cmv-* que Tailwind ne génère pas (#178)
pnpm check:dette                         # journal de dette : identifiants, suivi, archive
pnpm check:migrations                    # squawk sur les migrations de la branche (CONTRIBUTING.md)
pnpm check:bundle                        # bundles web et android : aucun paquet en deux copies (une seule app : `web` ou `mobile`)
pnpm --filter @cmv/api exec prisma migrate dev
# Tests e2e d'isolation multi-tenant (DB dédiée sur 5434 + SILO sur son bucket e2e).
# Un worktree a son port et sa base, dérivés de git (#630) : les e2e de deux worktrees tournent
# ensemble. Le dépôt principal et la CI gardent 3001 et cimavia_db_e2e.
cp apps/api/.env.test.example apps/api/.env.test   # une fois — rien à renseigner
docker compose -f apps/api/docker-compose.test.yml up -d
docker compose -f apps/api/docker-compose.yml run --rm silo-setup   # buckets + clé de l'API (idempotent), et vide le bucket e2e — partagé : pas pendant les e2e d'un autre worktree
# Via turbo, pas `pnpm --filter` : la tâche dépend de `^build`, et les e2e bootent le vrai
# AppModule — qui importe @cmv/shared depuis son `dist`. Sans build préalable, ça casse à l'import.
pnpm turbo test:e2e --filter=@cmv/api
# Parcours du Coach dans un navigateur (Playwright) — base à eux sur le même conteneur 5434, sans SILO
pnpm --filter @cmv/web exec playwright install chromium   # une fois, puis à chaque montée de Playwright
pnpm --filter @cmv/web test:e2e:web             # lance lui-même une API (3101) et le web (4310), décalés dans un worktree
# Parcours de l'Athlete sur un émulateur Android (Maestro) — un seul appareil démarré, Maestro installé
pnpm --filter @cmv/mobile test:e2e:mobile       # API (3151), build release `e2e` (5 à 10 min), installation, 4 flux
CMV_E2E_SKIP_BUILD=1 pnpm --filter @cmv/mobile test:e2e:mobile   # réinstalle la dernière build : flux ou seed seuls changés
CMV_ADB_SERVER=$(ip route show default | awk '{print $3}'):5037 pnpm --filter @cmv/mobile test:e2e:mobile   # WSL2, émulateur de Windows (après scripts/dev-portproxy.ps1)
# Mutation testing (Stryker) — rapport HTML dans <paquet>/reports/mutation/mutation.html
pnpm turbo test:mutation --filter=@cmv/shared   # ~4 min, puis incrémental : seul ce qui a changé repasse
pnpm turbo test:mutation --filter=@cmv/api      # la tenancy, jugée par les e2e : mêmes conteneurs, 3 workers, ~1 h 30
```

> Le **mutation testing** altère le code (une borne, un opérateur, une condition) et compte les
> mutants qu'aucun test ne voit. La tenancy doit rester à **100 %** ; `@cmv/shared` suit un
> cliquet, dont le seuil ne fait que monter (#635). Un mutant qu'aucun test ne peut tuer se
> déclare à sa ligne, `// Stryker disable next-line <mutateur>: <raison>`. La CI le fait tourner
> dans `mutation.yml`, sans check requis.

> Les **e2e navigateur** (`apps/web/e2e/`) jouent les parcours du Coach — connexion, diffusion
> d'un cycle, lecture d'un débrief, facture réglée — contre une vraie API et le bundle de
> production du web, qu'ils démarrent eux-mêmes. Leur base, `cimavia_db_web_e2e`, est créée puis
> vidée avant que l'API démarre (`packages/e2e/prepare-database.mjs`) : ils tournent en même temps que les
> e2e de l'API sans les gêner. Un serveur déjà présent sur 3101 ou 4310 n'est jamais réutilisé : la
> suite échoue en nommant le port.
> Chaque test pose ses données par l'API (`@cmv/e2e/seed`), sous des adresses à lui, et
> cherche ses éléments par leur libellé tiré de `fr.json`, jamais par du texte en dur. Un échec
> laisse une trace : `pnpm --filter @cmv/web exec playwright show-trace <test-results/…/trace.zip>`.
> Pourquoi ces choix : « Tranché en #627 ».

> Les **e2e mobiles** (`apps/mobile/e2e/`) jouent ceux de l'Athlete — connexion, séance du jour,
> débrief, réponse au Coach — dans la build release de la variante `e2e` (`fr.cimavia.app.e2e`),
> que la suite construit, installe puis retire. Playwright y porte l'API, le seed et le rapport ;
> l'écran, c'est [Maestro](https://maestro.dev) (`curl -fsSL https://get.maestro.mobile.dev | bash`,
> ou `MAESTRO_BIN`), sur les flux YAML de `e2e/flows/`. Le `android/` du dev client est mis de
> côté le temps du build, puis remis. Un échec laisse les captures de Maestro dans
> `apps/mobile/test-results/`. Pourquoi ces choix : « Tranché en #638 ».

> Les e2e tournent contre le **SILO du docker-compose** (bucket `cimavia-media-e2e`) : sans
> storage réel, le flux d'upload des médias ne serait pas couvert. Le cas « storage non
> configuré → 503 » est, lui, couvert par le test unitaire de `StorageService`.

> Les e2e n'ont **pas** de SMTP : `.env.test` ne porte aucune variable `SMTP_*`, donc `MailService`
> s'y déclare non configuré et rien ne part. C'est voulu — un envoi ne conditionne aucune réponse
> HTTP (il ne lève jamais), et le comportement « non configuré » est couvert par son test unitaire.

> **Lire les e-mails en dev** : tout ce que l'API envoie atterrit dans **Mailpit**, sur
> <http://localhost:8025>. Rien n'est jamais relayé vers une vraie adresse — c'est ce qui rend
> sûr de tester une réinitialisation de mot de passe sur une base de démonstration.

> ⚠️ La suite **TRUNCATE toutes les tables** à l'ouverture. `.env.test` doit donc pointer sur la
> base jetable du `docker-compose.test.yml` (5434), jamais sur celle de dev ni sur celle de preview — d'où le
> modèle à copier tel quel, et le refus de démarrer si le nom de base ne finit pas par `_e2e`.

> **Où écrire un e2e** : dans le module de son domaine, `apps/api/test/isolation/<domaine>.ts`, ou
> dans un nouveau module : l'entrée `isolation.e2e-spec.ts` les charge tous, sans liste à tenir. Les
> acteurs et les données de base viennent de `apps/api/test/support/`. Un module n'est pas une spec,
> et n'a donc aucun hook de niveau fichier. Pour lancer un seul domaine, on filtre par titre :
> `pnpm --filter @cmv/api exec vitest run --config vitest.config.e2e.ts -t "Rappels du coach"`
> (une fois `@cmv/shared` compilé). `-t` est une **regex** : on coupe le titre avant sa
> parenthèse, sinon « (#44) » ne correspond à rien et tout est sauté, en vert. Pourquoi une seule
> spec : « Tranché en #625 ».

### Clés i18n assemblées

Une clé écrite en dur est vue par TypeScript et par i18next. Une clé **assemblée** ne l'est par
personne :

```ts
t(`reminder.toast.${reminder.status}`)
```

Renommer `reminder.toast.DONE`, ou ajouter une valeur à `ReminderStatus` sans clé correspondante :
typecheck vert, tests verts — et l'UI affiche `reminder.toast.ARCHIVED` en clair, en production.

`pnpm check:i18n` (dans la CI) est le filet sous cette famille de bugs. Pour qu'il puisse vérifier
les valeurs derrière le trou, chaque fichier qui assemble une clé les **déclare**, sous ses imports :

```ts
// i18n-values reminder.toast: ReminderStatus, created, snoozed
```

Chaque terme est soit un **enum** (`export const X = { … } as const`, résolu automatiquement), soit
une valeur littérale. Sans annotation, le script signale le préfixe comme non vérifié plutôt que de
deviner. `--strict` fait aussi échouer sur les clés jamais mentionnées.

## Développer sur un téléphone (débrief, médias, notifications)

L'émulateur suffit pour les écrans. Il ne suffit **pas** pour les médias (appareil photo) ni pour
les notifications push (aucun service de notification). Sur appareil physique, deux règles
gouvernent tout le reste.

**1. Le téléphone n'est pas ta machine.** Toute URL qu'il reçoit doit être valable *pour lui* :
`localhost`, pour lui, c'est lui-même. Les quatre variables suivantes doivent porter l'**IP LAN**
de ton poste (`hostname -I`, ou `ipconfig` sous Windows) :

| Variable | Fichier | Pourquoi |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `apps/mobile/.env` | l'app appelle l'API |
| `BETTER_AUTH_URL` | `apps/api/.env` | Better Auth signe ses sessions pour cette origine |
| `BETTER_AUTH_TRUSTED_ORIGINS` | `apps/api/.env` | y ajouter `http://<ip>:8081` (Metro) |
| `S3_ENDPOINT` | `apps/api/.env` | ⚠️ l'API **signe** les URLs d'upload avec — et c'est le **téléphone** qui les appelle, l'octet ne passant jamais par l'API |

`S3_ENDPOINT` est le piège : avec `localhost:9000`, l'API répond 201 avec une URL signée
parfaitement valide… que le téléphone ne peut pas joindre. L'échec est silencieux côté serveur.
En production le problème disparaît (Scaleway est une adresse publique).

**2. Un module natif impose un rebuild.** Le code JS se recharge à chaud (`r` dans Metro), mais
`expo-notifications`, `expo-image-picker`, `expo-device`… vivent dans le binaire. Après ajout
d'une dépendance native : `pnpm build:dev:android` ou `pnpm build:dev:ios` depuis `apps/mobile`,
puis désinstaller l'ancienne app avant d'installer le binaire. La règle vaut **des deux côtés** —
un module natif est dans le binaire quel que soit l'OS. Symptôme d'un build périmé :
`Cannot find native module 'X'`, suivi d'une cascade de `Route is missing the required default
export` (l'import qui lève casse le routing entier — une seule cause, pas dix).

### Variantes d'app (faire cohabiter les builds)

Chaque profil de build a son **identifiant natif** et son **scheme** propres — sinon l'OS voit une
seule et même app : l'installation de l'une écrase l'autre, et le lien du QR code de Metro est
capté par la mauvaise (symptôme : scanner le QR ouvre le build interne sur son bundle embarqué au
lieu du serveur local). `apps/mobile/app.config.ts` dérive les trois champs de `APP_VARIANT`,
posé par l'environnement EAS du profil (voir *Correctifs sans rebuild*) ; sans la variable
(`expo start`, `expo run:*`) on est en `development` :

| `APP_VARIANT` | Nom | Identifiant natif | Scheme |
|---|---|---|---|
| `development` | cimavia (dev) | `fr.cimavia.app.dev` | `cimavia-dev://` |
| `preview` | cimavia (preview) | `fr.cimavia.app.preview` | `cimavia-preview://` |
| `production` | cimavia | `fr.cimavia.app` | `cimavia://` |

`scheme`, `ios.bundleIdentifier` et `android.package` ne vivent donc **que** dans `app.config.ts` —
ne pas les redéclarer dans `app.json`. Les trois schemes sont des origines de confiance Better Auth
(`apps/api/src/config/origins.ts`) ; le client mobile lit le sien via `Constants.expoConfig.scheme`.
`slug` et `extra.eas.projectId` restent communs : un seul projet EAS, plusieurs app ids.

### Builds iOS (TestFlight pour la bêta)

Rien n'est versionné ici : tout vit chez Apple et chez Expo. `eas build --platform ios` tourne sur
un worker macOS, **aucun Mac ni aucun iPhone n'est requis** pour construire — seul `expo run:ios`
demande un Mac.

| Profil | Distribution | Arrive sur l'iPhone par | Sert à |
|---|---|---|---|
| `development` | `internal` | un lien EAS, UDID enregistré | le dev client, branché sur Metro |
| `preview` | `internal` | un lien EAS, UDID enregistré | un build interne ponctuel |
| `testflight` | `store` | l'app TestFlight | **la bêta** |
| `production` | `store` | l'App Store | la mise en vente, plus tard |

`testflight` étend `preview` : même variante (`fr.cimavia.app.preview`), même API (`api-preview`). Seule
la signature change, et avec elle le chemin jusqu'au téléphone.

**Envoyer un build de bêta** — depuis `apps/mobile`, identifiant Apple demandé au premier envoi :

```bash
pnpm build:testflight:ios
```

Le script passe `--auto-submit`, et ce n'est pas un confort : `eas submit` lancé SEUL lit
l'identifiant iOS dans `app.config.ts` sans `APP_VARIANT`, retombe sur la variante `development` et
vise `fr.cimavia.app.dev`. `--auto-submit` reprend celui du build qui vient de sortir. Le premier
envoi crée la fiche App Store Connect de `.preview`, distincte de la future app de production.

**Depuis la promotion** — la case « Lancer aussi les builds mobiles » du workflow *Promotion —
preview* lance, une fois le NAS confirmé, trois builds depuis le commit promu : `development` et
`preview` Android, `testflight` iOS avec `--auto-submit`. Le run ne les attend pas : les liens
expo.dev sont dans son résumé. Décochée par défaut, le plan EAS gratuit ne permettant que 30 builds
par mois, dont 15 sur iOS. L'envoi TestFlight y est non interactif : il lui faut l'`ascAppId` de
`eas.json` et une clé API App Store Connect déposée chez Expo (`CONTRIBUTING.md`, *Identifiants de
build mobile*), là où le poste demande les identifiants Apple.

**Ajouter un testeur** — interne uniquement, dans App Store Connect :

1. *Utilisateurs et accès* → inviter son adresse Apple ;
2. une fois le build traité par Apple, *TestFlight* → groupe interne → l'y ajouter ;
3. le testeur accepte l'invitation d'équipe, installe l'app **TestFlight**, puis cimavia depuis
   celle-ci.

Pas de lien public : il est réservé aux testeurs **externes**, dont le premier build passe par une
revue Apple qui applique les consignes de l'App Store — et l'app ne sait pas encore supprimer un
compte (#256). Un testeur interne n'a aucune revue, mais il devient **utilisateur de ton compte App
Store Connect** : choisis-lui le rôle le plus restreint. Un build TestFlight expire au bout de
90 jours ; iOS 16.4 minimum sur le téléphone.

**Le dev client reste en ad hoc.** `development` et `preview` signent le binaire pour une liste
d'appareils identifiés par **UDID** — le piège qui n'a pas d'équivalent Android :

```bash
eas device:create                 # une fois par iPhone, AVANT son premier build
pnpm build:dev:ios                # depuis apps/mobile
```

Un appareil ajouté **après** ne peut pas installer un binaire déjà signé : il faut reconstruire.

Laisse `eas build` créer les identifiants — les trois app ids (`fr.cimavia.app`, `.dev`,
`.preview`), le certificat de distribution, les profils de provisionnement et la clé APNs. Les
fabriquer à la main dans le portail Apple est le piège symétrique du keystore Android.

### Correctifs sans rebuild (updates EAS)

Un correctif **JS** atteint les téléphones par le réseau, sans build ni traitement Apple (#287).
Tout ce qui est natif — module, plugin, permission, identifiant, **`eas.json`** — exige toujours un
build : `expo-updates` compare une empreinte native (`runtimeVersion`) et ne sert un update qu'aux
binaires qui ont la même. Seuls les binaires construits **après** #287 savent en recevoir.

**Les variables vivent dans les environnements EAS**, pas dans `eas.json` : `eas update` ne lit pas
les blocs `env` des profils. Chaque profil nomme son `environment` ; `testflight` hérite de
`preview`. Toutes sont publiques (inlinées dans le bundle), sauf le jeton Sentry :

| Variable | `development` | `preview` | `production` |
|---|---|---|---|
| `APP_VARIANT` | `development` | `preview` | `production` |
| `EXPO_PUBLIC_API_URL` | — | `https://api-preview.cimavia.fr` | — *(#255)* |
| `EXPO_PUBLIC_WEB_URL` | — | `https://app-preview.cimavia.fr` | — *(#255)* |
| `EXPO_PUBLIC_SENTRY_DSN` | ✓ | ✓ | ✓ |
| `SENTRY_AUTH_TOKEN` | secret | secret | secret |

`eas env:list --environment preview` pour les relire, `eas env:set` pour les changer. Sans les deux
URL, `app.config.ts` refuse `preview` et `production` — build comme update.

**Ce qu'on a le droit de publier** : des correctifs seulement (consigne Apple 2.5.2). Aucun `feat`
mobile entre le tag du binaire installé et celui qu'on publie — la sortie doit être vide :

```bash
eas build:list --channel preview --limit 1        # version du dernier binaire preview
git log --format=%s v<binaire>..v<publié> -- apps/mobile packages/shared packages/tokens | grep '^feat'
```

**Publier** — depuis le tag **promu sur le NAS**, jamais depuis `main` : l'API de preview tourne
cette version-là, le JS doit parler la même.

```bash
git checkout v1.6.1                              # le tag promu
pnpm install --frozen-lockfile
cd apps/mobile
SENTRY_AUTH_TOKEN=… pnpm ota:preview             # canal preview, puis sourcemaps Sentry
```

Le script refuse un `HEAD` hors tag, un arbre modifié ou un jeton absent. Le téléphone télécharge
l'update au lancement suivant et l'applique **au lancement d'après** : il faut fermer l'app deux
fois. L'écran de panne, lui, l'applique tout de suite (bouton « Relancer »).

**Annuler** — c'est le développeur qui décide :

```bash
eas update:list --branch preview                            # retrouver le groupe précédent
eas update:republish --group <id> --destination-channel preview   # le republier
eas update:roll-back-to-embedded --channel preview              # ou revenir au JS du binaire
```

Le plan gratuit sert 1 000 utilisateurs actifs par mois, sans dépassement : au-delà, les updates
cessent. Dans Sentry, la release reste celle du binaire ; c'est le contexte `ota_updates` d'un
événement qui dit quel update tournait.

### Notifications push (Android et iOS)

Les deux plateformes passent par Expo, mais **pas par le même transport** : Firebase Cloud
Messaging côté Android, APNs côté iOS. Rien de tout ça n'est dans le dépôt, sauf le fichier
Firebase.

**Android — Firebase.** Deux fichiers **distincts**, à ne pas confondre :

- `google-services.json` (Firebase → Paramètres → app Android) → se dépose dans `apps/mobile/`,
  référencé par `app.json` (`android.googleServicesFile`). Ne s'uploade **nulle part**. Il doit
  contenir un client **par variante** (`fr.cimavia.app`, `.dev`, `.preview`) : déclarer chaque
  package dans Firebase, puis re-télécharger le fichier — un package manquant fait **échouer le
  build** (`No matching client found for package name`) ;
- la **clé de compte de service** (Firebase → Paramètres → Comptes de service → Générer une clé
  privée) → expo.dev → Credentials → Android → **FCM V1**. La section n'apparaît qu'après le
  premier build.

Laisse `eas build` générer le keystore (ne pas passer par l'assistant « New Application
Identifier » d'expo.dev). `EXPO_ACCESS_TOKEN` reste optionnel : les push partent sans.

**iOS — APNs.** Aucun fichier à déposer dans le dépôt, et **aucun équivalent de
`google-services.json`** : une **clé APNs** (`.p8`, générée dans le portail Apple) suffit, déposée
chez Expo → Credentials → iOS. `eas build` la crée tout seul si tu le laisses faire, ce qui est la
voie recommandée. Une clé vaut pour **toutes** les app ids d'un même compte Apple, là où Firebase
exige un client par variante.

L'entitlement `com.apple.developer.usernotifications.time-sensitive` d'`app.json` est ce qui
autorise la bannière du minuteur de séance **téléphone verrouillé**. Et `usePushToken` demande la
permission avec `allowAlert` : sans cette option, iOS accorde la permission **sans bannière** et le
push arrive sans que rien ne s'affiche (#134).

### Cas particulier WSL2 + Docker Desktop

Configuration asymétrique et source de tous les pièges : **l'API et Metro tournent dans WSL**,
**SILO tourne côté Windows** (Docker Desktop). Le mode réseau change donc qui est joignable :

- **NAT** (défaut — *recommandé*) : Windows possède l'IP LAN, donc Docker Desktop expose SILO
  nativement. Seuls les ports de WSL ont besoin d'un relais :
  `powershell -ExecutionPolicy Bypass -File scripts\dev-portproxy.ps1` (**admin**) — **à rejouer
  après chaque `wsl --shutdown`**, l'IP de WSL change ;
- **mirrored** : l'inverse — WSL possède l'IP, l'API est directement joignable mais **SILO
  devient inaccessible au téléphone**. À éviter tant que le storage est sous Docker Desktop.

Le téléphone vise **toujours l'IP LAN de Windows**, jamais le `172.x` de WSL (adresse interne).

**Metro annonce le mauvais hôte.** Par défaut Metro publie son IP WSL (`172.x`) dans le QR — le
téléphone ne la résout pas (« unable to resolve host »). Poser `REACT_NATIVE_PACKAGER_HOSTNAME`
= l'IP LAN Windows dans **`apps/mobile/.env.local`** (voir `.env.example`) : `pnpm dev:mobile`
annonce alors la bonne adresse, sans préfixer la commande. À mettre à jour si l'IP LAN change
(DHCP). ⚠️ Bien un `.env.local`, pas `.env` : Expo SDK 56 refuse les variables non-`EXPO_PUBLIC_`
hors `.env.local`.

Trois obstacles rencontrés, dans l'ordre où ils mordent :

1. **Pare-feu Windows** — ouvrir les ports (**admin**) :
   ```powershell
   New-NetFirewallRule -DisplayName "cimavia dev" -Direction Inbound -Protocol TCP -LocalPort 3000,8081,9000 -Action Allow
   ```
2. **Règles de blocage Docker Desktop** — Windows en crée quand on répond « Annuler » à son
   invite, et **un blocage l'emporte sur une autorisation** : SILO reste injoignable malgré la
   règle ci-dessus. À désactiver (**admin**) :
   ```powershell
   Get-NetFirewallRule -Direction Inbound -Action Block -Enabled True |
     Where-Object { ($_ | Get-NetFirewallApplicationFilter).Program -like '*com.docker.backend.exe*' } |
     Disable-NetFirewallRule
   ```
3. **Conteneurs à redémarrer après tout changement de réseau** (`wsl --shutdown`, bascule de mode) :
   leurs redirections de ports ont été posées dans l'ancien réseau et ne mènent plus nulle part.
   `docker compose -f apps/api/docker-compose.yml restart` — sinon les symptômes trompent
   (`Connection terminated unexpectedly` de Postgres, qui ressemble à un bug applicatif).

Vérification, depuis le navigateur **du téléphone** — c'est le seul test qui compte, celui depuis
le PC étant un faux négatif en mode *mirrored* :

- `http://<ip>:3000/health` → l'API répond ;
- `http://<ip>:9000/minio/health/live` → **page blanche = succès** (200, corps vide). SILO a gardé
  les routes `/minio/*` de MinIO, d'où le chemin.

## Conventions

- Lint/format : **Biome**, plus des règles maison en GritQL (`scripts/lint-rules/`) qui tiennent quatre règles dures : pas de SQL brut, pas de couleur hex hors tokens, des routes mobiles réduites au shell, pas de texte en dur dans le JSX — une règle de contraste : une couleur d'état n'écrit du texte que dans sa nuance `-on` (#218) — une règle d'accessibilité : un `Pressable` du mobile déclare son rôle (#896) — deux règles de langue : un refus de l'API et un message de schéma se nomment (#936) — et deux règles d'architecture : `shared/` n'importe aucune feature (#372), le mobile rien de `@react-navigation/*`, qu'expo-router embarque dans sa propre copie (#945). Une exception se déclare dans le code, `// biome-ignore lint/plugin/<règle>: <raison>`, et `pnpm check:lint-rules` vérifie sur des fixtures que chaque règle signale encore ce qu'elle doit
- Tests : **Vitest** sur les quatre paquets, mobile compris (pas de `jest-expo`) ; la couverture est mesurée partout et remontée à SonarCloud
- Performance : deux budgets, tenus par la suite et par le build. Les **routes de liste** de l'API émettent un nombre de requêtes SQL figé, identique sur un petit et un grand jeu de données (`apps/api/test/isolation/query-budget.ts`) — un N+1 fait rougir les e2e. Le **bundle web** a une taille plafonnée, au premier affichage et au total (`apps/web/bundle-budget.ts`) — un dépassement fait échouer `vite build`. Un budget se relève à la main, dans la PR qui le justifie (#629)
- Commits : **Conventional Commits** (sujet en minuscule, signés)
- Composants design system : préfixe `Cmv`
- Packages : scope `@cmv/*`
- Auth : **Better Auth** (email/mot de passe) sur les 3 couches ; sur `user`, les capacités `isCoach` / `isAthlete` (cumulables) ou `isCompany` (exclusive, compte Entreprise), `role` (persona d'affichage, déduit, jamais un droit) et `locale`
- Inscription : **l'environnement déclare qui peut s'y inscrire** — `SIGNUP_MODE` (`open` | `invitation`) **sans valeur par défaut**, l'API refuse de démarrer s'il se tait. En `invitation`, seules entrent une adresse **invitée** (toute invitation est nominative depuis #390) ou listée dans `SIGNUP_ALLOWED_EMAILS` — la porte de ceux que personne n'invite : un coach sans entreprise, et toute **Entreprise**, dont une invitation n'ouvre jamais l'inscription (#601). Le refus tombe avant la création, en **403**. Pour la même raison, `/docs` (Swagger) n'est monté qu'hors `NODE_ENV=production` : toute image le ferme, `pnpm dev` le garde
- Vérification d'adresse : **l'inscription n'ouvre pas de session** — Better Auth envoie un lien (24 h) et refuse la connexion en **403** tant qu'il n'a pas servi, en renvoyant le lien au passage. Le lien est construit par l'API (`EmailVerificationMailer`) et ramène sur la page web `/verify-email`, dont l'origine (`WEB_URL`) est ajoutée d'office aux origines de confiance. Une adresse déjà inscrite reçoit la même réponse qu'une neuve, et son propriétaire un e-mail ; si ce compte n'a jamais été confirmé, son mot de passe est effacé et « mot de passe oublié », qui confirme l'adresse, permet de le reprendre (#270)
- Multi-tenant : isolation à la couche données (tenancy interceptor + Prisma Client Extension) — voir `docs/architecture-choice.md` §6
- i18n : **i18next** dès le départ, aucune string en dur (FR et EN, `check:i18n` tient `en.json` aligné sur `fr.json` ; la langue est celle du compte, `User.locale`, et celle de l'appareil avant connexion). Un placeholder qui montre un **exemple** commence par « Ex. » (« ex. » derrière une consigne) — sinon il se lit comme une valeur saisie (#526) ; une consigne (« Rechercher un athlète… ») reste telle quelle
- Refus de l'API : un 4xx se **nomme**, `new NotFoundException(refusal("plan.notFound"))`, et son texte vit dans `apps/api/src/problem/locale/` (`fr.ts` donne la forme, une clé sans anglais ne compile pas). Le filtre d'exception le rend dans la langue d'`Accept-Language`, que les deux apps envoient toujours ; logs et Sentry gardent le français. Un message de schéma Zod passe par `schemaMessage("…")` (`@cmv/shared`). Une phrase écrite en dur est refusée par Biome (#936)
- Documents légaux : politique de confidentialité, mentions légales, conditions d'utilisation et suppression du compte sont des **pages statiques** (`apps/web/legal/<langue>/<document>.html`), rendues au build par `apps/web/legal-pages.ts` et servies par nginx sous `/legal/` — hors de la SPA, seul chemin exempté de Cloudflare Access en preview. Les apps y renvoient par `legalDocumentUrl` (`@cmv/shared`) ; un document ajouté s'inscrit dans `LEGAL_DOCUMENTS` (#778). Chaque document existe en français et en anglais ; le français prévaut, et un test refuse une version qui change sans l'autre (#938). Un texte ne renvoie qu'à un autre document, par son nom nu ; seule exception, le lien vers `/account/delete`, où s'achève la suppression (#795)
- Argent : montants en **centimes entiers** (`amountCents`), jamais de float ; formatage localisé par `formatMoney` / `formatInvoicePeriod` (`@cmv/shared`) — source unique, pas de calcul dans le JSX
- Médias : object storage privé, **URLs signées** (PUT à l'envoi, GET à la lecture) ; le binaire ne transite jamais par l'API. L'API délivre un **ticket** dont le mode dépend de la seule taille : un PUT unique sous 80 Mo, un **envoi découpé** au-delà (`CreateMultipartUpload` → une URL signée par part de 10 Mio → clôture serveur). Le seuil n'est pas cosmétique — le bord réseau refuse tout corps de plus de 100 Mo (mesuré). Les ETags sont relus côté serveur par `ListParts`, jamais fournis par le client. Voir `docs/dette/debrief-et-medias.md` §« Envoi découpé des médias »
- Notifications : **persistées + poussées** (mêmes déclencheurs, `NotificationService`) ; la base stocke le `type`, la cible et les paramètres (`actorName`, `subjectLabel`) — **jamais le libellé rendu**, qui est construit à l'affichage via `NOTIFICATION_LABEL_KEY` (`@cmv/shared`) + i18next
- Rappels : outil **privé du coach** (scopé `coachId` seul, 403 pour l'athlète) ; « dû » est **calculé à la lecture** (`isReminderDue`), et un rappel dû remonte dans le centre de notifications comme entrée **non persistée** (`REMINDER_DUE`, id préfixé `reminder:`). Repousser un rappel (`PATCH /reminders/:id`) **efface son `readAt`** dès que l'échéance bouge : `readAt` dit « vu à cette échéance-là », sans quoi le rappel reviendrait déjà lu et son badge ne s'allumerait jamais. L'écran mobile n'est **pas un onglet** : il vit sous `app/reminders/`, atteint depuis la tuile du tableau de bord coach, garde de capacité dans le `_layout`. Ses deux segments ont chacun leur route (#106) : les rappels à traiter d'un bloc (`GET /reminders/pending`, bornés à 100, sans page suivante), l'historique **par pages** (`GET /reminders/handled`, curseur `(updatedAt, id)`, dédoublonné côté client par `boxOfPages` comme la boîte des débriefs) ; leurs totaux viennent de `GET /reminders/summary`, jamais des lignes chargées
- Rappels automatiques : générés par un **tick externe** (`POST /internal/reminders/tick`, secret partagé + workflow `schedule`) — un cron in-process ne se déclencherait pas sur du scale-to-zero. Le tick ouvre un **contexte tenant par coach** plutôt que de contourner l'extension Prisma ; l'idempotence vit dans un index unique et dans `pushedAt`, pas dans le code. Un rappel généré porte un `reason` (enum) et **aucune note** : l'API ne fabrique jamais de libellé
- Conservation bornée : le **même tick** purge ce qui a cessé de servir — notifications lues et rappels traités après 180 jours (#76, #107), invitations sans suite 30 jours après leur expiration, sessions expirées, comptes jamais confirmés 7 jours après la dernière inscription ou le dernier lien envoyé à leur adresse (#944, par le chemin d'effacement, jamais par une suppression brute). Pas de second cron ; les durées vivent dans `apps/api/src/util/retention.util.ts`, et la politique de confidentialité les annonce
- Appels HTTP communs web↔mobile : `create<X>Api(api)` dans `@cmv/shared` (routes + clés de cache partagées, client injecté par chaque app) — pas de duplication, pas d'exclusion Sonar

Voir `docs/architecture-choice.md` pour les règles d'archi détaillées, et
`CONTRIBUTING.md` pour le workflow de contribution (git flow, commits signés,
secrets CI, observabilité). Une faille de sécurité se signale en privé, jamais
par une issue : voir `SECURITY.md`.
