# Dette technique — Archive

Les dettes **résolues** (statut ✅), sorties de leur domaine en
[#624](https://github.com/Cimavia/cimavia/issues/624) pour que les tableaux ne montrent plus que ce
qui reste ouvert. Chacune garde son identifiant, et son domaine d'origine en nomme la liste sous le
tableau qu'elle a quittée. Les encadrés « Tranché en #N » qui les accompagnaient sont restés dans
leur domaine : une décision ne s'archive pas avec la dette qui l'a fait naître. Voir
l'[index](../dette-technique.md).

---

## Comptes, capacités et tenancy

### Post-MVP — Dashboard coach ([#110](https://github.com/Cimavia/cimavia/issues/110))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~D-2~~ | ~~**Pas de recherche, de tri ni de filtre** sur le tableau de suivi, là où la maquette en prévoit.~~ | ✅ | résolue en **#123** — recherche par nom, filtres *Cycle terminé* / *Sans plan*, ordre alphabétique. Le **tri par activité** est resté dehors (cf. encadré ci-dessous) |
| ~~D-3~~ | ~~**La fiche athlète n'a pas de garde serveur contre l'écrasement**~~ : `PUT /athletes/:id/sheet` remplaçait `content` sans vérifier la version lue ; deux onglets ouverts sur la même fiche s'écrasaient sans que personne ne le voie. | ✅ | résolue en **#440** — `expectedUpdatedAt` requis, écriture conditionnée sur `updatedAt`, 409 `STALE_WRITE` ; la saisie reste, « Recharger » la remplace |

### Post-MVP — Capacités coach/athlète ([#7](https://github.com/Cimavia/cimavia/issues/7))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~C-2~~ | ~~**L'autorisation API tourne encore sur le rôle exclusif**~~ : `@Roles` et `tenantField` lisaient `actor.role`. | ✅ | résolue en **#10** — `@RequireCapability` maison, `TenantContext` sans `role` |
| ~~C-3~~ | ~~**Les clients n'envoient pas `?as=`**~~ : les routes servant les deux capacités répondaient 400 à un compte cumulant. | ✅ | résolue en **#12** (le paramètre) et **#129** (le choix explicite) |

### Post-MVP — Invitations qui attendent, refus et e-mail ([#146](https://github.com/Cimavia/cimavia/issues/146) · [#147](https://github.com/Cimavia/cimavia/issues/147))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~I-1~~ | ~~**L'e-mail d'invitation part en français**~~, quelle que soit la langue du destinataire : une adresse sans compte n'a pas de `User.locale` à lire. | ✅ | résolue en [#951](https://github.com/Cimavia/cimavia/issues/951) — il prend la langue de l'inviteur, Coach ou entreprise |
| ~~I-3~~ | ~~**`InvitationStatus.REVOKED` reste une valeur sans chemin**~~ : aucune route ne la posait, et un coach ne pouvait pas annuler une invitation encore en attente — il attendait son expiration (7 jours). | ✅ | résolue en [#524](https://github.com/Cimavia/cimavia/issues/524) — `POST /invitations/:id/revoke`, « Retirer » sur le web et le mobile |
| ~~I-4~~ | ~~**Rien ne rattrape un `.env` local en retard sur `.env.example`**~~ (transverse, découvert ici). Les variables `SMTP_*` / `WEB_URL` ajoutées en [#61](https://github.com/Cimavia/cimavia/issues/61) manquaient un mois plus tard sur la machine de dev : l'e-mail d'invitation ne partait pas, et **rien ne le disait à l'écran** — seul un `WARN` dans les logs. Même famille que la migration non appliquée, qui a produit une notification muette le même jour. | ✅ | résolue en [#212](https://github.com/Cimavia/cimavia/issues/212) — au démarrage, l'API journalise une ligne par groupe de configuration optionnel et les migrations en attente, en échec ou inconnues du code |

### v1.0 — Entreprises, plusieurs Coachs par athlète, droits d'accès ([#593](https://github.com/Cimavia/cimavia/issues/593))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~MC-1~~ | ~~**Les docs décrivent la cible avant le code**~~ ([#594](https://github.com/Cimavia/cimavia/issues/594)) : règle dure n°1, `architecture-choice.md` §6, `CONTEXT.cimavia.md` et le cahier des charges posent déjà les règles de l'épic. Chaque affirmation que le code ne tient pas encore porte un marqueur *(cible — #N)* ; la PR de #N le retire en rendant la règle vraie. | ✅ | résolue en [#611](https://github.com/Cimavia/cimavia/issues/611) — dernier marqueur retiré, la participation tenue par le code |
| ~~MC-2~~ | ~~**Une notification d'invitation mène toujours côté coach un compte à double capacité** : la cloche et le push routent `INVITATION` par capacité, pas par type. Invité par une entreprise (`INVITATION_RECEIVED`) ou rejoint par l'un de ses Coachs (`ORGANIZATION_COACH_JOINED`, #602), un compte coach et athlète arrive sur son tableau de bord de coach, et non dans « Mes coachs ». Déjà vrai de l'invitation d'un Coach depuis #146.~~ | ✅ | résolue en **[#344](https://github.com/Cimavia/cimavia/issues/344)** — `notificationOpeningCapability` lit le titre du type dans les deux tables (mobile et web), toutes cibles confondues et pas seulement l'invitation |
| ~~MC-8~~ | ~~**Supprimer un exercice ou une séance-type ne cite pas de version**~~ : leur retrait restait inconditionnel, là où celui d'un cycle, d'une semaine ou d'une séance planifiée cite la sienne. | ✅ | résolue en [#605](https://github.com/Cimavia/cimavia/issues/605) — `?expectedUpdatedAt=` requis, `deleteAtVersion`, 409 `STALE_WRITE` ; le builder d'exercice cite la version affichée |
| ~~MC-13~~ | ~~**La boîte des débriefs reste celle du propriétaire du cycle**~~ ([#607](https://github.com/Cimavia/cimavia/issues/607)) : `CoachFeedbackService` filtre `GET /feedbacks` et « marquer lu » sur le `coachId` du débrief. Un Coach à qui le cycle est ouvert lit le débrief dans le cycle, pas dans sa boîte, et n'en est pas notifié. « Lu » est un état unique sur le débrief, que deux lecteurs se disputeraient. | ✅ | résolue en [#610](https://github.com/Cimavia/cimavia/issues/610) — `SessionFeedbackRead` par Coach, boîte ouverte aux cycles lus, avis et notification à chaque Coach qui lit, « Répondu par M » |
| ~~MC-17~~ | ~~**Effacer un compte bute sur les séances des autres Coachs** ([#609](https://github.com/Cimavia/cimavia/issues/609)) : `User → Exercise` est en `Cascade`, mais `SessionExercise.exerciseId` en `Restrict` — effacer C, dont un exercice est cité par une séance de M, échouerait. L'effacement devra d'abord passer par `ExerciseCopyService.freezeFor` pour chaque Coach citant, comme la suppression d'un exercice. Les copies déjà gardées survivent, elles : `frozenFromCoachId` passe à `NULL` et le badge dit « Copie figée » seul.~~ **Résolu en #256** : l'effacement fige ces citations d'abord, et supprime ses propres séances avant le compte — une séance citant son propre exercice bloquait aussi, ce que cette ligne sous-estimait. | ✅ | [#256](https://github.com/Cimavia/cimavia/issues/256) |
| ~~MC-21~~ | ~~**Un mobile d'avant [#911](https://github.com/Cimavia/cimavia/issues/911) montre un lien rompu comme actif** ([#909](https://github.com/Cimavia/cimavia/issues/909)) : `listAthletes` et `myCoaches` renvoient désormais les liens `ENDED`, que seul un client à jour range à part. Sur un APK déjà installé, « Mes coachs » garde l'ancien Coach, et chaque geste vers lui finit en 409 `FOLLOW_ENDED` affiché comme une erreur générique. Le web, déployé avec l'API, n'est pas concerné. Le mobile du code courant non plus n'est pas encore juste entre #910 et #911 : `coachPresence`, partagé, ne compte plus un lien rompu ([#910](https://github.com/Cimavia/cimavia/issues/910)) — un athlète qui n'a plus que d'anciens coachs y lit « pas de coach » sans eux, et un mélange les garde avec « Écrire ». Écarté : un paramètre `?include=ended` que seuls les clients à jour enverraient — aucune rupture n'est possible avant qu'une interface la propose, et la bêta compte une poignée d'appareils, que l'on met à jour.~~ **Résolu en #911** : le mobile range à part les liens rompus — « Mes coachs » sous ses anciens coachs, le tableau de bord sous ses suivis terminés — et ferme leurs écritures : séance, débrief, fil, fiche. Reste un APK installé avant #911 : la bêta se met à jour avec la promotion, qui porte #910 et #911 ensemble. | ✅ | [#911](https://github.com/Cimavia/cimavia/issues/911) |

### Post-MVP — Suppression de compte ([#256](https://github.com/Cimavia/cimavia/issues/256))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~SC-5~~ | ~~**Un objet sans ligne survit à l'effacement**~~ : envoi jamais rattaché (P2-1, U-5), ou ligne créée pendant les quelques secondes de l'effacement — la clé n'est lue que depuis les lignes. Un préfixe les atteindrait pour les médias d'athlète, mais pas sans risque pour les clés partagées. | ✅ | résolue en [#72](https://github.com/Cimavia/cimavia/issues/72) — le balayage part de la liste du bucket, pas des lignes lues à l'effacement : il trouve ces objets sans préfixe de compte, et sans risque pour les clés partagées, qu'il compte |

### v1.0 — Informations légales et RGPD ([#778](https://github.com/Cimavia/cimavia/issues/778))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~RG-4~~ | ~~**Aucune purge des données périmées** : les invitations expirées, les comptes jamais confirmés et les sessions expirées restent en base (RGPD art. 5-1-e). La politique le dit pour les invitations ; pour les sessions, elle annonce une expiration, pas un effacement.~~ | ✅ | résolue en [#944](https://github.com/Cimavia/cimavia/issues/944) — au passage du tick, une invitation sans suite part 30 jours après son expiration, une session à son expiration, un compte jamais confirmé 7 jours après la dernière inscription sur son adresse (par `eraseUnverified`) ; une acceptée reste. La politique annonce ces durées |
| ~~RG-5~~ | ~~**L'e-mail d'invitation ne renvoie pas à la politique** : la personne invitée n'a pas fourni elle-même son adresse, et RGPD art. 14 veut qu'elle soit informée dès le premier contact. Laissé hors de la relecture des textes : c'est un changement de gabarit d'e-mail.~~ | ✅ | résolue en [#943](https://github.com/Cimavia/cimavia/issues/943) — les deux invitations, d'un Coach et d'une entreprise, disent en pied qui a confié l'adresse et pourquoi, puis lient la politique par `legalDocumentUrl`, dans la langue de l'e-mail ; sans `WEB_URL`, le paragraphe reste sans le lien. L'information n'est complète qu'avec RG-6 : la page liée nomme encore « prenom nom » pour responsable |

### v1.0 — Vérification d'adresse à l'inscription ([#270](https://github.com/Cimavia/cimavia/issues/270))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~AV-5~~ | ~~**Un effacement de mot de passe qui échoue passe inaperçu** (#270, vu en revue de #924) : sur une seconde inscription visant un compte jamais confirmé, si `deleteMany` échoue (base coupée), Better Auth journalise l'erreur et répond 200 comme d'habitude. Le mot de passe du tiers survit, l'avis au propriétaire ne part pas, et rien ne refera l'effacement. Le faire échouer changerait la réponse pour une adresse prise seulement — l'oracle que #270 ferme.~~ | ✅ | résolue en [#944](https://github.com/Cimavia/cimavia/issues/944) — le compte dont le mot de passe a survécu est effacé s'il n'est pas confirmé 7 jours après la dernière inscription sur l'adresse ; d'ici là, c'est le cas 1 d'AV-1 |

## Débrief et médias

### P4 — Débrief & Médias

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~P4-3~~ | ~~**Vol de token push possible**~~ : `POST /me/push-tokens` réaffectait au compte courant un token déjà enregistré. | ✅ | résolue en [#90](https://github.com/Cimavia/cimavia/issues/90) — un **secret d'installation**, émis par l'API et gardé en `expo-secure-store`, conditionne la réaffectation |
| ~~P4-4~~ | ~~**Pas de miniature vidéo sur mobile**~~ : ni dans la galerie de débrief, ni dans la bulle de messagerie — une pastille, un libellé, aucun aperçu de l'image. **Rectifié en #92** : la ligne annonçait, depuis #407, `expo-image` comme module natif restant à payer ; `expo-image-manipulator`, déjà là pour les photos, a suffi. | ✅ | résolue en [#92](https://github.com/Cimavia/cimavia/issues/92) · [#155](https://github.com/Cimavia/cimavia/issues/155) — vignette tirée sur l'appareil à l'affichage, sans module natif de plus (cf. « Tranché en #92 ») |
| ~~P4-5~~ | ~~**Un seul push par débrief** : seule la CRÉATION notifie le coach, pas les compléments.~~ | ✅ | résolue en [#540](https://github.com/Cimavia/cimavia/issues/540) — un push par envoi de l'athlète, sans trace (cf. « Tranché en #537 ») |
| ~~P2-1~~ / ~~P3-2~~ | ~~**Nouveau cas**~~ : un média de débrief n'est jamais copié ni partagé, et son **retrait** par l'athlète purge l'objet — mais la **disparition de sa séance** cascadait débrief et médias en base sans toucher au bucket. Fermé pour la séance seule en [#313](https://github.com/Cimavia/cimavia/issues/313), pour la semaine et le cycle **diffusés** en [#312](https://github.com/Cimavia/cimavia/issues/312) et [#85](https://github.com/Cimavia/cimavia/issues/85) — tous en 409. Un brouillon n'a jamais été visible de l'athlète : aucune de ses séances n'est débriefée. **Rectifié en #313** : cette ligne disait « P4 n'ajoute aucun nouveau cas ». | ✅ | résolue en [#313](https://github.com/Cimavia/cimavia/issues/313) · [#312](https://github.com/Cimavia/cimavia/issues/312) · [#85](https://github.com/Cimavia/cimavia/issues/85) — le cas général des orphelins reste à [#72](https://github.com/Cimavia/cimavia/issues/72) |

### Post-MVP — Envoi découpé des médias (branche `fix/increase-size-video`)

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~U-1~~ | ~~**Aucune reprise d'un envoi interrompu**~~ : toute erreur abandonnait l'upload entier. | ✅ | résolue en [#152](https://github.com/Cimavia/cimavia/issues/152) — une part qui tombe est **réessayée** (1 s puis 3 s), et l'upload n'est abandonné que sur échec définitif. Ce qui reste, c'est **U-5** |
| ~~U-2~~ | ~~**`sendInParts` écrit quatre fois**~~ (débrief ↔ messagerie × web ↔ mobile). | ✅ | résolue en [#152](https://github.com/Cimavia/cimavia/issues/152) — la boucle vit dans `runMultipartUpload` (`@cmv/shared`), les apps n'y branchent que le transport et les deux appels d'API. Le suivi pointait [#96](https://github.com/Cimavia/cimavia/issues/96), qui portait sur la **préparation** média mobile et n'a jamais touché `sendInParts` : lien faux, corrigé ici |

### Post-MVP — Clé objet venue du client ([#293](https://github.com/Cimavia/cimavia/issues/293))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~S-1~~ | ~~**Le rattachement croit le `type`, le mime et la taille déclarés**, pas ceux de l'objet envoyé~~ : une vidéo d'1 Go rattachée en `IMAGE` échappait au plafond de 10 vidéos par débrief. | ✅ | résolue en **#468** — `StorageService.assertUploadedAsDeclared` (posée en #317 pour le document d'exercice, en #771 pour le fichier joint) est appelée au rattachement du débrief, de tout média de message et du justificatif de facture. |

### Post-MVP — Lecture vidéo sur mobile ([#151](https://github.com/Cimavia/cimavia/issues/151))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~V-1~~ | ~~**Pas de lecture vidéo EN LIGNE sur mobile**~~ : le web lit dans la page (`<video controls>`), le mobile délègue au lecteur système. Lecture hors de l'app, aucun contrôle du rendu. Écart de parité assumé (épic [#20](https://github.com/Cimavia/cimavia/issues/20)). | ✅ | résolue en [#407](https://github.com/Cimavia/cimavia/issues/407) — le déclencheur est survenu (retour du coach beta) : `CmvVideoPlayer` lit en plein écran dans l'app, avec `expo-video` |
| ~~V-3~~ | ~~**Vidéo mobile : un saut tardif peut échouer dans le lecteur système**~~ : `CmvVideoLink` re-signe l'URL AVANT de l'ouvrir, mais le lecteur système la garde ensuite. Une vidéo mise en pause plus de 5 min puis relancée ou déplacée redemande des octets avec une URL expirée, et le storage répond 403 — hors de l'app, donc sans reprise possible, là où le web re-signe et reprend à la même position (#304). Rare : la vidéo est plafonnée à 3 min. | ✅ | résolue en [#407](https://github.com/Cimavia/cimavia/issues/407), avec **V-1** — l'erreur de lecture remonte enfin à l'app : `CmvVideoPlayer` re-signe et reprend à la même position |

## Facturation

### P6 — Facturation

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~P6-1~~ | ~~**Astérisques d'obligation partiels**~~ : la ligne datait, et disait « seul le formulaire de facturation » alors que quatre autres surfaces avaient reçu `requiredMark` entre-temps. | ✅ | résolue en [#97](https://github.com/Cimavia/cimavia/issues/97) — le repère suit désormais une règle écrite, et non l'ordre d'arrivée des écrans |
| ~~P6-3~~ | ~~**Suppression d'un cycle diffusé bloquée côté UI seulement**~~ : `DELETE /plans/:id` acceptait encore un `PUBLISHED`, et effaçait sa facture émise — ainsi que les débriefs de ses séances et leurs médias, laissés orphelins dans le bucket (#313). | ✅ | résolue en [#85](https://github.com/Cimavia/cimavia/issues/85) — 409 dans `PlanService.delete`, livré avec le verrou de la semaine (cf. « Tranché en #312 ») |
| ~~P6-2~~ | ~~**Objet S3 orphelin quand un cycle est supprimé**~~ : un cycle DRAFT cascade sa facture en base **sans** purger le justificatif. Le balayage de [#72](https://github.com/Cimavia/cimavia/issues/72) le ramasse, mais à la main. | ✅ | résolue en [#73](https://github.com/Cimavia/cimavia/issues/73) — la clé lue dans la transaction, l'objet retiré après le commit, la file en secours (cf. « Tranché en #73 ») |

## Interface et i18n

### P7 — i18n

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~EN-1~~ | ~~**Les documents légaux n'existent qu'en français**~~ : un compte anglais y était mené en français, y compris depuis l'inscription, où il les accepte. | ✅ | résolue en [#938](https://github.com/Cimavia/cimavia/issues/938) — traduits, le français prévaut ; un test tient les deux versions ensemble |

### Post-MVP — Refus de validation en français ([#319](https://github.com/Cimavia/cimavia/issues/319))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~VE-1~~ | ~~**Les refus de l'API sont rédigés en français côté serveur**~~, ceux de Zod compris : les clients les affichent tels quels, et un compte anglais les lisait en français. | ✅ | résolue en [#936](https://github.com/Cimavia/cimavia/issues/936) — refus nommés, rendus dans la langue de la requête par le filtre d'exception |

### Post-MVP — Parité multi-plateforme ([#20](https://github.com/Cimavia/cimavia/issues/20))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~M-1~~ | ~~**Les e2e ne tournent dans aucune porte**~~ : la CI lançait `pnpm turbo test`, qui exécute le script `test` de chaque paquet — les 186 e2e ont le leur (`test:e2e`) et n'étaient donc jamais exécutés en PR. Découvert en #36 : deux e2e cassés pendant des jours derrière une CI verte. | ✅ | résolu en **#130** — job `E2E (isolation multi-tenant)` sur chaque PR, **requis** dans les rulesets `main` et `staging`/`production` |
| ~~M-3~~ | ~~**Lecture iOS d'une note vocale web non vérifiée**~~ : Chrome produit du `audio/mp4`, mais aucun iPhone réel n'avait testé la lecture. | ✅ | résolue en [#394](https://github.com/Cimavia/cimavia/issues/394) — une note enregistrée depuis Chrome se lit sur l'iPhone du Coach bêta ; les cas Chromium sans AAC et Firefox restent en **P5-3** |
| ~~M-4~~ | ~~**Préparation média toujours dupliquée entre les deux features mobile**~~ (`feedback` ↔ `message`) — doublon de **P5-5**, la même dette suivie à deux endroits. | ✅ | résolue en [#96](https://github.com/Cimavia/cimavia/issues/96) — voir **P5-5** |
| ~~M-5~~ | ~~**Pas de presse-papier sur mobile**~~ : l'invitation se transmettait par `Share` (SMS, WhatsApp) et non par « Copier le code » comme la maquette. | ✅ | caduque en [#390](https://github.com/Cimavia/cimavia/issues/390) — il n'y a plus de code à transmettre, ni à copier ni à partager |
| ~~M-6~~ | ~~**Le `buster` du cache persisté se bump à la main**~~ (`CACHE_SCHEMA_VERSION`, `shared/lib/query.tsx`) : rien ne forçait à y penser, et la panne ne se voit pas chez celui qui développe — son cache est toujours neuf. | ✅ | résolue en **#187** — le buster est la version du produit, lue par `currentAppVersion()` |

### Post-MVP — Couleurs d'état (#37)

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~CE-1~~ | ~~**Le texte d'un média dans une bulle à soi garde ses couleurs de carte sur l'aplat `accent-fill`**~~ : `text-hi` à 3.85:1, `text-mid` à 2.22, `error-on` à 1.91 — compteur du lecteur audio, taille d'un fichier, pastille vidéo sans vignette, « format non pris en charge », erreurs de lecture. | ✅ | résolue en [#949](https://github.com/Cimavia/cimavia/issues/949) — un ton `fill` sur les médias, tout en blanc ; rail de lecture et icône de fichier compris |

## Livraison et déploiement

### P7 — Déploiement FR

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~P7-3~~ | ~~**Aucun e-mail de réinitialisation n'était envoyé**~~ : `sendResetPassword` journalisait le lien en `// MOCKED`, dernier du dépôt. Personne n'aurait pu récupérer son mot de passe en production. **Jamais inscrite ici au moment où elle a été prise** — c'est la règle de capture qui a été manquée, pas le raccourci qui était illégitime. | ✅ | résolue en **#63** — `MailService` + catalogue serveur FR/EN ([#62](https://github.com/Cimavia/cimavia/issues/62) · [#63](https://github.com/Cimavia/cimavia/issues/63)) |
| ~~P7-4~~ | ~~**MinIO est figé, et vulnérable là où il est exposé**~~ : MinIO a retiré ses images de Docker Hub (2026-09-13, E2E et déploiement NAS cassés) et ne publie plus d'édition communautaire. Les deux composes tirent désormais `quay.io/minio/minio:RELEASE.2025-09-07T16-13-09Z` et `quay.io/minio/mc:RELEASE.2025-08-13T08-35-41Z` — même digest que l'ancien `latest`, donc aucun changement, et aucun correctif à venir. Or cette version est visée par des écritures d'objets **sans authentification** (`CVE-2026-41145`, `CVE-2026-40344`) corrigées dans aucune image, et le NAS l'expose sur `s3-dev`, qu'aucune policy Access ne peut protéger puisque le téléphone appelle les URLs signées. Le dev local et l'E2E ne sont pas exposés, mais dépendent d'un registre que MinIO peut retirer à son tour. | ✅ | résolue en **[#257](https://github.com/Cimavia/cimavia/issues/257)** — SILO, fork maintenu de MinIO qui corrige les deux failles (`RELEASE.2026-04-17`), tiré d'un miroir `ghcr.io/cimavia` ; les données du NAS restent dans leur volume |
| ~~P7-6~~ | ~~**Le NAS était déployé par un runner auto-hébergé inscrit sur un dépôt PUBLIC**~~, conteneur `myoung34/github-runner` avec le socket Docker de l'hôte monté. Un contributeur déjà mergé une fois pouvait ouvrir une PR apportant son propre workflow `runs-on: [self-hosted, cimavia-dev]`, exécuté sur le NAS sans approbation (`first_time_contributors`) — c'est-à-dire root sur toute la machine. Tolérable tant que le NAS ne portait que des données synthétiques ; plus du tout depuis qu'il porte celles du Coach bêta ([#260](https://github.com/Cimavia/cimavia/issues/260)). **Jamais inscrite ici** : le runner date du montage du NAS en P7. | ✅ | résolue en **[#266](https://github.com/Cimavia/cimavia/issues/266)** — le NAS tire la version promue (`pull-preview.sh`), plus aucun runner. En attendant la PR, l'approbation des workflows de fork est passée à « all external contributors » le 2026-09-14 |
| ~~P7-8~~ | ~~**L'API signait ses URLs avec le compte ROOT du stockage**~~ : `deploy/dev/docker-compose.yml` passait la même paire à `MINIO_ROOT_USER` et à `S3_ACCESS_KEY_ID`. Or une clé d'accès est lisible **en clair dans chaque URL signée** (`X-Amz-Credential`), et c'est tout ce qu'exigeaient les deux écritures sans authentification que SILO corrige. Une fuite de l'environnement de l'API donnait l'administration complète du stockage, pas l'accès à ses médias. **Jamais inscrite ici** : le NAS n'a longtemps porté que des données synthétiques. | ✅ | résolue en **[#267](https://github.com/Cimavia/cimavia/issues/267)** — une clé dédiée, limitée aux objets du bucket, créée par `silo-setup` |
| ~~P7-9~~ | ~~**Une adresse invitée s'inscrit sans être vérifiée**~~ : depuis [#263](https://github.com/Cimavia/cimavia/issues/263), preview n'accepte que les adresses invitées ou listées — mais rien ne prouve que celui qui s'inscrit **possède** l'adresse. Qui connaît l'adresse d'un Athlete invité et pas encore inscrit peut créer le compte à sa place, trouver l'invitation qui l'y attend et accepter la liaison. Le mode `invitation` ferme la porte à qui ne connaît aucune adresse, pas à qui en connaît une. | ✅ | résolue en **[#270](https://github.com/Cimavia/cimavia/issues/270)** — l'inscription n'ouvre plus de session : un lien envoyé à l'adresse la vérifie, et la connexion est refusée tant qu'il n'a pas servi |
| ~~P7-11~~ | ~~**La CSP du web n'était qu'observée**~~ : depuis [#780](https://github.com/Cimavia/cimavia/issues/780), nginx envoyait la politique complète en `Content-Security-Policy-Report-Only` — un script injecté s'exécutait encore, seul un rapport partait chez Sentry. Seuls `frame-ancestors`, `object-src` et `base-uri` bloquaient. | ✅ | résolue en **[#816](https://github.com/Cimavia/cimavia/issues/816)** — un seul `Content-Security-Policy` bloquant, `report-uri` conservé ; l'image refuse de démarrer sur un DSN ou une origine des médias qui la rendraient muette |

### Post-MVP — Observabilité front ([#183](https://github.com/Cimavia/cimavia/issues/183))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~O-1~~ | ~~**Sentry ne couvre que l'API**~~, malgré trois documents qui annonçaient « les 3 couches ». Le web et le mobile n'avaient ni SDK ni Error Boundary : un crash de rendu donnait un écran blanc côté web, fermait l'app côté mobile, sans aucune trace. | ✅ | résolu en **[#181](https://github.com/Cimavia/cimavia/issues/181)** (web) et **[#182](https://github.com/Cimavia/cimavia/issues/182)** (mobile) — les trois documents redeviennent vrais par le code, pas par réécriture |
| ~~O-3~~ | ~~**Les routes `/api/auth/*` ne laissaient aucune ligne dans les journaux Pino**~~ : Better Auth est branché sur Fastify avant les middlewares de Nest, et le logger HTTP de `nestjs-pino` en est un. Connexion, inscription, réinitialisation : ni statut ni durée dans Axiom. Découvert au test de #433. | ✅ | résolue en **[#466](https://github.com/Cimavia/cimavia/issues/466)** — une ligne par requête par l'option `middleware` du module, et les erreurs de Better Auth chez Pino et Sentry |

### Post-MVP — Build et distribution iOS ([#134](https://github.com/Cimavia/cimavia/issues/134))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~IOS-1~~ | ~~**Les chaînes de permission iOS ne passent pas par i18next**~~ (règle dure n°6) : elles sont gravées dans l'`Info.plist` AU BUILD, avant que le moindre JS s'exécute. #134 affirmait que les localiser sortait de ce que la config Expo expose, et cette ligne l'a d'abord recopié. | ✅ | résolue en [#254](https://github.com/Cimavia/cimavia/issues/254) — `expo.locales`, construit par `app.config.ts` depuis le bloc `permission.ios` des catalogues i18next ; repli sur le français (encadré ci-dessous) |
| ~~IOS-2~~ | ~~**Pas de build iOS en CI**~~, comme pour Android : les builds partaient du poste de développement. Le déclencheur, « un runner macOS payant », reposait sur une prémisse fausse : EAS construit sur ses propres machines, la CI ne fait que lancer le build. | ✅ | résolue le 2026-11-11 — case « Lancer aussi les builds mobiles » de `promote-preview.yml` (encadré « Tranché le 2026-11-11 » de [livraison-et-deploiement.md](livraison-et-deploiement.md)) |
| ~~IOS-3~~ | ~~**`UIBackgroundModes: ["audio"]` déclaré sans usage**~~ : `expo-audio` le pose par défaut (`enableBackgroundPlayback`), et l'app ne jouait rien app fermée — un motif de rejet à la revue Apple. | ✅ | résolue en [#619](https://github.com/Cimavia/cimavia/issues/619) — `enableBackgroundRecording` en fait l'usage : la note vocale continue écran verrouillé ; `enableBackgroundPlayback: false` retire la lecture en arrière-plan qui le posait sans usage |
| ~~IOS-6~~ | ~~**La chaîne de notification du minuteur n'a aucun test**~~ : `timer-alert.ts`, `useTimerNotification.ts`, et le calcul des échéances enfermé dans `SessionDetailScreen`. Découvert en mesurant `usePushToken` pour #134. Couverte en #509 : les deux premiers par leurs tests unitaires, le calcul des échéances à travers l'écran, sur ce qui part vers `expo-notifications` (encadré « Tranché en #509 »). Le plafond iOS réel reste à IOS-5. | ✅ | résolue en [#253](https://github.com/Cimavia/cimavia/issues/253), livrée par [#509](https://github.com/Cimavia/cimavia/issues/509) |
| ~~IOS-5~~ | ~~**Le code écrit pour iOS n'a jamais tourné**~~ : `openOnIos` (documents du Plan et PDF des messages), HEIC → JPEG, `video/quicktime`, la notification `timeSensitive` du minuteur, l'enregistrement écran verrouillé et son relais (#619, #856), les demandes de permission en français (#254), `playsInSilentMode`. Aucun test ne pouvait les couvrir. | ✅ | résolue en [#394](https://github.com/Cimavia/cimavia/issues/394) — recette sur l'iPhone du Coach bêta, les sept lignes vues sans écart ; `playsInSilentMode`, cassé en bêta, l'avait été en [#393](https://github.com/Cimavia/cimavia/issues/393) |

### Post-MVP — Adoption d'une nouvelle version web ([#290](https://github.com/Cimavia/cimavia/issues/290))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~MAJ-2~~ | ~~**`location /assets/` émet deux en-têtes `Cache-Control`**~~ : `expires 1y` en pose un, `add_header` l'autre. Les navigateurs les concatènent et l'effet est le bon ; un cache intermédiaire pourrait n'en lire qu'un. | ✅ | résolue en [#817](https://github.com/Cimavia/cimavia/issues/817) — un seul `add_header Cache-Control "public, max-age=31536000, immutable"`, vérifié par le smoke test de `web-image.yml` |

## Messagerie et notifications

### P5 — Messagerie & débrief vocal

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~P5-1~~ | ~~**Pas de pagination sur les messages** : `GET /conversations/:id/messages` renvoie tout le fil.~~ | ✅ | résolue en [#77](https://github.com/Cimavia/cimavia/issues/77) — pages de 50 par curseur `(createdAt, id)`, remontée au web et au mobile |
| ~~P5-4~~ | ~~**Throttle push « first-unread » sans reprise temporelle** : une rafale de messages = 1 push, sans rappel.~~ | ✅ | résolue pour le push en [#539](https://github.com/Cimavia/cimavia/issues/539) — un push par message ; la trace garde le throttle (**N-3**, **N-8**) |
| ~~P5-5~~ | ~~**Préparation média dupliquée** entre `feature/feedback` et `feature/message` (mobile)~~. La moitié mobile↔web n'a jamais été une dette : elle s'est réglée en promotion **intra-app** côté web (#26), ce que la ligne d'origine annonçait à tort comme un partage à faire. | ✅ | résolue en [#96](https://github.com/Cimavia/cimavia/issues/96) — `shared/util/media.util.ts` paramétré par un `MediaProfile`, le déclencheur ayant fini par survenir : les deux copies contrôlaient les plafonds à deux endroits différents |
| ~~P2-1~~ / ~~P3-2~~ | ~~**Nouveau cas**~~ : supprimer une relation `CoachAthlete` ne cascade **rien** (aucune clé étrangère n’y mène : `Conversation`, `Plan`, `Invoice`… portent `coachId`/`athleteId` vers `User`), et les objets S3 de ce suivi seraient **orphelins en masse**. | ✅ | sans objet depuis le cadrage de [#213](https://github.com/Cimavia/cimavia/issues/213) — la rupture est une archive en lecture, rien n'est supprimé ; [#74](https://github.com/Cimavia/cimavia/issues/74) fermée |

### Post-MVP — Centre de notifications ([#39](https://github.com/Cimavia/cimavia/issues/39))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~N-2~~ | ~~**Aucune rétention ni purge** : la table `notification` grossit indéfiniment.~~ | ✅ | résolue en **#76** (avec #107) — les lues partent six mois après leur lecture, au tick ; une non-lue reste |
| ~~N-6~~ | ~~**Aucun groupement des ajustements de cycle** : ajouter trois séances à un cycle diffusé produit trois notifications.~~ | ✅ | résolue pour le push en [#98](https://github.com/Cimavia/cimavia/issues/98) — une rafale d'ajustements d'un même cycle ne vibre qu'une fois : dix minutes au plus de silence après un push parti, réarmées dès qu'une ligne du cycle est lue (toucher le push suffit) ; la trace garde une ligne par ajustement |
| ~~N-11~~ | ~~**Le push Android s'affiche sous un canal nommé en anglais** (règle dure n°6) : l'API n'envoie pas de `channelId`, et `expo-notifications` range la notification dans son canal de repli, « Miscellaneous ».~~ | ✅ | résolue en **#891** — l'API envoie `PUSH_CHANNEL_ID` (`@cmv/shared`), l'app pose ce canal sous le nom traduit « Activité » / « Activity », en reprenant les réglages du canal de repli (importance, vibration, visibilité), et ne retire ce dernier qu'une fois qu'aucune notification affichée ne peut y vivre |

### Post-MVP — Rappels ([#38](https://github.com/Cimavia/cimavia/issues/38))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~R-1~~ | ~~**Aucun push quand un rappel devient dû**~~ : sans scheduler, il n'apparaissait qu'au prochain chargement du centre. | ✅ | résolu en **#47** — tick externe horaire (`POST /internal/reminders/tick`), push idempotent via `pushedAt` |
| ~~R-2~~ | ~~**Pas de pagination** sur `GET /reminders` : deux segments bornés à 100 (à traiter / traités).~~ | ✅ | résolue en **#106** — `GET /reminders/pending` (borné à 100) et `GET /reminders/handled` (pages de 50, curseur `(updatedAt, id)`) ; totaux des segments par `GET /reminders/summary` |
| ~~R-3~~ | ~~**Pas de report d'échéance ni d'édition**~~ : reprogrammer un rappel demandait de le traiter puis d'en créer un autre — deux gestes, et un historique de doublons. | ✅ | résolu en **#105** — `PATCH /reminders/:id` (échéance et/ou note) + bouton « Repousser » sur l'écran **et** dans le centre de notifications — la cloche web en #105, le centre mobile en **#136** |
| ~~R-5~~ | ~~**Aucune rétention** des rappels `DONE`/`DISMISSED` : la table grossit indéfiniment (même famille que N-2).~~ | ✅ | résolue en **#107** — purgés six mois après leur dernière retouche, au tick ; un rappel à faire reste. La fenêtre de génération de 30 jours empêche un rappel généré purgé de renaître |

### Post-MVP — Messagerie sans interlocuteur ([#198](https://github.com/Cimavia/cimavia/issues/198))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~MI-1~~ | ~~**Le coach n'apprend pas tout de suite qu'un athlète l'a rejoint**~~ : le `staleTime` par défaut (60 s web, 5 min mobile) retenait `GET /me/counterparts`, et il fallait recharger la page pour voir la messagerie apparaître. | ✅ | déclencheur survenu **le jour même** (retour de bêta) — `staleTime: 0` sur cette seule requête, refetch au montage et au retour sur l'app. **La moitié athlète, corrigée en [#308](https://github.com/Cimavia/cimavia/issues/308)** : sur mobile, l'athlète qui venait de rejoindre n'avait pas non plus son onglet Messages — `useAcceptInvitation` énumérait ses invalidations et oubliait les contreparties, et le `staleTime: 0` n'y pouvait rien, la barre d'onglets restant montée sous `join`. Il invalide depuis tout le cache, comme le web, et par la même mutation : `acceptInvitationMutation` (`@cmv/shared`), écrite une fois pour ne plus diverger |

### Post-MVP — Note vocale écran verrouillé ([#619](https://github.com/Cimavia/cimavia/issues/619))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~NV-3~~ | ~~**Le mobile ne borne pas la capture vocale**~~ : `CmvAudioRecorder` enregistre sans plafond, et une note de plus de cinq minutes n'est refusée — en entier — qu'à l'envoi. Le web s'arrête au plafond du profil en gardant la capture (#340). | ✅ | résolue en **#856** — le natif clôt la note au plafond et elle part ; la parole continue dans une note neuve tant qu'une place reste, sinon l'écran dit l'arrêt |
| ~~NV-4~~ | ~~**Une note relayée peut masquer l'échec de la précédente**~~ : au plafond, la note close part pendant que la parole continue (#856). Si son envoi dure plus de cinq minutes, la suivante appelle `mutate()` sur la même mutation : TanStack Query cesse d'observer la première, et son échec n'est plus affiché. | ✅ | résolue en **#858** — les notes partent l'une après l'autre (`scope`), l'échec est retenu par le `onError` des options, et ne s'efface qu'au début d'une capture lancée à la main |

## Planifications

### P3 — Planifications

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~P3-1~~ | ~~**Push non envoyé à la diffusion**~~ : `notifyPlanPublished` journalisait au lieu d'émettre. | ✅ | résolu en **p4-4** — `expo-server-sdk` branché dans `NotificationService`, table `PushToken` |
| ~~P3-3~~ | ~~**Documents non lisibles hors-ligne**~~ : servis par des URLs signées à TTL court (5 min). | ✅ | résolue en [#95](https://github.com/Cimavia/cimavia/issues/95) — documents ET déroulé descendus sur l'appareil à la première ouverture en ligne. Le TTL, lui, n'a pas bougé : c'est le CLIENT qui a changé |
| ~~P3-4~~ | ~~**Écrans coach de P1 jamais construits**~~ (nav, liste d'athlètes, invitation, fiche). | ✅ | résolu en **p3-8** — `CmvAppShell`, `/athletes`, invitation, fiche athlète |
| ~~P3-6~~ | ~~**Tuile « Factures en attente » non branchée**~~ : affichait `—`, marquée `// MOCKED`. | ✅ | résolue en **P6** — branchée sur `pendingCount(invoices)` |
| ~~P3-2~~ | ~~**Objets S3 orphelins après suppression d'une planif**~~ : une copie de document partage la clé objet de la bibliothèque. | ✅ | résolue en [#72](https://github.com/Cimavia/cimavia/issues/72) — le balayage compte toutes les colonnes de clé, copies comprises (`referencedObjectKeys`) : une copie qui cite encore la clé retient l'objet, la dernière partie le libère |

### Post-MVP — Copie d'une semaine ([#4](https://github.com/Cimavia/cimavia/issues/4))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~P2-1~~ / ~~P3-2~~ | ~~**Nouveau déclencheur**~~ : vider la semaine cible cascade ses `ScheduledSessionExerciseDocument` **sans** passer par `deleteObjectIfUnreferenced`. Si la cible portait la dernière copie d'une clé dont l'exercice de bibliothèque est déjà supprimé, l'objet reste orphelin. Le *collage*, lui, va dans le sens sûr (plus de copies = plus de références = objet retenu, jamais purgé pendant qu'il sert). | ✅ | résolue en [#72](https://github.com/Cimavia/cimavia/issues/72) — l'objet que la dernière copie laisse est ramassé par le balayage |

### Post-MVP — Plage d'une semaine à cheval sur deux mois ([#322](https://github.com/Cimavia/cimavia/issues/322))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~DR-1~~ | ~~**L'ordre jour/mois de la plage est pensé pour le français**~~ : `formatIsoDateRange` (`@cmv/shared`) posait les deux bornes côte à côte, chacune formatée seule — « 12 – Oct 18 » en `en-US`. | ✅ | résolue en [#89](https://github.com/Cimavia/cimavia/issues/89) — le mois partagé s'écrit du côté où la langue le place (« Oct 12 – 18 »), lu sur un rendu réel (`dayLeads`), toujours sans `formatRange` |

### Post-MVP — Report d'un cycle diffusé ([#231](https://github.com/Cimavia/cimavia/issues/231))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~CD-1~~ | ~~**Le rappel « le cycle se termine » ne suit pas un cycle décalé**~~ : le tick génère `PLAN_ENDING` une fois par cycle (index d'unicité), à sept jours de la fin calculée. Reporté ou rallongé d'une semaine insérée après ce point, le cycle gardait un rappel daté de son ancienne fin, et aucun ne venait pour la nouvelle. | ✅ | résolue en [#946](https://github.com/Cimavia/cimavia/issues/946) — le tick du propriétaire recale en place le rappel généré, `PENDING`, resté sur l'échéance d'une fin antérieure. Un rappel que le Coach a déplacé garde sa date, un rappel déjà traité le reste (« Tranché en #946 ») |

## Qualité et dépôt

### Post-MVP — Qualité & analyse statique

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~Q-1~~ | ~~**Couverture non mesurée sur le web et le mobile**~~ : `sonar.coverage.exclusions` n'écartait la mesure que sur `@cmv/shared`, les trois autres paquets étant hors de vue. Les trois tiers sont levés — API en **#57** (e2e instrumentés, 2,6 % → ~86 %), web en **#58**, mobile en **#59** (Vitest, périmètre total). | ✅ | [#56](https://github.com/Cimavia/cimavia/issues/56) → ~~[#57](https://github.com/Cimavia/cimavia/issues/57)~~ ~~[#58](https://github.com/Cimavia/cimavia/issues/58)~~ ~~[#59](https://github.com/Cimavia/cimavia/issues/59)~~ |
| ~~Q-2~~ | ~~**nginx tourne en root dans l'image web**~~ (`apps/web/Dockerfile`), signalé par Sonar (`docker:S6471`). Passée à `nginxinc/nginx-unprivileged` (uid 101, port 8080). | ✅ | ~~[#83](https://github.com/Cimavia/cimavia/issues/83)~~ résolu en [#379](https://github.com/Cimavia/cimavia/issues/379) |
| ~~Q-3~~ | ~~**Les e2e ne sont pas typecheckés**~~ : `apps/api/test/` était hors de l'`include` du tsconfig, donc le seul filet de la couche API (cf. Q-1) tournait sans vérification de types — 16 erreurs y dormaient. | ✅ | résolu en **#130** ([#126](https://github.com/Cimavia/cimavia/issues/126)), complété en **#57** — `tsconfig.test.json` couvre `test/` **et** les deux configs Vitest, branché sur le `typecheck` de l'API |
| ~~Q-4~~ | ~~**Les composants et écrans web n'ont pas de filet** : la couverture est mesurée depuis #56, elle affiche ce qu'elle mesure. 169 fichiers `component/` + `screen/` (105 web, 64 mobile), dont **89** portent de la logique — état dérivé, filtres, tris, `switch` ; les 80 autres n'ont rien à affirmer.~~ Le harnais de rendu web et les **8 plus chargés** sont livrés en **#188** ; celui du mobile en **#156**. Le reste est faisable au coup par coup, le jour où on y touche. La bibliothèque (`feature/library`) est couverte en **#507**, le reste du web en **#508** : 99,9 % des lignes, 97,9 % des conditions, hors gardes mortes, supprimées en #512. Le mobile l'est en **#509** : 99,0 % des lignes, 97,2 % des conditions, hors gardes mortes (#512) et hors [#519](https://github.com/Cimavia/cimavia/issues/519), dont le code a été supprimé depuis en #723. | ✅ | résolue en [#507](https://github.com/Cimavia/cimavia/issues/507), [#508](https://github.com/Cimavia/cimavia/issues/508) et [#509](https://github.com/Cimavia/cimavia/issues/509) — [#188](https://github.com/Cimavia/cimavia/issues/188) · volet mobile : **#156** (et non #137, qui ne traite que des adaptateurs de formatage — pointeur corrigé en #156) |
| ~~Q-5~~ | ~~**La Quality Gate bloque la CI alors que `main` est rouge**~~ : la période de code neuf était `days: 30`, héritée de l'instance et jamais choisie ; tout ce qui avait moins d'un mois pesait dans `new_coverage`, et le job sur `push: main` échouait à chaque merge. Le mode « previous version » n'était pas disponible tant qu'aucune version n'était envoyée au scan. | ✅ | [#186](https://github.com/Cimavia/cimavia/issues/186) pose `sonar.projectVersion` ; période passée en `previous_version` dans SonarCloud (constaté par l'API le 2026-09-25) ; [#318](https://github.com/Cimavia/cimavia/issues/318) rend sa référence juste — voir « Tranché en #318 » |

### Post-MVP — Rôle des cibles de feature du mobile ([#896](https://github.com/Cimavia/cimavia/issues/896))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~Q-8~~ | ~~**35 `Pressable` de feature, dans 22 fichiers, n'annoncent pas « bouton »**~~ (#199) : rappels, notifications, factures, mais aussi les liens de l'auth, « Retirer » d'un média, les cartes de séance, de conversation et d'athlète. Ceux qui avaient un test étaient pressés par `pressText()`, l'ancien geste par le texte. Chaque cible porte désormais son rôle (`button`, `link`, `tab`, `radio`) et son état ; `pressText()` a disparu, et la règle Biome `usePressableRole` refuse un `Pressable` sans rôle. | ✅ | ~~[#896](https://github.com/Cimavia/cimavia/issues/896)~~ — voir « Tranché en #896 » |

### v1.0 — Garde-fous du dépôt ([#621](https://github.com/Cimavia/cimavia/issues/621))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~GF-1~~ | ~~**Un `findUnique` regroupé pourrait rendre la ligne d'un tenant à l'autre, dans un cas que rien n'atteint**~~ (#626). Prisma rattache chaque ligne d'un lot à sa requête par les champs du `where`, dans leur ordre. Un appelant du client tenant qui écrirait lui-même la colonne tenant AVANT une clé composée qui la contient (`coachId_athleteId` de `CoachAthlete`, `AthleteSheet`) ferait comparer la valeur de la clé composée, pas celle du filtre : lu dans le même tick que la lecture légitime de l'autre coach, il recevrait sa ligne. Constaté sur le plan compilé, jamais en vrai : aucun `findUnique` ne passe aujourd'hui par le client tenant. La parade est dans `scopeWhere` — retirer du `where` les clés du filtre avant de les reposer en dernier —, avec un e2e concurrent sur clé composée pour la tenir. | ✅ | résolue en [#814](https://github.com/Cimavia/cimavia/issues/814) — le filtre passe sous `AND`, et Prisma ne regroupe plus les `findUnique` (« Tranché en #814 ») |
| ~~GF-4~~ | ~~**La tenancy n'est plus à 100 % de mutants tués**~~ (#677) : 96,81 % au premier job qui a fini depuis le passage à trois workers, et donc rouge chaque lundi. Onze survivants sont des filtres ou des contrôles de l'extension que rien ne tient (composition `scopeWhere`, `membershipFrozenOrThrow`, refus d'un parent introuvable), les autres sont des équivalents probables à déclarer à leur ligne. La liste varie d'une passe à l'autre : 17 en CI, 14 en local, quatre mutants de `tenant-scope.ts` survivant d'un côté et sortant en erreur de l'autre. | ✅ | résolue en [#814](https://github.com/Cimavia/cimavia/issues/814) — 6 survivants tenus par un test, 9 équivalents retirés du code, 3 déclarés (« Tranché en #814 ») |
| ~~GF-5~~ | ~~**91 % des mutants de la tenancy rejouent toute la suite**~~ (#677) : leurs fixtures vivent dans des `beforeAll`, dont Stryker ne rattache la couverture à aucun test. Chacun coûte les 1 113 tests, d'où 2 h 49 en CI à trois workers. | ✅ | résolue en [#815](https://github.com/Cimavia/cimavia/issues/815) — la passe ne rattache toujours pas les `beforeAll`, mais s'arrête au premier test en échec dans un ordre fixé, du plus rapide au plus lent (« Tranché en #815 ») |

## Séances et exercices

### P2 — Exercices & Séances

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~P2-3~~ | ~~**Pas de drag & drop** dans le SessionBuilder~~ : réordonnancement par boutons ↑/↓. | ✅ | jamais vraie pour le `SessionBuilder`, qui a le glisser **depuis son commit de création** — [#165](https://github.com/Cimavia/cimavia/issues/165) l'annonçait (« absorbe #93 ») sans que #93 soit fermée. [#93](https://github.com/Cimavia/cimavia/issues/93), recyclée, a couvert les **deux surfaces qui manquaient** : la séance planifiée et les séances d'une journée |
| ~~P2-5~~ | ~~**Suppression d'un document : pas de rollback**~~. L'objet S3 partait **avant** la ligne — ordre choisi volontairement : une base qui refusait ensuite la ligne laissait un document pointer vers un objet disparu. | ✅ | résolue en [#75](https://github.com/Cimavia/cimavia/issues/75) — la ligne d'abord, l'objet par `ObjectPurgeService` et sa file, pour les quatre gestes qui retirent un document (« Tranché en #75 ») |
| ~~P2-1~~ | ~~**Objets orphelins en object storage**~~ : upload réussi mais `POST /documents` échoué → fichier dans le bucket sans ligne en base. | ✅ | résolue en [#72](https://github.com/Cimavia/cimavia/issues/72) — `sweep-orphans.cli`, un balayage lancé à la main sous l'identité root du stockage, en simulation par défaut. L'automatiser reste ouvert : BO-1 |

### Post-MVP — Refonte du modèle d'exercice ([#157](https://github.com/Cimavia/cimavia/issues/157))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~EX-1~~ | ~~**`description` survit à côté d'`instructions`**~~ : phase *expand* d'un expand/migrate/contract. Deux sources pour la même consigne, dans l'exercice et dans sa copie diffusée : modifier la consigne laissait l'ancienne description, que l'API servait encore. La moitié `category` → `tags` était close depuis #163. *Nommée **R-1** avant [#624](https://github.com/Cimavia/cimavia/issues/624), comme une dette des rappels — la migration `20260824070000_reprise_descriptions_en_consigne` la cite encore sous ce nom, et renvoie à `richDocumentFromPlainText` (`@cmv/shared`), retirée avec la description.* | ✅ | résolue en [#954](https://github.com/Cimavia/cimavia/issues/954) — champ retiré des DTO, colonne retirée des deux tables |

### Post-MVP — Quitter une saisie non enregistrée ([#327](https://github.com/Cimavia/cimavia/issues/327))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~G-1~~ | ~~**Le panneau d'une séance planifiée n'est pas gardé** : son titre, ses notes et sa date se perdent sans confirmation, qu'on navigue hors du cycle ou qu'on referme le panneau. Il ne remonte aucun état « modifié » au constructeur, qui ne garde que l'en-tête et la facturation. Trois champs courts, là où les constructeurs de bibliothèque portent des grilles entières.~~ | ✅ | résolue par [#518](https://github.com/Cimavia/cimavia/issues/518) : le panneau porte désormais une grille de dosage par exercice, et le déclencheur (« trois champs courts ») ne tenait plus. Fermer le panneau ou quitter le cycle demande, comme les constructeurs |

### Post-MVP — Lisibilité du constructeur ([#525](https://github.com/Cimavia/cimavia/issues/525))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~L-1~~ | ~~**L'écriture des durées est figée en français**~~ : `formatTrainingDuration` rendait « 45 s · 3' · 2'30 » à un compte anglais aussi. | ✅ | résolue en [#950](https://github.com/Cimavia/cimavia/issues/950) — la langue est un paramètre obligatoire : « 45 s · 3 min · 2:30 » en anglais |

### Post-MVP — La séance par blocs ([#714](https://github.com/Cimavia/cimavia/issues/714))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| ~~BL-1~~ | ~~**Les deux modèles de séance cohabitent** sur les mêmes lignes `SessionExercise` et `ScheduledSessionExercise` (*expand*, #716) : enregistrer une séance par exercices efface ses blocs — séance-type comme séance planifiée —, et l'inverse. #723 rejoue donc la reprise sur les lignes restées sans bloc avant de retirer l'ancien modèle. L'ancienne liste `exercises` montre chaque entrée ajoutée par la reprise — une étape de circuit, de libre ou d'AMRAP — comme un exercice sans dosage, et le décompte du débrief (`trackingSummary`) ne lit que l'ancien suivi. Depuis #722, une séance par blocs se lit, se coche et se débriefe bloc par bloc, sur mobile et sur web ; une séance planifiée sans bloc garde sa lecture par exercice, et le débrief n'en compte que les lignes sans bloc (`trackedExercises`). Depuis #719, le constructeur de séance-type n'écrit plus que des blocs ; depuis #720, la séance planifiée par blocs se compose geste par geste, et depuis #721 ses valeurs se règlent dans Dosage, semaine par semaine. Une séance planifiée sans bloc garde l'éditeur à plat. Sans effet tant que l'épic se promeut d'un bloc, #715 à #723 ensemble.~~ | ✅ | résolue en **[#723](https://github.com/Cimavia/cimavia/issues/723)** — la migration de *contract* retire l'ancien modèle, après une garde qui refuse toute ligne restée sans bloc |
