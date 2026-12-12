# Contribuer à cimavia

Workflow de développement et conventions opérationnelles. Pour les règles
d'architecture, voir `docs/architecture-choice.md`.

**Une faille de sécurité ne s'ouvre pas en issue** : le dépôt est public. Elle se
signale en privé, selon `SECURITY.md`.

## Git flow (GitLab Flow)

Merge unidirectionnel `feature/* → main → preview → production` (jamais en sens inverse).

- `main` : branche de dev, **protégée** (ruleset « Main ») — PR obligatoire, les quatre checks
  ci-dessous verts requis, commits signés, ni force-push ni suppression. Le push direct, autorisé
  jusqu'en #130, ne l'est plus : une porte qu'on peut contourner ne garde rien.
- `preview` / `production` : cibles de promotion **fermées** (ruleset « Production ») — ni PR, ni
  push, pas même le tien : suppression et force-push interdits, commits signés, et « Restrict
  updates » dont la **seule exception est l'App de release**. Elles n'avancent qu'en fast-forward,
  par la promotion d'une version (voir *Versions et releases*). `preview` pointe sur ce qui tourne
  chez le Coach bêta (#266).

CI (`.github/workflows/`) :

- `ci.yml`, job **`Lint + Typecheck + Test`** — l'**agrégateur** de quatre jobs parallèles (#683),
  dont il lit le résultat : il échoue si l'un d'eux n'a pas réussi, sauté compris. Les quatre :
  - `Lint + Typecheck` — commitlint sur les commits de la PR (#416), Biome, `check:lint-rules`,
    `check:dette`, `check:migrations` (squawk, sur les PR — #628), `turbo typecheck`, `check:i18n`,
    `check:tokens` (#178) ;
  - `Tests web`, `Tests mobile` — chacun sa suite Vitest, sur son runner ;
  - `Tests hors web et mobile` — `@cmv/shared`, les tests unitaires de l'API, `@cmv/e2e`. Le
    filtre exclut plutôt qu'il ne liste : un nouveau paquet testé y entre d'office, mais son lcov
    se déclare à la main (upload du job, job Sonar, `sonar-project.properties`).

  Sous un seul `turbo test`, les quatre suites se disputaient les 4 vCPU du runner. Seul
  l'agrégateur est requis : les quatre jobs peuvent changer de nom ou de découpage sans toucher au
  ruleset.
- `ci.yml`, job **`E2E (isolation multi-tenant)`** — les e2e de l'API (359 en #257), contre un Postgres
  et un SILO jetables montés par les composes du dépôt. Ils portent la couverture réelle de la couche
  API (~89 %) : ses douze tests unitaires n'en couvrent que 3,5 %. Bloquant.
- `ci.yml`, job **`SonarCloud Analysis`** — qualité, sécurité et **couverture des quatre paquets**
  (`@cmv/shared`, API, web, mobile). Rapatrié depuis `sonar.yml` en #57 : Sonar veut tous les lcov
  dans UN scan, or ils naissent dans les jobs ci-dessus — les mettre dans le même run rend
  l'ordre déterministe, là où un artefact ne traverse pas deux workflows sans course. Il n'exécute
  **aucun test** (#318) : il attend les trois jobs de tests et `e2e`, et analyse les lcov qu'ils lui
  passent en artefact. La mesure vient donc de l'exécution qui a gardé la porte, pas d'une seconde.
  Si un job de tests échoue, ce job est **sauté** — ce qui passe pour un check requis : c'est
  l'agrégateur `Lint + Typecheck + Test` qui bloque alors la PR.
  Le job **échoue si la Quality Gate échoue** (`sonar.qualitygate.wait`) : sans cette option il
  sortait en 0 quoi que dise la porte, et ne vérifiait donc que l'envoi du scan.
- `ci.yml`, job **`Builds de production`** — sur PR seulement : construit l'image API et l'image web
  sans les pousser, et l'export Expo android, pour les seules apps que la PR touche (#414).
  `pnpm check:bundle` y refuse un paquet chargé en deux copies, dans le bundle mobile comme dans
  celui du web, reconstruit hors de l'image pour lire ses sourcemaps (#760, #952). Une app
  non touchée est sautée et le job reste vert : il peut donc être requis sans bloquer une PR de doc.

Les trois premiers (et les quatre jobs de l'agrégateur) tournent sur chaque **PR vers `main`**, et
sur `main` au seul **commit de release** (#318) : le merge d'une feature n'est pas rejoué, sa PR à jour de `main` a déjà testé
l'arbre exact qui atterrit. Rien sur les branches de promotion : elles ne reçoivent que des commits
déjà passés par `main`, et `promote-preview.yml` vérifie que ces trois checks sont verts **sur le
commit de release** avant d'envoyer quoi que ce soit. `Builds de production` n'en fait pas partie :
il ne tourne pas sur `main`, où `api-image.yml` et `web-image.yml` construisent les images et les
démarrent. Conséquence : entre deux releases, `main` n'a pas de
statut Sonar propre, et c'est l'analyse de la release qui juge l'ensemble des PR mergées depuis la
précédente — elle peut rougir sur leur union alors que chacune était verte.

> Ces libellés sont ceux des **jobs**, et c'est sous ce nom exact que les rulesets les exigent —
> pas sous le nom du workflow. Renommer un job décroche donc la porte qui le référence : le check
> requis n'arrive jamais et la PR reste bloquée sur « Waiting for status to be reported ». Tout
> renommage se répercute dans le ruleset « Main » (Settings → Rules) **et** dans la liste des
> checks de `promote-preview.yml`, qui refuserait sinon toute promotion.

**La carte de la chaîne** — [`docs/chaine_de_livraison.html`](docs/chaine_de_livraison.html) décrit
la chaîne entière, du poste au NAS : workflows, checks, tâches planifiées, secrets. Une PR qui
touche un workflow, une action de `.github/actions/`, un check requis ou une étape de la livraison
la met à jour **dans la même PR** : relevée après coup, elle avait dérivé sur une dizaine de points
entre la 1.5.1 et la 1.8.1 (#462).

**Images tierces** — `mirror-images.yml` copie SILO et son client `mc` dans `ghcr.io/cimavia` (paquets
**publics**), pour que les composes les tirent de là : une panne de quay.io ou de Docker Hub ne bloque plus
l'E2E (#257). Il tourne au merge de son fichier, chaque lundi, et à la main pour une version précise.
Chaque lundi, il ouvre aussi l'issue `[silo-version]` si un compose épingle une version plus ancienne
que la dernière publiée : Dependabot ne comprend pas les tags `RELEASE.…` et ne le ferait pas.

**Version de pnpm** — `pnpm-version.yml` compare chaque lundi `packageManager` à la dernière version
publiée de la **même majeure**, et ouvre l'issue `[pnpm-version]` si le dépôt est en retard (#461) :
aucun autre outil ne suit pnpm (voir *Mises à jour des dépendances*). L'issue donne la date de
publication, pour appliquer à la main les 7 jours de Dependabot, sauf correctif de sécurité, et la
commande qui liste les endroits à monter ; `pnpm install` doit laisser le lockfile inchangé. Une
majeure n'est jamais signalée : elle change le format du lockfile, c'est une décision à part. Il
tourne aussi au merge de son fichier, et à la main.

**Mise en place et bornes des jobs** (#413) :

- les jobs de `ci.yml` appellent `$/.github/actions/setup` après leur checkout : pnpm, Node,
  `pnpm install --frozen-lockfile --ignore-scripts`, `prisma generate`. Un changement
  d'installation se fait là, une fois ;
- les versions n'y sont pas écrites : pnpm vient de `packageManager` (`package.json` racine), Node
  de `.nvmrc`. Monter l'un ou l'autre, c'est changer ce fichier-là. Les `Dockerfile` lisent pnpm
  et turbo dans `package.json` (`scripts/docker-versions.mjs`, #479), mais épinglent encore
  `node:22` à part ;
- chaque job porte un `timeout-minutes`, autour de trois fois sa durée observée, mesure en
  commentaire : sans lui, un job bloqué occupe un runner six heures ;
- tous les jobs tournent sur `ubuntu-26.04`, épinglé : passer à une autre version d'Ubuntu est
  une PR, pas une bascule décidée par GitHub.

**Sécurité des workflows** — `zizmor.yml` audite `.github/` à chaque PR qui y touche, au merge, et
chaque lundi (#401). Les constats vont dans *Security → Code scanning* et s'annotent sur la PR ;
ce n'est **pas** un check requis. Ce qu'il vérifie, et qu'un nouveau workflow respecte d'emblée :

- `permissions: {}` au niveau du workflow, et chaque job déclare les siens, **commentés** ;
- `persist-credentials: false` sur tout checkout qui ne pousse rien ;
- aucune expression `${{ … }}` dans un `run` : la valeur passe par `env:` et se lit en `$VAR` ;
- actions épinglées par SHA **de commit** (pas celui d'un tag annoté), avec la version exacte en
  commentaire ;
- le jeton de l'App restreint par `permission-*` à ce que le job fait ;
- une exception se pose à la ligne (`# zizmor: ignore[<audit>]`), sa raison juste au-dessus.

Pour le lancer avant de pousser, le mode `pedantic` en plus (c'est celui qui réclame les
commentaires de permissions) :

```bash
docker run --rm -v "$PWD:/repo:ro" -w /repo -e GH_TOKEN="$(gh auth token)" \
  ghcr.io/zizmorcore/zizmor:latest --persona pedantic .github/
```

## Migrations Prisma

Preview porte les données réelles du Coach bêta et joue les migrations au démarrage du conteneur.
Deux règles, vérifiées par `pnpm check:migrations` (squawk, `.squawk.toml`) en local et sur chaque
PR, sur les seuls `migration.sql` que la branche apporte (#628).

**Une migration est atomique.** Prisma ne joue pas le fichier dans une transaction : une
instruction qui échoue laisse appliquées celles d'avant, et le schéma reste à réparer à la main.
Une migration neuve s'écrit donc en trois temps :

```bash
pnpm --filter @cmv/api exec prisma migrate dev --create-only --name <nom>
# envelopper le migration.sql généré : `BEGIN;` en tête, `COMMIT;` à la fin
pnpm --filter @cmv/api exec prisma migrate dev
```

- Quand Prisma **retire** une valeur d'enum, il recrée le type dans son propre `BEGIN;` …
  `COMMIT;` : le retirer, la migration a le sien (`transaction-nesting`). Un `ADD VALUE`, lui,
  arrive nu.
- Une valeur **ajoutée** à un enum ne s'utilise pas dans la transaction qui l'ajoute (défaut de
  colonne, reprise de données) : PostgreSQL refuse, `unsafe use of new value`. L'ajout part dans
  une migration à lui, juste avant. `migrate dev` le dit en local, avant toute PR.
- Une instruction qui ne peut pas tourner dans une transaction (`CREATE INDEX CONCURRENTLY`) va
  dans une migration à elle, sans `BEGIN`, et rejouable (`IF NOT EXISTS`).
- Migration déjà appliquée en local avant d'être enveloppée : `migrate dev` voit le fichier
  modifié et propose de réinitialiser la base locale. Repartir du `--create-only` évite ça.

**Une opération destructive se déclare.** Supprimer une colonne, une table, un type, changer un
type de colonne, rendre une colonne obligatoire sur des lignes existantes : squawk le refuse, sauf
exception posée **juste au-dessus** de l'instruction, avec sa raison :

```sql
-- squawk-ignore ban-drop-column -- la consigne vit dans `instructions` depuis #163
ALTER TABLE "exercise" DROP COLUMN "description";
```

Une exception ne vaut que pour l'instruction qui la suit. Sans raison, ou en
`squawk-ignore-file` sans règle nommée, `check:migrations` la refuse. Ce que squawk ne voit pas :
les données — un `DELETE` ou un `UPDATE` de reprise passe sans signal. Il s'écrit à la main, donc se
relit.

Une migration qui échoue sur preview affiche `current transaction is aborted` : c'est l'effet de
la transaction, pas la cause. La vraie erreur est dans les logs du Postgres
(`deploy/preview/README.md`, « Quand ça échoue »).

## Commits

Convention **Conventional Commits**, sujet en minuscule (vérifié par commitlint).

Vérifié deux fois : sur le poste par le hook `commit-msg`, et en CI par une étape du job
`quality` (*Lint + Typecheck + Test*), qui relit chaque commit de la PR depuis sa base. Un commit
fait dans l'interface GitHub, par une suggestion de revue ou avec `--no-verify` n'y échappe donc
plus — c'est ce qui compte : `release-please` ignore **en silence** un message qu'il ne sait pas
lire, un correctif mal formé ne produirait ni bump ni ligne de CHANGELOG.

Un message refusé sur une PR se corrige en local, puis en poussant **la branche de PR** — jamais
`main` :

```bash
git rebase -i origin/main          # « reword » sur le commit refusé
git push --force-with-lease
```

Seule exception connue : une mise à jour de **sécurité** Dependabot n'est pas groupée, et son sujet
reprend le nom du paquet tel quel. Sur `SonarSource/sonarqube-scan-action`, il porterait une
majuscule que `subject-case` refuse. Ne pas réécrire le commit du robot : fermer sa PR et faire le
bump à la main.

### Commits signés (SSH)

`main` (et la promotion) exige des signatures vérifiées. Config locale, une fois :

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/<ta_clé>.pub
git config --global commit.gpgsign true

git config --global user.email "you@example.com"
git config --global user.name "Your Name"
```

Puis ajouter la clé publique sur GitHub en **Signing Key** (Settings → SSH and GPG keys).

## Versions et releases

**Un seul numéro pour tout le monorepo**, porté par le `package.json` racine et le tag git. Les six
paquets restent à `0.0.0` : ils sont `private`, personne ne lit leur version. Départ à `1.0.0`.

Le numéro est **une sémantique produit, pas de bibliothèque** :

| | Ce que ça veut dire | Types de commit |
|---|---|---|
| **Majeur** | Rupture de compatibilité entre l'API et un mobile déjà installé — le cas réel : un update EAS ne corrige que le JS, et n'atteint pas un binaire d'avant #287 — ou refonte. | `feat!:` · `BREAKING CHANGE` |
| **Mineur** | Fonctionnalité visible par un Coach ou un Athlete. | `feat:` |
| **Patch** | **Tout le reste**, sans exception : correctif, travail technique, documentation, tests. | `fix:` · `perf:` · `ci:` · `chore:` · `refactor:` · `docs:` · `test:` |

Le calcul ne connaît que ces trois cas, et rien d'autre : `rupture → majeur`, `feat → mineur`,
**tout autre type → patch**. Masquer un type du CHANGELOG (`docs:`, `test:`) ne le retire pas du
calcul. Un patch peut donc ne rien contenir de visible — sans conséquence, puisqu'il n'existe que
le jour où tu merges la PR de release.

Le déroulé, qui ne change rien aux habitudes : tu pousses tes commits conventionnels, et
`release.yml` maintient **en permanence une PR de release ouverte** portant le bump et le CHANGELOG
depuis le dernier tag. Elle se met à jour à chaque merge sur `main`. Le jour où tu veux livrer, tu
la merges : le tag `vX.Y.Z` et la GitHub Release se posent tout seuls.

**Le type décide du numéro, toi tu décides du moment.** Aucune livraison ne part sans ton merge, et
c'est là que tu relis ce que la version contient.

> **Aucun garde-fou n'interdit un `feat` qui ne se voit pas** — ni sur le scope, ni ailleurs. Un
> `feat(ci):` produirait un mineur sans rien changer pour un utilisateur, mais le cas ne s'est
> jamais présenté : `ci` est un **type** ici, pas un scope, et le travail technique se commite déjà
> en `ci:` / `chore:` / `refactor:`. Surtout, un filtre par scope laisserait passer le vrai risque —
> un `feat(api):` interne, que rien ne distingue d'une fonctionnalité. La porte est la PR de
> release, que tu lis avant de la merger. Si le numéro calculé est faux, un commit vide portant
> `Release-As: 1.4.0` dans son **corps** le force : c'est la seule exception assumée à la règle du
> commit sur une seule ligne.

**La promotion ne renumérote pas.** `main → preview → production` fait avancer le *même* numéro.
Que `preview` soit en 1.3.0 pendant que `production` est en 1.2.0 est l'état **normal** : une seule
lignée, deux têtes de lecture décalées par le temps de promotion. Le tier est porté par `APP_ENV`,
jamais par le numéro.

**Envoyer une version chez le Coach** (#266) — rien ne part sur le NAS au merge d'une PR :

1. merger la PR de release : le tag `vX.Y.Z` et les images `cimavia-api:X.Y.Z` et
   `cimavia-web:X.Y.Z` se posent seuls, chacune une fois démarrée ;
2. *Actions → Promotion — preview → Run workflow*, avec `X.Y.Z` ;
3. le workflow pose le tag `preview` sur les deux images, sans rien reconstruire (#417), avance la
   branche `preview`, puis attend que le NAS ait redémarré (jusqu'à 20 minutes).

On peut **sauter des versions** : 1.3.0 et 1.4.0 publiées, seule 1.5.0 promue, les migrations
manquantes s'appliquent dans l'ordre au démarrage. On ne revient **jamais en arrière** par
promotion — une version plus ancienne tournerait sur un schéma déjà migré ; le workflow le refuse.
Un retour se fait par restauration ou par un correctif. Promouvoir un commit sans release n'est pas
prévu : l'écran de compte afficherait l'ancien numéro sur du code plus récent.

## Mises à jour des dépendances (Dependabot)

`.github/dependabot.yml` couvre quatre écosystèmes, chaque semaine (#379) : les actions
(`github-actions`), le workspace pnpm (`npm`), les images de base des Dockerfiles (`docker`, image
de Trivy comprise : voir *Alertes Trivy*) et celles des composes (`docker-compose`). Toutes les
images sont épinglées par **tag + digest** : la PR réécrit les deux ensemble.

- **Une PR groupée par écosystème pour `minor` + `patch`**, qui se merge dès que la CI est verte.
  **Les majeures arrivent une par une** : chacune se relit (notes de version) avant d'être mergée.
  Exceptions, des paquets qui ne s'installent qu'ensemble : les `@sentry/*`, toutes
  versions (#669), les majeures de la pile Nest — `@nestjs/*`, ses modules tiers,
  `@fastify/static`, `pino` et `pino-http` (#671) —, et, toutes versions, `vitest` avec
  `@vitest/*` puis les `@stryker-mutator/*` (#734). Les mineures et correctifs de Nest, eux,
  restent dans la PR groupée.
- Une version n'est proposée que **7 jours** après sa publication (`cooldown`). Les mises à jour
  de sécurité n'attendent pas.
- **Ce délai s'applique aussi à ce que le lockfile contient déjà** : Dependabot le transmet à pnpm
  (`--config.minimum-release-age`), qui refuse alors toute dépendance directe installée dans une
  version de moins de 7 jours. Monter un paquet à la main avant ce délai fait échouer **toute** la
  PR groupée `npm` tant que la version n'a pas ses 7 jours (#670). Ne le faire que si ça presse,
  puis relancer *Check for updates* une fois le délai passé (Insights → Dependency graph →
  Dependabot).
- Une PR `docker` ou `docker-compose` n'atteint le NAS qu'à la **promotion** suivante : il ne
  tire que des images promues, et le compose du commit promu.

**Ce que Dependabot ne met PAS à jour** (`ignore`, qui ne coupe que les mises à jour de version :
les alertes de sécurité arrivent toujours) :

- **Le mobile** — Expo, React Native et leurs modules, `@sentry/react-native` et le `@sentry/cli`
  qu'il exige, `react` et `react-dom` (ceux du web compris). Leurs versions sont fixées par le SDK
  Expo et avancent ensemble, à la main :

  ```bash
  pnpm --filter @cmv/mobile exec expo install --check     # écarts avec le SDK en cours
  pnpm --filter @cmv/mobile exec expo install --fix       # les aligne
  pnpm --filter @cmv/mobile exec expo install expo@^57    # changement de SDK, puis --fix
  ```

  Un changement de SDK change l'empreinte native : il demande un nouveau build EAS, pas un
  `eas update`. Les majeures de Babel (`@babel/*`) en font partie : le mobile déclare son
  `@babel/core` pour fixer le pair de `react-native`, que la Babel 8 de Stryker gagnait sinon (#734).
- **Les majeures de `postgres`** : le volume du NAS est dans le format de la majeure en cours. Une
  montée passe par `pg_upgrade` ou une sauvegarde restaurée (#268).
- **Les majeures de `node`** : `.nvmrc`, `engines` et les deux `Dockerfile` avancent ensemble, et
  seulement vers une version paire (LTS). Node 22 est maintenu jusqu'au 2027-04-30 : la montée
  vers 24 se fait avant, à la main. Dans les `Dockerfile`, le **tag et le digest** changent
  ensemble : Docker ne lit que le digest, et un tag monté seul laisserait l'image sur l'ancienne
  version sans rien signaler. Le digest du nouveau tag se lit avec
  `docker buildx imagetools inspect node:<tag>` (ligne `Digest:`).
- **SILO et `mc`** : suivis par `mirror-images.yml` (voir *Images tierces*).
- **pnpm lui-même** — pas par `ignore` : Dependabot ne lit pas le champ `packageManager`
  (dependabot-core#4830). Et pnpm n'étant dans aucun lockfile, **aucune alerte de sécurité** ne
  le couvre non plus : la 10.34.5, qui corrigeait trois failles HIGH, est restée deux mois et demi
  sans que rien ne la signale (#452). Suivi par `pnpm-version.yml` (voir *Version de pnpm*).

Un sujet de commit Dependabot peut porter une majuscule que `subject-case` refuse : voir
[Commits](#commits).

## Alertes de sécurité des dépendances

Les alertes Dependabot (Security → Dependabot) sont le filet : la CI ne lance pas `pnpm audit`
(#398). Une alerte se traite de l'une de trois façons, dans cet ordre :

1. **Dépendance directe** : monter sa version dans le `package.json` concerné. Modifier le fichier
   puis `pnpm install`, plutôt que `pnpm add` : ce dernier re-résout des peers sans rapport et
   remue le lockfile bien au-delà du paquet.
2. **Dépendance transitive, correctif publié dans la même majeure** : un override borné à cette
   majeure dans `pnpm-workspace.yaml`, rangé dans son bloc, qui dit d'où vient le paquet.
   `pnpm up --depth Infinity` ne la remonterait pas.
3. **Correctif seulement dans une autre majeure, ou version épinglée à l'exact par l'amont** :
   l'alerte se rejette avec sa raison (code jamais chargé, condition absente de l'API), et la
   montée attend l'amont.

`pnpm audit --prod` le dit ensuite : il ne doit rester que des alertes du troisième cas.

## Alertes Trivy

Trivy (#399) scanne ce que Dependabot ne voit pas : les paquets système et les outils embarqués
des images, et les Dockerfiles. Ses alertes arrivent dans Security → Code scanning (outil
*Trivy*), une catégorie par cible : `trivy-api` et `trivy-web` (dernier build de `main`),
`trivy-api-preview` et `trivy-web-preview` (ce qui tourne sur le NAS, #417), `trivy-silo`,
`trivy-mc`, `trivy-config`. Il ne remonte que
les CRITICAL et HIGH qui ont un correctif, et **ne bloque rien**.

Une alerte se traite dans cet ordre :

1. **L'outil n'a rien à faire dans l'image** : le retirer de l'étage runtime (c'est ainsi que npm,
   corepack et yarn sont sortis de l'image de l'API).
2. **Le correctif est dans une image de base plus récente** : la PR Dependabot `docker` qui
   réécrit le digest le livre ; la déclencher plus tôt si l'alerte presse. Pour SILO et `mc`,
   c'est l'issue `[silo-version]`.
3. **Aucun des deux** : une entrée dans `.trivyignore.yaml`, avec sa raison (`statement`) et une
   date de revue (`expired_at`, six mois au plus). Passé cette date, l'alerte revient.

Avant de monter la version de **Trivy lui-même** (PR Dependabot sur
`.github/actions/trivy-scan/Dockerfile`) : relire les avis d'Aqua
([GHSA-69fq-xp46-6x23](https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23)
et suivants), puis vérifier la signature du nouveau digest :

```bash
docker run --rm ghcr.io/sigstore/cosign/cosign:v3.0.2 verify ghcr.io/aquasecurity/trivy@sha256:<digest> \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  --certificate-identity-regexp '^https://github\.com/aquasecurity/trivy/'
```

## Secrets et variables GitHub Actions (Settings → Secrets and variables → Actions)

**Secrets** — ce que seule la CI doit connaître :

- `SONAR_TOKEN` — SonarCloud. Posé **aussi** en secret Dependabot (Settings → Secrets and variables → *Dependabot*) : une PR ouverte par Dependabot ne lit que ceux-là, et sans lui le job Sonar de chaque PR Dependabot échoue.
- `REMINDER_TICK_SECRET` — authentifie le tick des rappels auprès de l'API (`reminder-tick.yml`).
- `RELEASE_APP_CLIENT_ID` / `RELEASE_APP_PRIVATE_KEY` — l'App GitHub qui ouvre la PR de release (#185), et qui avance la branche `preview` à chaque promotion (#266) : elle est la seule exception au ruleset « Production ». Une App et non le `GITHUB_TOKEN` par défaut, dont les PR **ne déclenchent pas** les workflows : les checks requis ne seraient jamais rapportés. Le Client ID, pas l'App ID numérique — `app-id` est déprécié dans l'action.
- `EXPO_TOKEN` — jeton d'un **robot** Expo (expo.dev → Account settings → Robot users, rôle *Developer*), lu par le job `builds` de la promotion quand sa case est cochée. Un robot plutôt que ton jeton personnel : il ne lance que des builds, et se révoque sans toucher à ta session. La promotion le vérifie avant de publier quoi que ce soit.
- `SENTRY_AUTH_TOKEN` — téléversement des sourcemaps web (#181), au build web du **commit de bump** seulement (`web-image.yml`, #417). C'est un jeton d'**organisation** : un seul suffit pour les trois projets Sentry, et c'est le **même** qui sert au mobile, posé là-bas en variable d'environnement EAS. Le seul secret Sentry du dépôt — il n'est jamais embarqué dans un artefact.

**Variables** (onglet *Variables*), pas des secrets — elles sont publiques ou ne sont que des noms, les protéger donnerait l'illusion d'une protection qui n'existe pas :

- `PREVIEW_PUBLIC_API_URL` — l'URL publique de l'API du NAS : sondée par la promotion après coup, et appelée par `reminder-tick.yml`.
- `SENTRY_ORG` — le slug de l'organisation Sentry.
- `SENTRY_PROJECT_WEB` — `cimavia-web`.

**Ce qui n'est PAS ici**, contrairement à ce que cette section a longtemps affirmé : `DATABASE_URL`, `BETTER_AUTH_SECRET`, `SENTRY_DSN`, `AXIOM_TOKEN`, `AXIOM_DATASET` — ni, depuis #417, la config du web (`PUBLIC_API_URL`, `APP_ENV`, `SENTRY_DSN_WEB`), qu'il lit au démarrage. Ce sont des variables d'**exécution** de l'API et du web, interpolées par `deploy/preview/docker-compose.yml` depuis le `.env` qui vit sur le NAS — GitHub Actions ne les voit jamais. Le jeton GHCR du NAS non plus : il vit dans la configuration Docker du NAS (`deploy/preview/README.md`). Le DSN du mobile non plus : il vit dans les environnements EAS (#287), que lit le build sur les machines d'Expo — y compris quand c'est la promotion qui le lance.

## Identifiants de build mobile

**Aucun ne passe par GitHub Actions** : un build EAS se construit chez Expo, qu'il parte du poste
ou de la promotion (case « Lancer aussi les builds mobiles »), et la CI ne tient que `EXPO_TOKEN`
pour le lancer. Les identifiants vivent donc chez Apple, chez Google ou chez Expo — et un seul
fichier est versionné.

| Identifiant | Où il vit | Qui le crée |
|---|---|---|
| Keystore Android | expo.dev → Credentials → Android | `eas build`, **jamais à la main** |
| Clé de compte de service FCM V1 | expo.dev → Credentials → Android | Firebase, puis déposée chez Expo |
| `google-services.json` | `apps/mobile/`, **versionné** | Firebase |
| Adhésion Apple Developer Program | compte Apple (99 $/an) | toi, préalable à tout le reste |
| App ids `fr.cimavia.app`, `.dev`, `.preview` | portail Apple | `eas build` |
| Certificat de distribution et profils de provisionnement | portail Apple, copie chez Expo | `eas build` |
| Clé APNs (`.p8`) | portail Apple, déposée chez Expo | `eas build` |
| Fiche App Store Connect de `fr.cimavia.app.preview` | App Store Connect | le premier `pnpm build:testflight:ios` |
| Clé API App Store Connect (`.p8`, rôle *App Manager*) | App Store Connect → Utilisateurs et accès → Intégrations, déposée chez Expo | toi, puis `eas credentials -p ios` — sans elle, l'envoi TestFlight de la promotion échoue |
| Testeurs TestFlight internes | App Store Connect → Utilisateurs et accès | toi, à la main |
| UDID des iPhones du dev client | expo.dev → Credentials → iOS | `eas device:create` |

`google-services.json` est la seule exception à « rien dans le dépôt », et c'est assumé : il ne
porte que des identifiants **clients** (sender id, clé d'API), que chaque APK distribué embarque de
toute façon. La clé de compte de service, elle, est un vrai secret et ne descend jamais ici.

Ce qui rend la clé d'API inoffensive, c'est sa **restriction d'API**, posée dans Google Cloud
Console (projet `cimavia-35298` → *API et services → Identifiants* → « Android key (auto created by
Firebase) ») : elle n'ouvre que **Firebase Installations API** et **FCM Registration API**, les deux
dont l'obtention d'un token push a besoin. Pas de restriction par application Android : elle se
contourne en recopiant deux en-têtes publics, et une empreinte oubliée couperait le push d'une
variante sans un message. Toute nouvelle fonctionnalité Firebase côté app doit ajouter son API à
cette liste — sinon elle échoue en silence.

**Rien de symétrique côté iOS** : la clé APNs remplace à elle seule le couple fichier + clé de
service, et elle vaut pour les trois app ids d'un même compte Apple. Là où Firebase exige un client
déclaré par variante, Apple n'exige rien de tel.

`EXPO_ACCESS_TOKEN` reste optionnel des deux côtés. `SENTRY_AUTH_TOKEN`, lui, est une variable de
visibilité *secret* des trois environnements EAS, et non une valeur d'`eas.json`, qui est versionné.

## Observabilité

**Trois projets Sentry** — `cimavia-api`, `cimavia-web`, `cimavia-mobile` (#183). Releases et sourcemaps s'attachent par projet : mêler un bundle Vite et un bundle Hermes dans un seul projet rendrait l'unminification hasardeuse.

### API

- Logs structurés **pino → Axiom** : transport actif dès que `AXIOM_TOKEN` + `AXIOM_DATASET` sont définis. `AXIOM_URL` selon la région du dataset (EU par défaut).
- Une ligne de journal ne dit d'une requête que son `id`, sa méthode et son URL blanchie, et de la réponse que son statut (`apps/api/src/observability/logger.config.ts`) : ni en-têtes, ni IP, ni paramètres (#433).
- Erreurs **Sentry** (`SENTRY_DSN`) : init dans `apps/api/src/instrument.ts` (1er import), options dans `apps/api/src/observability/sentry.config.ts`, + `ProblemExceptionFilter` global (`apps/api/src/problem/`), qui envoie tout à Sentry — `error` pour une 5xx ou un bug, `warning` pour un 4xx (regroupé par statut et route déclarée), rien pour un 401 ni pour la sonde de santé — et rend l'erreur en `application/problem+json` (RFC 9457). Un `logger.error` dans un `catch` y arrive aussi (`pinoIntegration`). Le corps des requêtes n'est jamais capturé ; cookies, `authorization` et secret du tick sont retirés des erreurs comme des spans (`sentry-scrub.ts`).
- **Un nouveau secret dans une URL** (paramètre ou segment de chemin) s'ajoute à `redactUrlSecrets` (`packages/shared/src/util/url-secret.util.ts`) : c'est la liste que lisent les journaux, Sentry API et Sentry web. **Un nouvel en-tête secret** s'ajoute à `SECRET_HEADERS` (`sentry-scrub.ts`) — les journaux, eux, n'écrivent aucun en-tête.
- Variables d'environnement : voir `apps/api/.env.example`.

### Web

- Init dans `apps/web/src/instrument.ts`, **premier import** de `main.tsx` : les imports statiques sont hoistés, donc une init placée dans le corps de `main.tsx` arriverait après l'évaluation de tout le graphe de modules et n'entendrait pas ce qui y casse.
- Écran de repli : `defaultErrorComponent` du routeur → `CmvCrashScreen`. Sa portée s'arrête au routeur — ce qui casse au-dessus (les providers, l'import d'i18n) tombe à l'écran blanc, mais part quand même chez Sentry.
- Erreurs de requête : l'`onError` des caches de `createQueryClient` envoie à Sentry ce que l'API n'a pas pu voir (réponse illisible, réseau coupé en ligne, bug d'un `queryFn`), pas les réponses qu'elle a écrites ni le 401 (#699, `shouldReportQueryError` dans `@cmv/shared`).
- Identité : `useSentryUser()` dans `routes/__root.tsx`, l'`id` du compte seul, effacé à la déconnexion. Pas d'IP côté front (`dataCollection.userInfo: false`), contrairement à l'API.
- Variables, **lues au démarrage** et non figées au build (#417) : `CMV_SENTRY_DSN` — pas un secret, il part chez chaque visiteur dans `/config.js` — et `CMV_APP_ENV`, le *tier* de déploiement et non le mode de build. Servies par nginx depuis l'environnement du conteneur, par `vite.config.ts` en dev (voir `apps/web/.env.example`). Un tier absent laisse le SDK inerte, et l'app sur son écran de crash.
- En-têtes de sécurité (#780) : posés par nginx sur chaque réponse (`apps/web/nginx.conf`), jamais par `vite` en dev. La CSP **bloque** (#816), en un seul en-tête, et ses violations arrivent dans Sentry, à l'adresse que nginx tire de `CMV_SENTRY_DSN`. **Un nouvel hôte appelé par le navigateur** (CDN, service tiers, stockage) s'ajoute à cette politique dans la même PR, sinon il est bloqué. L'image refuse de démarrer sur un DSN dont nginx ne tirerait aucune origine, ou sur une origine des médias vide ou avec un chemin (`apps/web/docker-entrypoint.d/05-cmv-config.sh`) : sous une CSP bloquante, l'un couperait Sentry, l'autre chaque média, sans un mot. L'origine des médias vient de `CMV_MEDIA_URL`, la seule variable du conteneur que `/config.js` ne sert pas : l'origine que le navigateur appelle, soit l'endpoint S3 en path-style (SILO), mais `https://<bucket>.<hôte>` en virtual-hosted (Scaleway). Une page dont l'URL porte un secret (`/reset-password`) n'envoie aucun rapport : ils partent chez Sentry sans passer par `beforeSend`. Les logs d'accès d'nginx (#817) n'écrivent ni la chaîne de requête ni celle du Referer, et un fichier absent ne s'écrit plus au log d'erreur. **Un secret dans le chemin d'une route web**, lui, s'y écrirait : le porter en query.
- Sourcemaps : téléversées par `@sentry/vite-plugin` quand `SENTRY_AUTH_TOKEN` est fourni — au commit de bump seulement, sous `X.Y.Z+sha` (#417) —, puis effacées de `dist/` avant l'étape nginx. Le jeton passe par un **secret BuildKit** et jamais un `ARG`, qui le graverait dans `docker history` de l'image publiée. `SENTRY_RELEASE` est passé explicitement : `.git` est hors du contexte de build, la détection automatique n'aurait rien à lire.

### Mobile

- Init dans `apps/mobile/shared/lib/sentry.ts`, importé en side-effect en tête de `app/_layout.tsx` — même forme que `notification.ts` et `audio.ts`.
- Écran de repli : export nommé `ErrorBoundary` depuis `app/_layout.tsx` (mécanisme natif d'expo-router, pas un boundary maison) → `CmvCrashScreen`. Il enveloppe le layout ENTIER, providers compris — un boundary posé autour du seul `<Stack>` serait resté à l'intérieur des quatre providers du layout.
- Erreurs de requête : même règle qu'au web (#699), dans les caches de `shared/lib/query.tsx`. Hors-ligne, rien ne part : l'échec est le cas d'usage de la lecture hors-ligne.
- Identité : `useSentryUser()` appelé dans `RootLayout`, l'`id` du compte seul, effacé à la déconnexion — l'effacement compte plus qu'au web, la session mobile survivant à la fermeture de l'app (`expo-secure-store`).
- Variables : `EXPO_PUBLIC_SENTRY_DSN`, inlinée dans le bundle par Metro — pas un secret, déclarée dans chaque environnement EAS comme `EXPO_PUBLIC_API_URL` (#287). L'environnement, lui, ne se déclare PAS en variable : il vient d'`APP_VARIANT` via `extra.appVariant` (`app.config.ts`), relu par `expo-constants` — `process.env.APP_VARIANT` est invisible à l'exécution, Metro n'inlinant que les variables `EXPO_PUBLIC_`.
- Sourcemaps Hermes : téléversées automatiquement par le plugin `@sentry/react-native/expo` (organisation et projet déclarés dans `app.json` → `expo.plugins`, pas des secrets) au build EAS. Le jeton n'y figure JAMAIS — `eas.json` est versionné — il vient de `SENTRY_AUTH_TOKEN`, variable de visibilité **secret** des environnements EAS, lue automatiquement en son absence de la config du plugin.
- Vitest : `@sentry/react-native` importe des modules natifs, mocké dans `test/setup.ts` pour tous les tests — même garantie que l'`AsyncStorage` qui y est déjà mocké.
- `@sentry/cli` est une **dépendance directe du mobile qu'aucun code n'importe** : `sentry.gradle` l'invoque par le chemin en dur `apps/mobile/node_modules/@sentry/cli/bin/sentry-cli`, que pnpm ne crée que pour une dépendance déclarée. Sa version suit celle qu'exige `@sentry/react-native`, jamais autre chose (dette O-2).
