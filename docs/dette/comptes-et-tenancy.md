# Dette technique — Comptes, capacités et tenancy

Un domaine du [journal de dette](../dette-technique.md) : la règle de capture, les statuts et la
liste des domaines vivent dans l'index.

---

## Post-MVP — Dashboard coach ([#110](https://github.com/Cimavia/cimavia/issues/110))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| D-1 | **Sept requêtes au chargement de `/`** (athlètes, planifs, débriefs, factures, conversations, résumé des rappels, non-lues) : la jointure du tableau est faite côté client, sans endpoint d'agrégat. Le **polling** de deux d'entre elles a été coupé sur cet écran (#113) — il ne reste que celui du badge, qui est sa raison d'être. Le tableau rend par ailleurs **toutes** ses lignes, `GET /athletes` n'étant pas borné : même déclencheur, même épic. | 🟢 | [#114](https://github.com/Cimavia/cimavia/issues/114) *(épic : [#139](https://github.com/Cimavia/cimavia/issues/139) agrégat · [#140](https://github.com/Cimavia/cimavia/issues/140) pagination)* |

*Résolues, à l'[archive](archive.md) : D-2, D-3.*

> **Tranché en #52** (aucune information lue deux fois) : c'est la contrainte qui a façonné l'écran,
> parce que sept tuiles offrent sept occasions de recompter la même chose. Trois conséquences.
> **(1)** « Factures en attente » **exclut désormais les factures en retard** : `OVERDUE` étant
> *dérivé* et non stocké, l'ancien filtre `status === PENDING` les comptait des deux côtés — et
> rangeait parmi les factures qui vont bien celles qu'il faut relancer. Les deux compteurs
> **partitionnent** l'impayé (`countPendingInvoices` + `countOverdueInvoices`). Corollaire visible :
> le chiffre de la tuile existante a baissé, ce n'est pas une régression.
> **(2)** « Rappels dus » compte les rappels **non traités**, pas les non lus — sinon dérouler la
> cloche viderait une tuile « à traiter » sans qu'aucun rappel n'ait été traité (`readAt` ≠ `status`,
> cf. #44). D'où `GET /reminders/summary`, distinct du compteur du badge.
> **(3)** « Notifications non lues » affiche **exactement** le nombre de la cloche, donc **recoupe
> volontairement** « Rappels dus », qu'il inclut. Redondance assumée : afficher un nombre voisin mais
> différent de celui montré à 300 px au-dessus serait plus déroutant que la redondance elle-même. La
> cloche est une union par construction ; la tuile en est le panneau indicateur, et son libellé y
> renvoie.

> **Écart de maquette, ~~consigné~~ RÉSOLU en #113** : `coach_dashboard_athletes.dc.html` décrivait
> **un seul écran** — strip de statistiques **au-dessus d'un tableau d'athlètes** — là où
> l'implémentation avait scindé en `/` (tuiles) et `/athletes` (grille de cartes). Le tableau est
> revenu sur `/`, et `/athletes` a été **supprimé** : son invitation et sa fiche athlète ont
> déménagé (en-tête et bouton de ligne), et la route survit en **redirection** vers `/` — un 404 sur
> un chemin qu'on a soi-même publié serait une régression gratuite.

> **Tranché en #113** (ce que le tableau montre, et ce qu'il ne montre pas) :
> **(1)** la colonne **« Dernière activité » de la maquette est supprimée**, pas reportée. Les
> colonnes « Débriefs » et « Messages » la remplacent en disant *quoi* attend une réponse et en y
> **menant** ; elle aurait de toute façon été partiellement fausse, une séance faite **sans** débrief
> n'apparaissant dans aucune liste que le coach charge.
> **(2)** pas de **sous-titre « spécialité »** sous le nom : `AthleteSheetDto` n'a qu'un `content`
> texte libre, il n'y a aucune donnée derrière.
> **(3)** pas de **badge de statut de relation** : `CoachAthleteStatus.PENDING` n'est jamais écrit
> (`@default(ACTIVE)`, et `InvitationService` pose `ACTIVE`), et les services filtrent sur `ACTIVE`.
> Une colonne de badges tous identiques n'informe personne. Les clés i18n correspondantes ont été
> purgées.
> **(4)** ~~la pastille d'identité est en **fond neutre**~~ — **RÉSOLU en #118/#119** : la famille
> *décorative* `decor` est entrée dans `@cmv/tokens`, distincte des familles d'**états** (arbitrage
> #37), et chaque ligne porte la photo ou les initiales colorées de l'athlète. Voir « Photo de
> profil » plus bas.
> **(5)** le **chevron de fin de ligne** attend sa destination : il reviendra avec une route
> `/athletes/$athleteId`. En attendant, c'est le bouton « Fiche » qui ouvre le panneau — un chevron
> qui n'ouvre qu'un tiroir mentirait sur ce qui suit.

> **Tranché en #123** (ce que la barre d'outils filtre, et ce qu'elle refuse de trier) :
> **(1)** le sélecteur **« Trier : activité récente » de la maquette n'est pas livré**, et pas par
> paresse : l'activité d'un athlète n'est mesurable par **aucune** donnée que cet écran charge. Les
> deux candidates ont été vérifiées — `ConversationDto.lastMessageAt` ne porte pas l'auteur du
> dernier message, donc un coach qui écrit dans le vide **remet à zéro** le compteur d'inactivité de
> l'athlète qu'il vient de relancer ; `CoachFeedbackSummaryDto.createdAt` est exact mais garde
> l'angle mort de #113, une séance faite **sans** débrief n'apparaissant nulle part. Trier là-dessus
> mettrait **en bas** de liste l'athlète qui s'entraîne sans débriefer — et un *ordre* faux ne se
> voit pas, là où une colonne manquante affiche au moins « — ». La donnée honnête (dernière séance
> `DONE`, dernier débrief, dernier message **de l'athlète**) se calcule côté serveur ; aucune issue
> ne la porte, c'est délibéré.
> **(2)** l'ordre est donc **alphabétique**, ce qui est le pendant d'une recherche par nom. L'ordre
> d'arrivée servi par l'API (`joinedAt desc`) n'était perceptible par personne.
> **(3)** **« À relancer » a été redéfini en « Cycle terminé »** : le libellé de la maquette n'avait
> aucune définition métier, celui-ci en a une, entièrement calculable — *son cycle est terminé et
> rien ne lui succède*. La seconde moitié est **garantie par `selectCurrentPlan`**, qui élit un cycle
> à venir avant un cycle terminé : un athlète déjà replanifié ne peut pas y tomber. Le libellé dit le
> fait, comme « Sans plan » à côté de lui ; c'est l'état vide qui porte l'action.
> **(4)** les deux filtres sont **disjoints par construction** (une ligne a un cycle courant ou n'en
> a pas) et ne recomptent aucune tuile — celles-ci comptent des *cycles*, pas des athlètes qui en
> manquent. C'est la contrainte de #52 appliquée au filtrage.
> **(5)** ils **disparaissent** quand `GET /plans` n'a pas répondu, et un `?filter=` hérité est
> ignoré : `AthleteRow.plan` vaut alors `null` pour tout le monde, et « Sans plan » annoncerait
> **tous** les athlètes. `null` n'est pas zéro, y compris dans un filtre.
> **(6)** l'état de la barre vit dans **l'URL** (`?q=`, `?filter=`), en `replace` : un filtre qui ne
> survit pas à F5 n'est pas le même produit, mais ce n'est pas une étape de navigation — le bouton
> Retour doit quitter l'écran, pas rembobiner la frappe.

> **Tranché en [#704](https://github.com/Cimavia/cimavia/issues/704)** (le débrief qu'ouvre la
> colonne « Débriefs ») : le compteur mène au non-lu qui attend **depuis le plus longtemps**, pas au
> plus récent — retour du Coach bêta : la file se vide dans l'ordre, rien ne reste enterré sous les
> récents. « Ancien » se lit sur **`updatedAt`, pas `createdAt`** : un débrief lu repasse non lu
> quand l'athlète le complète, et n'attend le coach que depuis. Classé par création, un débrief d'il
> y a un mois revenu ce matin passerait devant celui qui attend depuis une semaine ; classé ainsi, le
> lien ouvre le dernier non-lu de la boîte de réception, triée par `updatedAt` décroissant.
> **Rectifié en [#201](https://github.com/Cimavia/cimavia/issues/201)** : le calcul était exact
> parce que le tableau chargeait tous les débriefs. La boîte étant paginée, le compteur par athlète
> et ce lien sont servis par l'API sur toute la boîte (`GET /feedbacks/counts`, `byAthlete`) — et
> non « le plus ancien parmi les 30 derniers ». Même règle, départagée par l'id comme le curseur ;
> `oldestUnreadId` vaut `null` si le non-lu élu a été lu entre deux lectures, et le compteur reste.

> **Deux écarts volontaires** à la même maquette : les tuiles sont réparties en **deux rangées**
> nommées (« À traiter » / « Vue d'ensemble ») là où la maquette n'en prévoyait qu'une de quatre —
> à sept, une strip unique redevient une grille indifférenciée où rien ne ressort ; et les tuiles
> « à traiter » sont **cliquables**, alors que la strip de la maquette est décorative — une tuile qui
> annonce du travail sans y mener est un cul-de-sac. **Tranché en #703** : cliquable ne suffisait pas,
> rien ne le montrait. Une carte qui ouvre un écran porte un **chevron** (web : posé par `CmvCard`
> lui-même, qui répond aussi au survol et au focus ; mobile : `DashboardTile`), plutôt qu'un simple
> effet de survol, invisible avant le geste et absent au tactile.

> **Tranché en #301** (la fiche s'édite une fois REÇUE, pas « tant qu'il n'y a pas d'erreur ») :
> le panneau web rendait un échec de lecture comme une fiche vierge, et `PUT` remplace — le coach
> effaçait des mois de notes en croyant commencer la fiche. Deux décisions :
> - **Le critère est `data !== undefined`, pas `isError`**, contrairement au mobile en apparence.
>   Sur le web, `refetchOnWindowFocus` relance la lecture au retour d'onglet ; si elle échoue,
>   `isError` passe à vrai alors que la fiche est en cache, et un rendu branché dessus masquerait le
>   formulaire avec le brouillon. Le mobile n'a pas ce piège : son mode édition ne dépend pas de
>   `isError`. Un test (`AthleteSheetPanel.test.tsx`) tient ce cas.
> - **Pas de garde serveur dans cette PR** — celle qu'envisageait #301, refuser un `PUT` qui vide
>   une fiche non vide, ne couvrait même pas son scénario : le coach y écrit deux lignes, le `PUT`
>   n'est pas vide. La garde utile porte sur la version lue (concurrence optimiste), touche les
>   quatre paquets, et part en [#440](https://github.com/Cimavia/cimavia/issues/440) → **D-3**.
> - **La fiche « (moi) » fonctionne, et la fiche devient unique par COUPLE.** Rendre l'échec
>   visible a révélé que la ligne d'auto-coaching (#14) répondait 404 depuis toujours :
>   `assertOwnedAthlete` cherchait une ligne `CoachAthlete` que le CHECK `coach_athlete_not_self`
>   interdit. Même garde que les cycles désormais — soi-même passe, capacité athlète exigée. Mais
>   l'unicité sur `athleteId` datait d'un athlète à un seul coach : un compte qui se coache ET a un
>   coach porte deux fiches, et le second `PUT` tombait en 500 sur la contrainte. Migration
>   `20260926120000_fiche_athlete_par_coach` : `@@unique([coachId, athleteId])`, sans risque sur
>   l'existant. Le tenancy scopant sur `coachId`, aucune des deux fiches ne voit l'autre.

> **Tranché en [#440](https://github.com/Cimavia/cimavia/issues/440)** (la fiche refuse une
> écriture fondée sur une version périmée) : ce que le code ne dit pas seul, et qui vaut pour
> [#604](https://github.com/Cimavia/cimavia/issues/604).
>
> - **La version est `updatedAt`, pas un compteur.** Prisma l'avance à chaque `update` et
>   `updateMany` sans qu'aucun chemin d'écriture ait à y penser ; un compteur `version` s'incrémente
>   à la main, et un seul chemin oublié rouvrirait l'écrasement silencieux. La milliseconde suffit :
>   deux écritures dans la même milliseconde n'arrivent pas avec des humains qui tapent. Pas de
>   migration. *Nuancé en #604* : la version d'une semaine avance aussi quand l'une de ses séances
>   change, et celle-là s'avance à la main (**MC-4**).
> - **Le client cite la version sur laquelle la saisie a COMMENCÉ**, pas celle du cache au moment
>   d'enregistrer. Sur le web, `refetchOnWindowFocus` range au retour d'onglet la version qu'un
>   autre onglet a écrite : la citer ferait passer le brouillon par-dessus, garde comprise. Elle se
>   fige à la première frappe (web) ou à « Modifier » (mobile).
> - **« Recharger » remplace la saisie** par la dernière version (maquette #597 : « Recharger
>   remplace la saisie par la dernière version, sans fusion »), et seulement une fois celle-ci
>   reçue : sur une relecture ratée, la saisie et le bandeau restent.
> - **Le 409 porte un code** — `STALE_WRITE` à l'origine, depuis #698 le `type`
>   `urn:cimavia:problem:stale-write` (`isStaleWriteError`, `@cmv/shared`), comme
>   `CapabilityBlocker` : d'autres refus sont des 409, et y proposer « Recharger » ne servirait à
>   rien. Le web ne le double pas d'un toast — le bandeau le dit à côté de la saisie.
> - **La garde de version vient après celle du tenant** : un autre coach reçoit 404, jamais 409,
>   qui lui dirait que la fiche existe.
> - **Contrat cassé** : `expectedUpdatedAt` est requis. Un APK installé qui ne l'envoie pas reçoit
>   400 en enregistrant la fiche, sans perte — le mobile garde la saisie sur un échec. Le nouvel APK
>   part avec la promotion du NAS, comme en #599.

---

## Post-MVP — Capacités coach/athlète ([#7](https://github.com/Cimavia/cimavia/issues/7))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| C-1 | **`role` et les capacités coexistent sans contrainte qui les lie.** `User` porte `isCoach`/`isAthlete` (le droit) **et** `role` (le persona d'affichage). Les deux chemins d'écriture les tiennent alignés — le `databaseHook` à la création, `CapabilityService` à la modification ; `/update-user` est fermé depuis #310 — mais rien en base ne l'impose. C'est le comportement **voulu**, pas un bug : un persona n'est pas un droit, et le second peut légitimement survivre au premier. | 🟢 | — *(déclencheur : quelqu'un qui prendrait la divergence pour une incohérence et « réparerait » en resynchronisant)* |

*Résolues, à l'[archive](archive.md) : C-2, C-3.*

> **Appris en #10** (l'ordre des gardes globales n'est pas celui qu'on croit) : deux `APP_GUARD`
> s'exécutent dans l'ordre où leurs **providers** sont enregistrés, et ceux du module **racine**
> passent AVANT ceux des modules importés. `CapabilitiesGuard` déclarée dans `AppModule` tournait
> donc avant l'AuthGuard de `@thallesp/nestjs-better-auth` — c'est-à-dire avant que `request.user`
> existe. Rien ne l'a dit tant qu'aucune route ne déclarait de capacité ; les 230 e2e sont tombés
> **en bloc** à la première déclaration. D'où `CapabilityModule`, importé après `BetterAuthModule`,
> dont c'est toute la raison d'être. Ce qui a rendu la panne lisible plutôt que silencieuse : la
> garde **lève** quand l'utilisateur manque alors qu'une capacité est exigée. Un `return false`
> aurait donné des 403 diffus ; un `return true`, une garde inerte que personne n'aurait remarquée.
> Corollaire : toute garde globale ajoutée se pose dans un module, jamais dans `AppModule`.

> **Appris en #10** (la panne de #44/#51, une seconde fois) : le centre de notifications lit les
> `Reminder`, seul modèle métier sans scope athlète. Sa route ne déclarait aucune capacité — le
> scope se dérivait du rôle de l'acteur, ce qui la masquait. Dès que `tenantField` a cessé de lire
> `actor.role`, l'écran entier est passé en **500**. C'est mot pour mot ce que l'encadré plus haut
> annonçait : « toute future entité mono-rôle devra porter les deux gardes ». La règle vaut aussi
> à l'envers — **tout chemin partagé qui touche une entité mono-capacité doit déclarer laquelle**,
> même quand le reste de ce qu'il lit n'en a pas besoin.

> **Tranché en #10** (la route porte la capacité qu'elle exerce) : `@RequireCapability("coach")`
> remplace `@Roles([Role.COACH])` et sert **deux** mécanismes — la garde en fait une exigence,
> l'interceptor en fait le champ de scope. Une déclaration, deux lecteurs, via un helper partagé :
> exigence et scope ne peuvent pas diverger. Ce qui l'a rendu nécessaire, ce sont les trois routes
> servant les deux capacités (`/invoices`, `/conversations`, messages), dont le `@Roles([COACH,
> ATHLETE])` n'exigeait **rien de réel** — tout compte authentifié le satisfaisait. Ce n'était pas
> une exigence, c'était un scope déguisé.
>
> Le cas double s'y résout en trois temps, et le troisième est le seul qui compte : `?as=coach`
> honoré si le compte porte la capacité (403 sinon), capacité unique du compte si elle l'est —
> ce n'est pas un défaut, c'est la seule réponse possible, et c'est ce qui fait qu'aucun client
> n'a eu à changer — et **400** quand le compte cumule sans préciser. Répondre « les émises » par
> convention aurait laissé croire qu'on voit tout : le fallback exact qu'interdit la règle n°5.
>
> Conséquence tenue : le scope tenant reste **une colonne unique**, jamais un `OR` sur les deux. La
> règle dure n°1 ne change pas de forme. Une liste fusionnée l'aurait exigé, en contredisant au
> passage les sections nommées de #129.
>
> *Renversé en [#593](https://github.com/Cimavia/cimavia/issues/593)* pour sa première moitié : la
> colonne unique cède à un **filtre composé au sein d'une capacité** — propriétaire, ou droit
> d'accès qui vise l'acteur ou l'une de ses entreprises, ou participation à une conversation (voir
> « Tranché en #593 »). La seconde moitié tient : **jamais un `OR` entre les deux capacités**, et un
> compte qui cumule ne voit toujours qu'un espace à la fois.

> **Tranché en #10** (`role` disparaît du `TenantContext`) : une fois les cinq branchements
> convertis, plus rien ne le lisait côté API. Le retirer transforme la règle en contrainte — un
> service qui voudrait dériver un droit du persona ne compile plus. Même geste que `CapabilitySource`
> côté client en #9 : la règle exécutable vaut mieux que la règle déclarée.

> **Corrigé dans #10** (une route sans titre n'a pas à en réclamer un) : `/me/notifications` avait
> reçu `@RequireCapability("either")` pour une raison purement technique — `tenantField` refusait la
> table `Reminder` sans capacité exercée. C'était un effet de bord pris pour une décision : un
> centre de notifications montre ce qui est **adressé** au compte, sans notion de titre, et
> l'exiger aurait obligé un compte à double capacité à choisir à quel titre il consulte ses
> notifications — pour n'en voir que la moitié. La route ne déclare donc plus rien ; c'est
> `runAsCapability` qui précise le titre **au plus près** de la lecture des rappels. Le repère pour
> la suite : quand une route touche une ressource mono-capacité sans être elle-même d'un seul
> titre, c'est la LECTURE qu'on qualifie, jamais la route. Deux e2e figent le contraste — 400 sur
> les factures, 200 sur les notifications, pour le même compte.
>
> *Précisé en [#622](https://github.com/Cimavia/cimavia/issues/622)* : « ne déclare plus rien »
> est devenu `@ExercisesNoCapability()`. Le comportement est le même, mais l'absence de
> déclaration ne veut plus rien dire.

> **Tranché en [#622](https://github.com/Cimavia/cimavia/issues/622)** (chaque route déclare son
> scope) : onze routes reposaient sur l'absence de décorateur, et rien ne distinguait ce choix
> d'un oubli. L'issue parlait d'un décorateur « même scope pour les deux capacités » ; c'est trop
> étroit — seules huit routes sont dans ce cas (notifications, tokens push, préférences d'envoi).
> `me/counterparts` lit les deux espaces à la fois, `me/capabilities` agit sur le compte lui-même,
> `/version` ne touche aucune donnée tenant. Ce que les onze partagent, c'est d'être
> **authentifiées sans titre** (`exercised: null`, tout compte passe, Entreprise comprise) : d'où
> `@ExercisesNoCapability()`.
>
> Il pose la **même clé** de métadonnée que `@RequireCapability` (valeur `"none"`) : sur une
> méthode, il remplace la capacité du contrôleur, et garde comme interceptor lisent toujours une
> seule déclaration. `routeDeclarationOf` est le seul lecteur de la clé ; `requiredCapabilityOf`
> traduit `"none"` en `null`.
>
> Le test est un **e2e** et non un unitaire, alors qu'il ne fait que compiler `AppModule` :
> importer `AppModule` valide l'environnement dès l'évaluation du décorateur, et seule la config
> e2e charge `.env.test`. Il énumère les contrôleurs **montés** (`DiscoveryService`), pas les
> fichiers `*.controller.ts`, et fige aussi la surface joignable sans session (`@AllowAnonymous`,
> `@OptionalAuth`, dont il lit les clés sur les décorateurs mêmes, la librairie ne les exportant
> pas). La garde, elle, ne refuse pas une route non déclarée à l'exécution :
> le test couvre toutes les routes montées, un refus au runtime ferait doublon.
>
> L'issue demandait que la déclaration accueille la classe d'opération (#603) et le droit accordé
> (#605). Ni l'une ni l'autre ne lit la route : #603 décide la classe **par modèle**, dans
> l'extension, et #605 ajoute le droit **dans le filtre**, sous la même capacité. Rien à y
> préparer, donc — sinon que tout passe par `routeDeclarationOf` : si une route doit un jour en
> dire plus, c'est le type de sa valeur qui change, pas le test.

> **Tranché en #129** (un basculeur d'espace, et non des sections) : l'épique #7 prescrivait
> « pas de switch exclusif », et une première version a donc livré une nav SECTIONNÉE — douze
> entrées, deux contextes empilés. Une maquette a fait changer d'avis : le basculeur en montre
> sept et un seul. Ce qui rend le mode exclusif acceptable, c'est la **pastille sur l'espace
> inactif** — l'objection était « on rate ce qui se passe de l'autre côté », elle y répond. Le
> décompte ventilé qu'elle suppose n'existe pas (une notification n'a aucune capacité
> destinataire) : il part en [#176](https://github.com/Cimavia/cimavia/issues/176), et l'intervalle
> est le risque assumé. L'énoncé de #7 a été corrigé le même jour — une épique qui prescrit
> l'inverse de ce qui est livré est pire qu'une épique muette.
>
> **L'espace courant se DÉDUIT de l'URL** côté web, sans état applicatif : le chemin dit déjà à
> quel univers on est (`/library` est coach), et `?as=` tranche pour les deux routes servies aux
> deux — ce qui règle au passage leur double surlignage. Un état séparé aurait pu diverger de la
> page affichée, et montrer le menu coach au-dessus d'un écran d'athlète. Mobile ne peut pas s'en
> remettre à l'URL : il garde un **contexte**, et le sélecteur se pose à droite du titre de l'écran
> — sous lui, il aurait l'air d'un filtre de la liste.
>
> **Ce que l'issue annonçait de travers** : « dix onglets ne tiennent pas dans une barre ». La
> table `TABS` en compte **sept**, dont quatre servis aux deux capacités — le manque n'était pas le
> nombre mais l'absence de bascule. La densité des sept onglets reste un sujet de design ouvert.
>
> **Deux classes de tokens inexistantes** ont été introduites puis corrigées : `text-cmv-text-low`
> (le token est `lo`) et `text-cmv-accent-on` sur un fond `accent` plein (c'est `text-cmv-text-hi`,
> `accent-on` servant sur `accent-soft`). Tailwind ne génère simplement pas une classe inconnue :
> ni `tsc`, ni `biome`, ni le build ne le voient, et le texte sort sans couleur. Depuis
> [#178](https://github.com/Cimavia/cimavia/issues/178), `pnpm check:tokens` (en CI) refuse une
> classe que Tailwind ne génère pas.
>
> **Le piège trouvé en chemin** : les écrans partagés branchaient leur titre, leurs listes vides et
> leurs boutons sur `useCapabilities().isCoach` — la capacité **possédée**. Un compte cumulant
> lisant ses factures « en tant qu'athlète » y aurait vu l'en-tête du coach et le bouton « marquer
> payée ». D'où `useActingCapability()`, qui rend le titre EXERCÉ et vaut pour la présentation ;
> `capabilitiesOf` reste pour les gardes. La règle : dès qu'un écran sert les deux capacités, ce
> qu'il MONTRE suit le titre, pas ce que le compte possède.

> **Tranché en [#343](https://github.com/Cimavia/cimavia/issues/343)** (un écran d'un seul titre lit
> au sien, pas au titre exercé) : c'est le pendant de la règle de #129. Sur mobile, le titre exercé
> est un ÉTAT, posé par le sélecteur de Factures et Messages, par « Mes coachs » ou par une
> notification (#344), et rien ne le ramène au changement d'onglet. Le tableau de bord du coach le
> lisait pourtant : un compte double revenu de ses factures « en tant qu'athlète » y comptait ses
> factures REÇUES. La réponse à un débrief aussi, et l'API, qui cherche le fil sous le titre reçu,
> la refusait.
>
> - **L'écran impose son titre** : `useExercisedCapability(pinned)` le fait passer avant le
>   sélecteur, et rend toujours `null` à un compte mono-capacité — l'URL reste nue. Le tableau de
>   bord lit en coach ; un débrief se répond en coach ou en athlète selon son écran.
> - **Il y emmène son titre** : depuis un écran coach, la tuile « factures en retard » et le rappel
>   d'une facture ouvrent Factures par `useOpenAs("coach")`, qui bascule le sélecteur avant de
>   naviguer — le geste de `openDestination` pour une notification. Sinon la tuile comptait les
>   factures du coach et menait aux factures reçues.
> - **Écarté : garder l'onglet sur le titre exercé** (`redirectForPath`). Il aurait chassé le coach
>   de son tableau de bord, ou basculé le sélecteur dans son dos à chaque onglet.
> - **Écarté aussi : déduire le titre du chemin**, comme le web (`spaceOfPath`) — proposé deux fois
>   en revue de la PR. Sur mobile, les onglets restent montés : un tableau de bord resté sous
>   `/session/…` relirait ses factures en athlète, en arrière-plan. `usePushToken`, à la racine,
>   route un message au titre exercé (#344) : l'écran affiché au moment du push en déciderait.
>   Et les écrans hors barre d'onglets (`/feedbacks`, `/reminders`, `/session`) demanderaient une
>   seconde table. Le prix assumé : un nouvel écran d'un seul titre doit passer le sien.
> - **Écarté encore : un fournisseur posé par l'écran** (`<PinnedCapability value="coach">`),
>   proposé en revue pour couvrir ses descendants. Les hooks qu'appelle l'écran lui-même sont
>   AU-DESSUS de ce qu'il rend : il faudrait scinder chaque écran en enveloppe + contenu, pour un
>   oubli tout aussi possible — une enveloppe se néglige comme un paramètre. Rien de ce que rendent
>   ces écrans ne dépend du titre aujourd'hui : la puce « à propos de… » du `MessageBubble` est
>   masquée dans un débrief.
> - **Le web avait le même trou par l'URL** : `?as=` primait sur le chemin partout, et `/?as=athlete`
>   montrait le menu athlète au-dessus du tableau de bord coach. Il ne vaut plus que sur les routes
>   servies aux deux, les seules où la nav le pose ; ailleurs, le chemin, puis le persona.

> **Appris en #14** (deux classes Tailwind concurrentes ne se départagent pas par la chaîne) : le
> fond d'alerte des tuiles du tableau de bord avait disparu côté web. `CmvCard` posait
> `bg-cmv-surface`, `DashboardTile` ajoutait `bg-cmv-error-soft` via `className`, et `cn` ne résout
> pas les conflits — choix assumé, écrit dans `cn.util.ts`. Les deux classes se retrouvaient donc
> sur l'élément, et c'est l'ordre de **génération dans la feuille CSS** qui tranchait, pas celui de
> la chaîne : hors de notre contrôle, et invisible de toute porte. D'où `surfaceClassName`, une
> prop qui REMPLACE le fond par défaut au lieu de s'y ajouter — le survol par défaut la respecte
> aussi, sinon il écrasait la couleur au passage de la souris. Règle générale : tant que `cn` reste
> sans `tailwind-merge`, une surcharge de couleur passe par une prop dédiée, jamais par
> `className`. Mobile n'était pas touché — NativeWind ne compose pas les classes de la même façon.

> **Tranché en #14** (« (moi) » se déduit de la SESSION, pas d'un drapeau porté par chaque DTO) :
> le compte apparaît dans ses propres listes d'athlètes, où son nom ne se distingue de rien. Un
> premier essai avait ajouté `isSelf` à `AthleteRow` — il n'aurait couvert que le tableau de suivi.
> Les onze surfaces concernées (sélecteur et titre du builder, cartes de cycles, tableau, liste et
> détail des débriefs, fiche athlète, dashboard mobile…) n'ont en commun qu'un `athleteId` :
> propager un marqueur aurait demandé de toucher quatre schémas, et d'y penser au cinquième. D'où
> `useAthleteLabel`, qui compare à l'id de session. `isSelf` reste sur `CoachAthleteDto` seul, où
> il décrit une propriété de la DONNÉE — cette relation-là n'existe pas en base.
>
> Deux exclusions volontaires : les **initiales** d'avatar, calculées sur le nom brut (« Dual Curl
> (moi) » donnerait « DC »… ou pire), et la **messagerie**, fermée en auto-coaching — aucun fil
> avec soi-même ne peut exister.

> **Tranché en #14** (l'auto-coach est une entrée SYNTHÉTIQUE de sa propre liste) : un coach qui
> se coache n'a pas de ligne `CoachAthlete`, et ne peut pas en avoir — le CHECK
> `coach_athlete_not_self` l'interdit depuis #11. `GET /athletes` fabrique donc son entrée, marquée
> `isSelf`, en tête. Le prix est une ligne sans réalité en base ; le bénéfice est que **le builder
> web et le tableau de bord ne changent pas**, eux qui lisent déjà cette route. L'alternative
> — un `athleteId` absent valant « pour moi » — a été écartée : elle entre en collision frontale
> avec #144 (`athleteId` nullable = cycle **sans athlète affecté**), qui donne à cette absence un
> sens opposé.
>
> **#17 absorbée** : elle et #14 traitaient le même verrou par les deux bouts. `publish` exige une
> facturation saisie (gating P6) et notifie l'athlète deux fois — en solo, le coach devrait se
> facturer lui-même pour diffuser son propre cycle, et recevrait deux notifications de lui-même.
> Impossible donc de livrer #14 « en gardant la state machine `DRAFT → PUBLISHED` », ce qu'elle
> demandait, sans lever ces trois choses. Ce qui NE change pas : la state machine elle-même, qui
> donne au cycle ses `ScheduledSession` lisibles et débriefables — un cycle solo se vit comme les
> autres.
>
> **Ce que l'issue annonçait de travers** : elle demandait de modifier `ExerciseController` et
> `SessionController`. `Exercise` et `Session` sont scopés sur `coachId` **seul** — un compte
> `isCoach` compose déjà sa bibliothèque, et depuis toujours. Le verrou tenait en une méthode,
> `PlanService.assertAthleteOwned`. La messagerie, elle, était **déjà** fermée en solo
> (`resolvePair` exige une relation des deux côtés) : un e2e fige ce comportement plutôt que de le
> supposer acquis.

> **Tranché en #11** (le premier `CHECK` du projet) : « on ne peut pas être son propre coach » est
> un invariant absolu, pas une règle de service susceptible d'avoir une exception — il vit donc
> dans la table (`coach_athlete_not_self`), conformément à `architecture-choice.md`. Le refus 409
> du service reste, pour le message ; le CHECK est ce qui SURVIT à un second chemin de création qui
> oublierait la garde. Mesuré plutôt que supposé : la garde retirée, l'écriture est bien refusée,
> mais en **500** au lieu de 409 — le filet tient, il ne parle simplement pas français. C'est le
> bon partage. Attention pour la suite : Prisma ne modélise pas les CHECK, ils ne figurent donc pas
> dans `schema.prisma` et ne se lisent QUE dans les migrations.

> **Appris en #11** (la chaîne de coachs est linéaire, et peut déjà boucler) : `athleteId` étant
> `@unique`, chaque compte a au plus un coach — la structure est une **forêt**, et « remonter la
> chaîne » un parcours sans branchement, bien plus simple que ce que l'issue laissait attendre.
> Mais une remontée naïve ne termine pas si la base contient DÉJÀ un cycle, et pend jusqu'au
> timeout. D'où l'ensemble de visités, qui sépare deux choses que rien ne distinguerait autrement :
> l'invité est dans la chaîne (**409**, refus métier) et on repasse sur un nœud tiers (**erreur** —
> données incohérentes, à voir tout de suite plutôt que déguisées en refus).
>
> *Renversé en [#599](https://github.com/Cimavia/cimavia/issues/599)* : l'unicité porte désormais sur le couple, un compte a 0..N coachs, et
> la forêt devient un graphe. Repasser sur un compte déjà vu ne prouve plus rien — A suivi par B et
> C, tous deux suivis par D, atteint D deux fois sans boucle. L'ensemble de visités aurait rendu une
> 500 à cette invitation valide. La boucle se cherche donc APRÈS le chargement, par
> `hasCoachCycle` (`coach-graph.ts`), qui distingue un compte « en cours » d'un compte « terminé ».
> Le partage tient : invité au-dessus de l'inviteur → **409** ; boucle déjà en base → **erreur**.

> **Tranché en #9** (les capacités sont des colonnes Prisma **ET** des `additionalFields`) :
> l'épique annonçait « colonnes Prisma directes, **hors** `additionalFields` Better Auth — qui ne
> gère que des scalaires ». La prémisse est juste, la conclusion non : `FieldType` vaut `"string" |
> "number" | "boolean" | "date" | "json" | …`, et un booléen *est* un scalaire. Surtout, la
> déclaration n'est pas un choix — Better Auth ne renvoie dans `session.user` que les champs
> **déclarés**. Des colonnes seules ne seraient jamais remontées jusqu'à `useSession()` :
> `capabilitiesOf` aurait rendu « aucune capacité » à tout le monde, donc sidebar web vide, onglets
> mobile vides et redirections d'atterrissage cassées — sans qu'aucune porte ne le voie, puisque ni
> `tsc`, ni `biome`, ni `vite build` ne lisent la forme d'une session. C'est le mode de panne déjà
> consigné plus haut (« Appris en #20 »), rencontré une seconde fois : **le câblage d'auth n'a pas
> plus de porte que le câblage de nav**. Corollaire : tout champ de session ajouté se déclare aux
> trois endroits — `auth.config.ts` et les deux `inferAdditionalFields` — dans le même commit.

> **Tranché en #9** (`role` survit, comme persona seul) : le supprimer aurait été plus propre sur le
> papier, mais il répond à une question que les capacités ne savent pas poser — sur quel univers
> atterrit un compte qui en cumule deux. Il reste donc, dépouillé : `CapabilitySource` ne le
> contient **pas**, ce qui rend la règle exécutable plutôt que déclarative — un écran qui voudrait
> en dériver un droit ne compile pas. Un test le fige (`ignore role, qui ne fonde plus aucun droit`).

> **Tranché en #9** (le sens de dérivation s'inverse en #12) : les capacités sont déclarées
> `input: false` et **dérivées** du `role` envoyé au signup, par le `databaseHook` qui validait déjà
> ce rôle. Sans ce hook, un compte créé après #9 naîtrait aux `@default(false)` du schéma — sans
> aucune capacité — là où la migration vient de servir correctement les comptes existants : deux
> chemins de création, deux résultats. #12 inverse le sens (les cases à cocher deviennent l'entrée,
> `role` la déduction) ; d'ici là, aucun compte ne peut cumuler, et c'est ce qui rend #9 sans effet
> observable.

> **Tranché en [#310](https://github.com/Cimavia/cimavia/issues/310)** (`input: true` ouvre aussi
> l'update, un hook le referme) : Better Auth applique la même déclaration à l'inscription et à
> `POST /api/auth/update-user`. Les cases à cocher de #12 exigeant `input: true`, n'importe quel
> compte pouvait réécrire ses capacités par cette route — sans `assertRemovable` (un coach quittait
> ses athlètes actifs), sans la règle « au moins une », sans recalcul de `role`. Ce troisième chemin
> d'écriture, qui échappait à C-1, est fermé par `databaseHooks.user.update.before`, qui refuse
> `isCoach`, `isAthlete` et `role` en **400 `FIELD_NOT_ALLOWED`** — le code que Better Auth rend
> déjà pour un champ `input: false`, pas un 403 : le compte a le droit de changer ses capacités,
> seulement pas là. Le hook **ne voit pas** `CapabilityService`, et ce n'est pas un trou : le
> service écrit par Prisma, hors de l'adapter Better Auth. Le « corriger » en y faisant passer
> `PATCH /me/capabilities` le ferait refuser par son propre verrou.

---

## Post-MVP — Invitations qui attendent, refus et e-mail ([#146](https://github.com/Cimavia/cimavia/issues/146) · [#147](https://github.com/Cimavia/cimavia/issues/147))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| I-2 | **Les mailers nomment une route WEB en clair** — `/account` (`NotificationMailer`), `/register` (`InvitationMailer`), et depuis [#270](https://github.com/Cimavia/cimavia/issues/270) `/verify-email`, `/login` et `/forgot-password` (`EmailVerificationMailer`). Aucun test ne peut les garder : l'API ne connaît pas le routeur du client. Renommer l'un de ces fichiers de route casse le lien **en silence**. Tous passent par `webPage` (`infra/mail/web-page.ts`), et le nom du fichier est cité à côté de chaque appel — c'est la seule parade, un `grep` le trouve. | 🟢 | — *(déclencheur : le jour où l'on renomme une route web ; rien à préparer avant)* |

*Résolues, à l'[archive](archive.md) : I-1, I-3, I-4.*

> **Tranché en [#951](https://github.com/Cimavia/cimavia/issues/951)** (l'e-mail d'invitation part dans la langue de l'inviteur) : celle du
> compte Coach ou Entreprise qui invite, lien vers la politique compris. L'invité sans compte n'a
> pas de langue à lire. Un sélecteur à chaque invitation, et sa colonne en base, ont été écartés :
> un geste de plus pour tous, là où coach et athlète parlent presque toujours la même langue. Écart
> assumé : un Coach francophone écrit en français à un anglophone. Le nom et la langue se lisent
> avant de savoir si l'adresse a un compte, pour que la durée de la réponse ne le dise pas (#924).

> **Tranché en #146** (le canal dépend de l'adresse, et la réponse HTTP ne le trahit jamais) :
> émettre une invitation nominative prend l'une de deux voies, et ce qu'elles ont en commun est le
> cœur de la décision — **le coach reçoit son invitation à l'identique dans les deux cas**. Sans
> cette symétrie, la route deviendrait un oracle d'existence de compte. *(Une troisième voie —
> l'invitation générique, qui ne prévenait personne — a disparu en #390.)*
>
> - **Adresse rattachée à un compte portant la capacité ATHLÈTE** : notification (centre + push).
>   Il a une application où lire, l'e-mail doublerait un message qu'il verra de toute façon.
> - **Tout le reste** — pas de compte, ou un compte sans capacité athlète : **e-mail**. C'est le cas
>   le plus courant, celui du nouvel athlète qu'on invite, et c'est exactement lui qui ne recevait
>   rien : le déclencheur écrit dans #146 n'était traité qu'à moitié tant que ce canal manquait.
>
> Les trois types `INVITATION_*` restent **hors de `EMAILABLE_NOTIFICATION_TYPES`** : ils ne visent
> que des comptes existants. L'e-mail d'invitation, lui, n'est pas soumis à l'opt-in de #65 — cet
> opt-in est un réglage de compte, et le destinataire n'en a pas.

> **Tranché en #146** (l'adresse se compare NORMALISÉE, et c'était un bug) : `Invitation.email` est
> tapé par le coach, `User.email` par l'athlète. La comparaison était brute, si bien qu'une adresse
> saisie `Lea@Exemple.fr` pour un compte `lea@exemple.fr` produisait une invitation **définitivement
> inutilisable** — refusée à l'acceptation, sans message qui dise pourquoi. Normalisée à l'écriture
> **et** à la comparaison : la première seule ne rattraperait pas les lignes déjà en base, la
> seconde seule laisserait la colonne porter deux formes du même destinataire.

> **Tranché en #146** (`DECLINED` est une valeur à part, et le seul état qui s'efface) : « le coach
> a annulé » (`REVOKED`) et « l'athlète a dit non » (`DECLINED`) ne se remplacent pas — les fondre
> ferait perdre au coach la seule information qui l'intéresse.
>
> `DELETE /invitations/:id` n'accepte donc que `DECLINED`, et le refus des trois autres états n'est
> pas une précaution : chacun perdrait quelque chose de différent. **`PENDING`** — la retirer est
> une révocation, c'est-à-dire une autre transition, qui a sa route depuis #524 ; la déguiser en
> suppression ferait disparaître une invitation encore acceptable sans le dire à qui l'a reçue.
> **`ACCEPTED`** — la ligne est la trace de la façon dont la relation s'est nouée
> (`acceptedByAthleteId`). **`REVOKED`** — ~~aucune route ne la produit~~ la ligne a déjà quitté la
> liste du coach, et elle reste en base pour que son destinataire lise « retirée » (*Tranché en
> #524* ci-dessous).
>
> ~~Le refus exige une **correspondance d'adresse en toutes circonstances**, là où l'acceptation ne
> la vérifie que sur une invitation nominative.~~ **Renversé en #390** : toute invitation est
> nominative, les deux gestes vérifient donc l'adresse — et y répondent 404 (encadré *Tranché en
> #390* ci-dessous).

> **Tranché en #524** (retirer est une transition, et elle se dit à qui l'a reçue — à lui seul) :
>
> - **`REVOKED` reste en base, mais quitte la liste du coach** (`GET /invitations` l'écarte). C'est
>   son propre geste, il n'a rien à y apprendre ; la ligne existe pour l'athlète, pas pour lui.
> - **Accepter ou refuser une invitation retirée rend 410 « Invitation retirée par le coach »**, et
>   non le 404 « déjà utilisée » des autres statuts : une carte ouverte avant le retrait reste
>   cliquable, et « introuvable » laisserait croire à une panne. Ce 410 vient **après** la
>   vérification d'adresse de #390 — un tiers, lui, lit toujours 404. Le message est en français
>   comme tous ceux de l'API (#319) : les clients l'affichent tel quel, toast sur le web, sur place
>   sur le mobile.
> - **La condition `PENDING` est dans l'écriture** (`updateMany … where status = PENDING`), pas
>   seulement dans la lecture qui la précède : une acceptation passée entre les deux n'est pas
>   réécrite en révocation, le coach lit 409. L'inverse — une acceptation qui écraserait une
>   révocation de la même milliseconde — n'est pas gardé : `accept` écrit sans condition depuis
>   #146, et la fenêtre ne justifie pas de le reprendre ici.
> - Une invitation **expirée** reste révocable : l'expiration est une date, pas un statut. Ce qui
>   est parti — e-mail, push, `INVITATION_RECEIVED` dans le centre — ne se rattrape pas, et
>   aucune notification n'annonce le retrait. Cette transition ouvre la seconde option de #314
>   sans trancher entre les deux — c'est fait depuis, encadré suivant.

> **Tranché en #314** (cesser de coacher RETIRE les invitations en attente, plutôt que de les
> refuser à l'acceptation) : l'issue laissait le choix, et la révocation l'emporte pour deux raisons.
> L'athlète voit la carte disparaître de sa liste — un refus à l'acceptation la laissait affichée,
> puis en échec au clic —, et une carte déjà ouverte affiche le 410 de #524, qui dit vrai. Surtout,
> **réactiver la capacité ne ressuscite rien** : un refus à l'acceptation aurait rendu acceptables,
> sans prévenir, des invitations vieilles de plusieurs jours ; le coach qui revient réinvite.
>
> - La révocation et l'écriture de `isCoach` sont dans **la même transaction** : aucune invitation
>   ne survit au retrait. Retirer la seule capacité athlète n'y touche pas.
> - Les invitations émises AVANT par un compte qui ne coache déjà plus sont rattrapées par une
>   **migration de données** (`20261005090000_revoke_ex_coach_invitations`), qui ne touche aucune
>   ligne sur une base propre.
> - L'avertissement du retrait (`warnCoach`, web et mobile) le dit : c'est à l'UI de prévenir
>   (`CapabilityService`).
> - **Fenêtre non gardée**, la même qu'en #524 : une acceptation qui passerait entre la vérification
>   des athlètes actifs et l'écriture du retrait, à la milliseconde près, lierait encore l'athlète.
>   La fermer exigerait une transaction sérialisable ; c'est disproportionné pour ce risque.

> **Tranché en #147** (la carte s'affiche dans les DEUX branches — l'issue disait le contraire) :
> son corps rangeait la carte d'invitation dans la seule branche « aucun coach », où un athlète déjà
> lié n'arrive jamais ; #146, lui, exigeait qu'il la voie. Les deux ne pouvaient pas être vrais.
>
> C'est #146 qui l'emporte, et pour une raison qui n'est pas d'arbitrage mais d'usage : **refuser
> est le geste UTILE dans ce cas** — c'est lui qui vide la liste d'attente de l'inviteur. La masquer
> laisserait un coach persuadé d'avoir invité quelqu'un qui ne verra jamais rien. « Rejoindre » est
> alors désactivé **avec sa raison écrite au-dessus** : un bouton grisé sans explication laisse
> chercher ce qui cloche, alors que la cause est une règle du produit (au plus un coach).
>
> *Renversé en [#599](https://github.com/Cimavia/cimavia/issues/599)* pour sa seconde moitié : la règle « au plus un coach » tombe, une
> seconde invitation s'accepte, et ni le bouton grisé ni sa raison n'ont plus d'objet. La carte
> reste affichée dans les deux branches, pour la même raison qu'ici.
>
> Le libellé ne dit pas « quitte d'abord cette relation » : **aucune route ne supprime une
> `CoachAthlete`**. Envoyer vers un geste inexistant serait pire que de ne rien proposer — c'est
> exactement ce que fait déjà, à tort, `account.capabilities.blocked.ACTIVE_COACH`.

> **Tranché en #147** (`INVITATION_DECLINED` SUPPRIME une destination, il n'en comble pas une) :
> c'est le seul branchement sur le TYPE des deux tables de routage, et l'exact inverse du repli de
> `REMINDER_DUE` (#46) — là-bas le type comble une destination absente, ici il en retire une qui
> existe. La raison n'est pas que l'écran manque : il est là, c'est le panneau d'invitations du
> coach. C'est l'**entité** qui est morte — l'invitation refusée a quitté `PENDING`, elle ne
> s'affiche plus, et l'y envoyer ferait chercher une ligne qui n'y est plus.
>
> Les deux autres se branchent par CAPACITÉ comme le reste de la table, sans une ligne sur le type :
> coach → `/` (web) et `/dashboard` (mobile), où le nouvel athlète apparaît ; athlète → `/my-coach`
> et `/join`, où l'invitation s'accepte. L'entrée `{ to: "/" }` du web porte son `search` — trois
> clés requises mais possiblement `undefined` (#123) —, sans quoi elle ne compile pas.

> **Tranché en #147** (le premier motif de confirmation du mobile est un composant, pas une alerte
> native) : `apps/mobile` n'avait AUCUN geste destructif confirmé, ni le moindre `Alert.alert`. Le
> refus d'invitation en demandait un, et l'alerte native aurait été le réflexe — elle est écartée
> pour deux raisons cumulées : elle ignore NativeWind (donc les tokens, règle dure n°3), et elle est
> invisible du harnais de rendu, qui monte l'arbre en `react-native-web` (dette **Q-6**). Un geste
> protégé par une alerte serait un geste **non éprouvé**. `CmvConfirmButton` est donc le jumeau de
> celui du web, armement en deux temps compris — la parité est le point : un même refus doit
> demander la même chose des deux côtés.

> **Écarts de maquette assumés** : `auth_onboarding.dc.html` § *MOBILE · ACCEPTATION D'INVITATION*
> décrit un **écran plein** — avatar, « Marc Keller t'invite », code **pré-rempli depuis ton lien
> d'invitation**, « Rejoindre Marc ». La carte porte un **« Refuser »** que la maquette ne prévoit
> pas, sans quoi une invitation non désirée resterait en attente jusqu'à son expiration.
> ~~Elle se pose au-dessus du formulaire de code, qui ne devait pas fermer le chemin des invitations
> génériques ; le lien profond qui pré-remplit le code n'existe pas.~~ **Renversé en #390** : il n'y
> a plus ni formulaire ni code — la carte est le seul chemin, et l'e-mail dit de s'inscrire avec
> l'adresse qui l'a reçu.

> **Tranché en #390** (l'invitation se désigne par son `id`, et l'adresse se vérifie AVANT tout le
> reste) : le code servait de secret ; il disparaît du contrat et de la base, et c'est l'adresse de
> la session qui fait le verrou (`POST /invitations/:id/accept|decline`). L'`id`, lui, n'est pas un
> secret — il circule dans la carte et dans les notifications. D'où l'ordre des vérifications :
> **une adresse qui ne correspond pas rend 404 « Invitation introuvable », comme un `id` inconnu, et
> AVANT le statut et l'échéance**. Répondre « expirée » ou « déjà utilisée » à un tiers lui
> apprendrait le sort d'une invitation qui ne le regarde pas ; répondre 400 « destinée à une autre
> adresse », comme le faisait le refus, lui confirmerait qu'elle existe.

> **Tranché en #390** (la migration écrit le sort de chaque invitation générique, elle ne le
> suppose pas) : une générique **acceptée** garde sa ligne — c'est la trace de la façon dont la
> relation s'est nouée — et prend l'adresse, normalisée, de l'athlète qui l'a acceptée. **Toutes
> les autres sont supprimées** : celles qui attendaient (personne n'est plus en mesure de les
> accepter, et leur coach les voyait sans pouvoir rien en faire) et les acceptées dont l'athlète a
> supprimé son compte (plus d'adresse à leur donner). La colonne `email` devient alors obligatoire.
> Côté athlète sans coach, l'écran **affiche l'adresse de son compte** : sans code à saisir, une
> invitation partie vers une autre adresse ne s'afficherait jamais, et c'est cette adresse-là qu'il
> doit donner à son coach.

---

## Post-MVP — Session perdue et changement de compte côté web ([#336](https://github.com/Cimavia/cimavia/issues/336) · [#337](https://github.com/Cimavia/cimavia/issues/337) · [#341](https://github.com/Cimavia/cimavia/issues/341))

> **Tranché en [#336](https://github.com/Cimavia/cimavia/issues/336)** (reconnexion SUR PLACE, pas
> de redirection) : l'issue demandait qu'un 401 rejoue la déconnexion — purge, toast, renvoi vers
> `/login`. Or ce qu'elle reprochait était un constructeur **perdu**, et un renvoi démonte l'écran :
> la saisie serait partie tout de suite au lieu de partir au retour sur l'onglet. D'où :
>
> - **Un 401 ne redirige pas**, il fait relire la session (`createQueryClient`, `recheckSession`),
>   posé sur les *caches* TanStack et non dans `defaultOptions` — un `onError` d'écran remplacerait
>   celui-ci. La garde décide seule, que la perte vienne de l'API ou du retour sur l'onglet.
> - **`CmvRoleGate` distingue un écran jamais monté d'un écran perdu.** Le premier renvoie vers
>   `/login` ; le second reste monté (`inert`) sous `ReauthOverlay`, au même endroit de l'arbre —
>   le déplacer le remonterait et son état partirait. `isPending` n'est plus consulté une fois
>   l'écran perdu : la relecture au retour sur l'onglet le repasse à vrai et démontait l'écran.
> - **L'e-mail de la fenêtre n'est pas saisissable** : on ne reprend l'écran que sous le compte qui
>   l'a monté. Un autre identifiant, y compris une session d'un autre compte ouverte dans un autre
>   onglet, ne reprend pas l'écran — « Changer de compte » purge tout avant de partir.
> - **Voile opaque** : sur un poste partagé, celui qui trouve l'onglet ne doit pas lire l'écran du
>   compte parti. Le titre ne dit pas « expirée » : expiration, révocation et déconnexion depuis un
>   autre onglet arrivent toutes ici.
> - **Aucun toast sur un 401** (`useMutationToast`) : la fenêtre nomme déjà la cause.
>
> Conséquence pour [#327](https://github.com/Cimavia/cimavia/issues/327) (garde « modifications
> non enregistrées ») : aucune navigation ne part sur un 401, le `useBlocker` n'a donc pas
> d'exception à prévoir pour ce cas. Le mobile avait le même trou, traité en
> [#439](https://github.com/Cimavia/cimavia/issues/439).
>
> Découvert en chemin : lire l'adresse par `useLocation()` dans la garde la faisait boucler
> (« Maximum update depth ») — l'abonnement la re-rend pendant sa propre redirection, et
> `<Navigate>` renavigue à chaque rendu dont les props sont neuves. Elle lit l'état du routeur, une
> fois, au moment de rediriger.

> **Tranché en [#337](https://github.com/Cimavia/cimavia/issues/337)** (la cible voyage par l'URL) :
> la garde renvoie vers `/login?redirect=<page>`, en `replace`, et la connexion y ramène. La cible
> vient de l'URL, donc de n'importe qui : `safeRedirect` n'accepte qu'un chemin interne (ni URL
> absolue, ni `//` ni `/\`, lus comme une autre origine) et refuse les écrans d'authentification.
> Elle est validée là où elle est **suivie** (`LoginScreen`), pas seulement à l'entrée de la route.

> **Tranché en [#341](https://github.com/Cimavia/cimavia/issues/341)** (un seul point de purge) :
> `resetAccountData` (`shared/lib/account-reset.ts`) vide le cache et le presse-papier de semaine,
> appelé par la déconnexion, la connexion, l'inscription et « Changer de compte ». Pendant web de
> celui du mobile. Le suivi local des séances n'y est pas : sa clé est l'identifiant d'une séance
> que le compte suivant ne peut pas ouvrir. Le presse-papier s'oublie aussi quand sa semaine ou son
> cycle est supprimé. L'ordre « purge PUIS navigation » est désormais testé sur la connexion et
> l'inscription ([#373](https://github.com/Cimavia/cimavia/issues/373)).

> **Tranché en [#682](https://github.com/Cimavia/cimavia/issues/682)** (enregistrer avant de changer
> de compte, mais APRÈS la reconnexion) : la garde de sortie propose désormais d'enregistrer. Depuis
> la fenêtre de reconnexion, la session est déjà tombée : l'écriture finirait en 401 — ou, si un
> autre compte a pris le cookie dans un autre onglet, une création partirait dans SA bibliothèque.
>
> - **« Enregistrer » ne fait que refermer la question** (`confirmLeave({ saveNow: false })`) : le
>   mot de passe reprend le focus, et un message dit que le changement de compte suivra.
> - **Reconnexion sur le MÊME compte** : enregistre, déconnecte — la session est de nouveau
>   valide, purger seul ne suffirait plus —, purge et part vers `/login`. Un échec laisse le coach
>   reconnecté sur son écran, qui dit pourquoi ; un second toast dit que le compte n'a pas changé,
>   à la place de « Te revoilà ».
> - **« Annuler » à une seconde demande oublie la première** : le coach reste sur son compte.
> - **Reconnexion sur un AUTRE compte** : part sans rien enregistrer, comme avant — le travail du
>   premier ne s'écrit pas sous l'identité du second.

> **Tranché en [#439](https://github.com/Cimavia/cimavia/issues/439)** (reconnexion sur place côté
> mobile aussi) : un renvoi vers `/login` ferait perdre un Feedback en cours, texte et médias.
>
> - **Une seule garde, à la racine** (`SessionGuard`), et non une par route comme le web : elle
>   retient le compte vu en dernier, et `useCapabilities` répond pour lui pendant la perte. Ni les
>   onglets ni `CmvCapabilityGate` n'ont à savoir qu'elle a lieu : sans ça, la garde redirigeait
>   et démontait le Feedback. Sans compte retenu (lien profond), c'est `/login`.
> - **Seule une réponse du serveur vaut perte.** Hors ligne, Better Auth garde la session ; une
>   réponse illisible (portail captif, corps vide) est refusée à l'entrée du client d'auth
>   (`refuseUnreadableSession`, web et mobile) : elle suit le chemin d'une panne, et part chez Sentry.
> - **Un départ voulu s'annonce** (`useSessionDeparture`) : déconnexion et suppression du compte.
>   Le plugin Expo vide la session avant le réseau, et la suppression la fait tomber au COMMIT :
>   sans l'annonce, la fenêtre s'ouvrirait pendant le geste. Un refus l'annule ; une issue inconnue
>   la maintient jusqu'à ce qu'on quitte l'écran, le nouvel essai saura confirmer. Ça remplace la
>   suspension de la relecture du web.
> - **Pas de `Modal` RN** : iOS présente mal une modale sur une autre. Le voile est une vue plein
>   écran, qui bloque le retour Android. Une `Modal` déjà ouverte (visionneuse, facture, rappel)
>   reste au-dessus jusqu'à sa fermeture : son action échoue avec son message, puis la fenêtre
>   apparaît en la fermant.
> - **Un écran de saisie ne bascule en erreur que s'il n'a rien à montrer**
>   (`isError && data === undefined`) : une relecture en 401 passe la requête en erreur malgré ses
>   données, et démontait le Feedback, la réponse du Coach et le brouillon du fil.
> - **Aucun message d'échec à faire taire** : le voile les cache, et celui qui reste après la
>   reconnexion dit vrai, l'envoi n'est pas parti. D'où l'absence de helper de toast.
> - **Au démarrage à froid**, une session révoquée ouvre aussi la fenêtre : le plugin Expo
>   restitue la session en cache avant la réponse. Une session expirée, elle, n'est pas restituée :
>   c'est `/login`, qui purge dès que le serveur confirme qu'il n'y a personne (SC-7).

---

## v1.0 — Entreprises, plusieurs Coachs par athlète, droits d'accès ([#593](https://github.com/Cimavia/cimavia/issues/593))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| MC-3 | **La lecture du parent à la création passe par un paramètre interne de Prisma** ([#603](https://github.com/Cimavia/cimavia/issues/603)) : `__internalParams.transaction`, absent de ses types, relayé par `requestTransaction`. C'est le seul moyen de lire, depuis une extension de requête, le parent qu'une transaction interactive vient de créer. Une montée de Prisma qui le retirerait ferait lire hors transaction : le parent y serait invisible, la création refusée (500), jamais une fuite — et l'e2e « lit le parent dans la transaction qui vient de le créer » tomberait. Depuis #814, toute lecture de parent passe par `requestTransaction`, transaction ou non : s'il disparaissait, c'est toute création d'enfant qui tomberait, aussi bruyamment. | 🟢 | — *(déclencheur : une montée de version de Prisma ; la sortie serait une transaction portée par le CLS, `@nestjs-cls/transactional`, au prix des ~24 `$transaction` des services)* |
| MC-4 | **Les versions avancent à la main, pas par un trigger** ([#604](https://github.com/Cimavia/cimavia/issues/604)) : une semaine n'est pas réécrite quand l'une de ses séances change, et c'est `touchWeeks` qui fait avancer sa version, appelé chemin par chemin (création, retouche et retrait de séance, décalage du début). Un nouveau chemin qui écrirait une séance sans l'appeler laisserait passer un collage ou un glisser périmé, sans 409. | 🟢 | — *(déclencheur : un nouveau chemin d'écriture de séance planifiée — import, déplacement groupé, script ; la sortie serait un trigger Postgres sur `scheduled_session` qui ignore les colonnes du débrief, ou un écrivain unique)* |
| MC-5 | **Ranger une journée fait avancer ses séances** ([#604](https://github.com/Cimavia/cimavia/issues/604)) : `writeDay` et `compactDay` réécrivent la position des séances voisines, et avec elle leur `updatedAt`. Un Coach dont le panneau est ouvert sur l'une d'elles prend un « modifiée pendant que tu l'éditais » alors que seul son rang a bougé. Le faux conflit est rare et sans perte : la saisie reste, « Recharger » repart de la dernière version. | 🟢 | — *(déclencheur : un retour beta d'un conflit inexpliqué ; la sortie serait une position écrite sans faire avancer la version, comme le débrief)* |
| MC-6 | **Le débrief peut faire avancer la version, au troisième essai** ([#604](https://github.com/Cimavia/cimavia/issues/604)) : `markDoneKeepingVersion` passe la séance en DONE en réécrivant la version lue, sous condition qu'elle n'ait pas bougé ; après trois écritures du Coach glissées entre sa lecture et son écriture, il écrit sans condition. Le Coach prend alors un conflit de trop, jamais une perte. | 🟢 | — *(déclencheur : un 409 inexpliqué juste après un débrief ; trois écritures concurrentes en quelques millisecondes ne se voient pas avec des humains)* |
| MC-7 | **Supprimer un brouillon emporte les semaines qu'un autre Coach vient d'y poser** ([#604](https://github.com/Cimavia/cimavia/issues/604)) : la suppression cite la version du cycle, qui est celle de son en-tête ; ajouter une semaine ou une séance ne la fait pas avancer. Le geste vise le cycle entier, après confirmation. | 🟢 | — *(déclencheur : une perte de travail rapportée par un Coach d'entreprise ; la sortie serait de citer aussi la plus récente version de ses semaines)* |
| MC-9 | **Une appartenance qui change pendant une lecture fait un 500** ([#605](https://github.com/Cimavia/cimavia/issues/605)) : l'élément et les entreprises de l'acteur se lisent en parallèle, hors d'un même instantané. Si M quitte F entre les deux, l'élément a été lu par F mais `effectiveAccess` ne trouve plus de droit, et `toAccessView` lève : M reçoit un 500 au lieu d'un 404. Rien ne fuit, la réponse échoue. Les factures ont la même fenêtre ([#607](https://github.com/Cimavia/cimavia/issues/607)) : une facture se lit, puis son cycle, et un droit retiré entre les deux fait lever `resolvePlans`. | 🟢 | — *(déclencheur : un 500 « lu sans droit » dans Sentry ; la sortie serait de lire les deux dans une transaction `REPEATABLE READ`, ou de traiter ce désaccord en 404)* |
| MC-10 | **Le panneau planifié ne dit pas à qui sont les exercices et les séances qu'il propose** ([#606](https://github.com/Cimavia/cimavia/issues/606)) : `ExercisePicker` propose tout ce que le Coach lit, partagés compris, et le choix du « Modèle » toutes ses séances lisibles, sans la ligne propriétaire ni les bascules « Les miens · Partagés » du sélecteur de la bibliothèque. L'ajout fonctionne — le serveur résout les métriques chez le propriétaire —, seul le repère manque. | 🟢 | — *(déclencheur : un Coach d'entreprise qui part de l'exercice ou de la séance d'un collègue en les prenant pour les siens ; la sortie serait de leur donner la ligne de `LibraryPicker`, `ownerRightText`)* |
| MC-11 | **Le panneau des accès ne montre que les entreprises actuelles du propriétaire** ([#606](https://github.com/Cimavia/cimavia/issues/606)) : ses lignes viennent de `GET /me/organizations`. Un droit accordé à une entreprise que le Coach a quittée resterait lisible dans la colonne « Accès », mais aucune ligne ne permettrait de le retirer, alors que l'API l'accepte. Sans plus aucune entreprise, la colonne et le panneau disparaîtraient même, et ce droit avec eux. Rien ne permet encore de quitter une entreprise. | 🟢 | — *(déclencheur : une route pour quitter une entreprise, hors de l'épic et dépendante de [#213](https://github.com/Cimavia/cimavia/issues/213) ; il faudra alors ajouter au panneau une ligne pour chaque entreprise citée par les droits, sous le nom qu'ils lui donnent — et supprimer les lignes Coach ([#608](https://github.com/Cimavia/cimavia/issues/608)) que le partant a posées pour ses collègues, ou qu'il a reçues : le filtre les ouvre sans vérifier qu'il est encore collègue)* |
| MC-12 | **Tout ce que porte une planification se filtre par la planification** ([#607](https://github.com/Cimavia/cimavia/issues/607)) : semaines, séances, exercices planifiés, leurs documents et tags, débriefs et médias se lisent à travers une chaîne de relations jusqu'à `Plan`, puis ses droits et les liens de son athlète — jusqu'à quatre niveaux de sous-requêtes, même pour le propriétaire, là où leur `coachId` dénormalisé suffisait. Rien n'est plus lent de façon mesurable aux volumes de la bêta. | 🟢 | — *(déclencheur : une lecture de planification ou de débriefs lente dans Axiom ; la sortie serait un `OR` qui teste d'abord la colonne `coachId` de l'enfant — égale à celle de sa racine, piège n°7 —, dans `sharedChild`, pour la bibliothèque aussi)* |
| MC-14 | **Une facture réglée par un autre Coach laisse le rappel « en retard » du propriétaire ouvert jusqu'au tick suivant** ([#607](https://github.com/Cimavia/cimavia/issues/607)) : la transaction du Coach qui règle ne voit que ses rappels, et `closeSettledOverdue` clôt celui du propriétaire au passage suivant du tick. Écrire le rappel d'un autre depuis cette transaction aurait demandé le client de base. Le délai est celui du cron, quelques minutes. | 🟢 | — *(déclencheur : un Coach qui voit dans son centre le retard d'une facture déjà réglée ; le push, lui, ne part pas : la clôture passe avant lui dans le tick. La sortie serait de clore le rappel du propriétaire par le client de base, dans la transaction, sur l'id de la facture seul)* |
| MC-15 | **La note « par défaut » du panneau des accès d'un cycle reconnaît l'entreprise par son NOM** ([#607](https://github.com/Cimavia/cimavia/issues/607)) : `CoachAthleteDto` porte `organizationName` et pas `organizationId`, et le web rapproche ce nom des entreprises éligibles pour dire « F reçoit l'Écriture par défaut ». Deux entreprises du même nom feraient annoncer le défaut pour la mauvaise. Seule la phrase en dépend : l'API pose le droit par l'id du lien (`defaultPlanGrant`). | 🟢 | — *(déclencheur : deux entreprises homonymes chez un même Coach ; la sortie serait d'ajouter `organizationId` à `CoachAthleteDto`)* |
| MC-16 | **Fermer un exercice n'est pas sérialisé avec sa composition** ([#609](https://github.com/Cimavia/cimavia/issues/609)) : la réduction lit les Coachs qui citent l'exercice, puis écrit droits et copies figées dans une transaction `READ COMMITTED`. Une séance de M qui cite l'exercice entre les deux ne reçoit pas de copie : elle continue de le citer en direct, et de le montrer par l'`include` ancré de sa ligne, alors que M ne le lit plus. La suppression, elle, est tenue par la clé étrangère `Restrict` : la séance arrivée entre-temps la fait échouer, et C lit « réessaie la suppression ». | 🟢 | — *(déclencheur : une séance qui cite un exercice que son Coach ne lit plus, rapportée en bêta ; la sortie serait de verrouiller l'exercice (`SELECT … FOR UPDATE`) dans la réduction ET dans l'écriture d'une séance qui le cite)* |
| MC-18 | **Une participation survit à ce qui l'a permise** ([#611](https://github.com/Cimavia/cimavia/issues/611)) : on ne réunit que ses athlètes actifs et les Coachs de ses entreprises, mais cela ne se vérifie qu'à la création. Un lien rompu ou une entreprise quittée laissent chacun dans ses conversations, à lire et à écrire — comme le fil coach ↔ athlète d'avant, que la fin d'un lien ne fermait pas. Un compte effacé emporte sa ligne de participant et ses messages : la conversation de groupe reste aux autres, un fil `DIRECT` part entier (#256). Rien ne permet encore de quitter une entreprise. La rupture d'un lien, elle, ferme le fil `DIRECT` du couple en lecture ([#909](https://github.com/Cimavia/cimavia/issues/909)), et laisse les fils de groupe tels quels (tranché en [#213](https://github.com/Cimavia/cimavia/issues/213)). | 🟢 | — *(déclencheur : une route pour quitter une entreprise ; décider alors si la conversation de groupe se ferme, se quitte ou reste en lecture)* |
| MC-19 | **Deux envois simultanés peuvent faire lire un message jamais vu** ([#611](https://github.com/Cimavia/cimavia/issues/611)) : `markRead` pose la marque sur le `createdAt` du dernier message visible. Si A, créé avant B, est validé après lui, un lecteur qui n'a vu que B marque lu jusqu'à B — et A, plus ancien, passe pour lu. Il faut deux messages dans la même fraction de seconde, dans la même conversation. | 🟢 | — *(déclencheur : un message rapporté comme jamais signalé ; la sortie serait une marque posée sur l'id du dernier message vu, ou une séquence par conversation)* |
| MC-20 | **Une écriture qui croise la rupture à la milliseconde peut échouer en 500, ou ne rien écrire** ([#909](https://github.com/Cimavia/cimavia/issues/909)) : le refus 409 lit la fin du suivi sans verrou, puis l'écriture passe sous un scope que la rupture vient de fermer. Selon le chemin, l'enfant créé sous un parent fermé lève (500), ou un `updateMany` ne touche rien et répond 200 — un décompte d'exercices perdu, sur un suivi de toute façon terminé. Seules la création d'un cycle et sa réaffectation prennent le lien en `FOR SHARE` : ce sont elles qui, sans verrou, laisseraient un cycle ouvert dans un couple rompu, et pour toujours. | 🟢 | — *(déclencheur : un 500 ou une perte rapportés au moment d'une rupture ; la sortie serait `holdActiveLink` en tête de chaque transaction d'écriture du couple, ou un 0 ligne écrite traduit en 409)* |
| MC-22 | **Une séance lue avant la rupture s'offre encore à débriefer, le temps d'une relecture** ([#911](https://github.com/Cimavia/cimavia/issues/911)) : le mobile garde ses lectures en cache persisté, et une séance ouverte sans réseau, ou avant que sa relecture revienne, porte le `followEndedAt` qu'elle avait — `null` si la rupture est venue depuis. Le formulaire s'ouvre, et l'envoi finit en 409 `FOLLOW_ENDED`, dit sur place par son titre (« Ce suivi est terminé ») ; la frappe reste à l'écran jusqu'à la relecture suivante de la séance, qui le passe en lecture et l'emporte. Rien ne s'écrit dans l'archive. Un fil lu avant la rupture, lui, se referme au premier texte refusé : ce 409 relit la liste des fils, qui porte la fin du suivi. Un média ou une note vocale refusés le disent dans leur compte rendu, sans relire la liste — le fil se ferme à la relecture suivante. Écarté : relire la séance avant chaque envoi, un aller-retour de plus pour un cas qu'une poignée de ruptures rend rare. | 🟢 | — *(déclencheur : un athlète de la bêta qui rapporte un débrief tapé puis refusé ; la sortie serait de relire la séance sur ce 409 et de garder la frappe à recopier)* |

*Résolues, à l'[archive](archive.md) : MC-1, MC-2, MC-8, MC-13, MC-17, MC-21.*

> **Tranché en [#593](https://github.com/Cimavia/cimavia/issues/593)** (cadrage du 2026-10-06, une
> phase de test à deux Coachs associés) : un athlète au plus un Coach, une donnée à un seul Coach,
> des fils à deux — le modèle ne savait représenter ni C et M suivant TI ensemble, ni M ajustant le
> cycle que C a écrit.
>
> - **Entreprise** : un compte **dédié et exclusif** (capacité `company`, jamais cumulée avec
>   Coach ou athlète), choisi en premier à l'inscription. Il ajoute ses Coachs, invite des
>   athlètes, et ne voit **aucun contenu en v1**. L'entreprise est une table (`Organization`)
>   distincte du compte qui l'ouvre, pour accueillir plus tard des administrateurs nommés. Son
>   espace vit sur le web seul ; le mobile y renvoie.
> - **Relations sans table dédiée** : elles se déduisent du lien coach-athlète et de
>   l'appartenance à une entreprise. Un athlète a **0..N Coachs**, en direct ou via une
>   entreprise ; un Coach appartient à 0..N entreprises. Un athlète invité par F reçoit **un lien
>   par Coach de F**, marqué « via F », et un Coach qui rejoint F reçoit un lien avec chaque athlète
>   de F : planifications, débriefs, factures, fiches et conversations restent **par couple**.
> - **Droits d'accès par élément** (exercice, séance, planification) : `READ` ou `WRITE`, accordés à
>   une entreprise ou à un Coach de ses entreprises. Un droit accordé à F vaut pour ses Coachs, pas
>   pour le compte F. La ligne d'un Coach l'emporte sur celle de son entreprise, `NONE` compris ; un
>   Coach de plusieurs entreprises hérite du droit le plus large.
> - **Écrire n'est pas posséder** : `WRITE` modifie le contenu, enfants et publication compris.
>   Supprimer l'élément, gérer ses accès et réaffecter une planification à un autre athlète restent
>   au **propriétaire**. Les enfants suivent leur racine (semaines, séances planifiées, débriefs et
>   facture suivent la planification ; documents et tags suivent l'exercice) ; une facture sans
>   planification reste privée.
> - **Une planification ne se partage qu'avec les Coachs de son athlète** ; sans athlète, elle se
>   partage comme un exercice. Celle d'un athlète d'entreprise est ouverte **en écriture à
>   l'entreprise par défaut** : M la crée, C l'ajuste.
> - **Une séance qui cite l'exercice d'un autre Coach le référence en direct** ; si l'accès
>   disparaît ou si l'exercice est supprimé, elle en garde une **copie figée**.
> - **Plus d'écrasement silencieux** : une version périmée est refusée (409) sur tout élément
>   partagé.
> - **Suivi** : le débrief d'une planification partagée est notifié à tous les Coachs qui y ont
>   accès, et « lu » devient propre à chacun. Partager ne notifie rien ; les rappels restent au seul
>   propriétaire.
> - **Messagerie à participants**, chacun avec sa marque de lecture. Une conversation à deux reste
>   unique par paire. On écrit à ses Coachs, à ses athlètes et aux Coachs de ses entreprises ; les
>   participants sont fixés à la création, sans nom de groupe ; le compte Entreprise n'est dans
>   aucune conversation.
> - **Ce qui tient de #10** : deux capacités, deux scopes, jamais un `OR` entre elles. Ce qui cède :
>   la colonne unique — au sein d'une capacité, le scope devient propriété, droit d'accès ou
>   participation (voir le renversement sous « Tranché en #10 »).
> - **Hors de l'épic** : retirer un membre d'une entreprise ou la quitter (dépend de
>   [#213](https://github.com/Cimavia/cimavia/issues/213)), affecter un athlète d'entreprise à
>   certains Coachs seulement, ce que voit le compte Entreprise, partager hors de ses entreprises,
>   une fiche athlète commune, modifier les participants d'une conversation. Rangés en v1.x au §4
>   du cahier des charges.

> **Tranché en [#213](https://github.com/Cimavia/cimavia/issues/213)** (cadrage de la rupture d'un
> lien coach↔athlète, décisions de Kylian du 2026-11-23 ; livré par
> [#909](https://github.com/Cimavia/cimavia/issues/909) à
> [#911](https://github.com/Cimavia/cimavia/issues/911)) : rompre, c'est **archiver en lecture**,
> pas effacer. Depuis #144, le scope du **propriétaire** filtre sur les colonnes dénormalisées,
> jamais sur `CoachAthlete` : supprimer la ligne ne lui retirait rien. Seul le droit d'un autre
> Coach sur un Plan (#607) passe par le lien, et exige `ACTIVE`.
>
> - **Les deux côtés rompent** : l'Athlete quitte son Coach, le Coach détache un Athlete. Retirer
>   quelqu'un d'une entreprise reste hors périmètre (MC-11).
> - **Statut `ENDED` et date de fin**, pas de suppression : la date de rattachement reste, et la
>   ligne dit « ce couple ne s'écrit plus ». Une invitation nominative la **réactive** (un lien par
>   couple) ; le rattachement automatique d'une entreprise, non — rompre est le choix d'une
>   personne.
> - **Archive en lecture** : chacun garde son historique, plus aucune écriture du couple. La garde
>   vit **dans le scope**, pas dans les services : le propriétaire d'un Plan n'y écrit que si son
>   lien avec l'athlète est `ACTIVE` (modèles et auto-coaching exclus) ; le droit d'un autre Coach
>   tombe déjà, `coachesOfPlanAthlete` exigeant `ACTIVE`. Le fil `DIRECT` passe en lecture seule
>   (MC-18) ; le tick ne génère plus de rappel ; l'autre partie est notifiée.
> - **La facture due reste due** : visible des deux côtés, réglable ou annulable par l'ex-Coach,
>   qui ne peut plus en émettre. Rien ne bloque le départ — un Coach qui ne solde pas ne retient
>   pas son athlète.
> - **Conséquence** : rien ne devient orphelin. N-4 et R-4 passent en 🟢, la ligne P2-1 / P3-2 du
>   domaine messagerie part à l'archive, et #74 (qui avait absorbé #108) est sans objet.

> **Tranché en [#909](https://github.com/Cimavia/cimavia/issues/909)** (l'API de la rupture,
> décision de Kylian du 2026-11-23 pour le premier point) : ce que #213 laissait ouvert.
>
> - **Fermé à tous** : quand le lien du propriétaire d'un cycle est rompu, plus personne n'y
>   écrit — ni lui, ni un autre Coach qui avait l'Écriture et suit encore l'athlète, ni l'athlète.
>   Écarté : laisser l'autre Coach continuer seul un cycle dont l'auteur est parti.
> - **Une copie sur le Plan** : Prisma ne compare pas les colonnes de deux tables, le scope ne peut
>   donc pas exiger « le lien de CE couple est `ACTIVE` ». La rupture copie sa date de fin sur les
>   cycles du couple (`Plan.followEndedAt`), dans sa transaction ; la réactivation l'efface. Le
>   scope ferme l'écriture de ce qui pend d'un cycle où elle n'est pas nulle (`closedUnless`).
> - **Un verrou contre la course** : créer un cycle pour un athlète, ou le lui réaffecter, prend
>   `SELECT … FOR SHARE` sur le lien (`holdActiveLink`) ; la rupture l'écrit sous condition
>   `ACTIVE`. L'une attend l'autre : jamais un cycle ouvert dans un couple rompu.
> - **409 `FOLLOW_ENDED`, pas 403** : refusé après le 404 (illisible) et le 403 (droit
>   insuffisant). Les services le lèvent avant d'écrire : le scope seul répondrait par un 500 ou
>   par une écriture qui ne touche rien.
> - **Ce qui reste permis** : relire tout ; supprimer un cycle, gérer ses accès ; régler ou annuler
>   une facture déjà émise (pas en saisir les termes) ; marquer lu un fil fermé ; renoncer à la
>   capacité athlète ou Coach, le lien rompu ne retenant plus ; abandonner un envoi découpé. Le
>   recoller, lui, est refusé : l'objet assemblé resterait sans débrief ni message.
> - **Fils** : seul le `DIRECT` coach↔athlète du couple se ferme, et seulement sur un lien rompu
>   qui existe. Un couple sans lien du tout (donnée incohérente) garde son fil ouvert : le scope et
>   `followEndsOf` disent la même chose, sinon le fil s'annoncerait ouvert et refuserait l'envoi.
>   Un fil à plusieurs reste ouvert (MC-18).
> - **Tick** : ni « fin de cycle » ni « facture en retard » pour un couple rompu ; ceux d'avant la
>   rupture sont supprimés au passage suivant, sous l'acteur du Coach (même motif que MC-14 : la
>   rupture, que l'athlète peut faire, n'écrit pas dans ses rappels). Supprimés et non `DISMISSED`,
>   que l'index d'unicité garderait : le suivi repris, la facture toujours impayée est relancée.
>   Sauf ceux que le Coach a annotés, que la note lui approprie (#105) : ils restent, comme un
>   rappel saisi à la main.
> - **La copie fait avancer la version du cycle** (`@updatedAt`) : un éditeur ouvert sur l'instant
>   prend un 409 « modifié » et recharge — voulu, l'état du cycle a changé.
> - **Course** : seules la création et la réaffectation d'un cycle sont verrouillées ; une autre
>   écriture qui croise la rupture peut échouer en 500 (MC-20).
> - **Réactivation** : l'invitation nominative du même Coach rouvre le lien, sans provenance
>   d'entreprise, et rouvre ses cycles — si elle a été émise **après** la rupture : une invitation
>   d'avant, restée en attente, la déferait sans l'accord de qui l'a voulue. La rupture retire
>   donc les invitations en attente du couple (`REVOKED`), et l'acceptation réserve la sienne sous
>   condition `PENDING`, le lien verrouillé d'abord comme dans la rupture : pas de date à comparer,
>   et les deux ne s'interbloquent pas. Celle d'une entreprise laisse un lien rompu tel quel.
> - **Notifications** : l'autre partie est prévenue (`RELATION_ENDED_BY_COACH` /
>   `_BY_ATHLETE`, entité `COACH_ATHLETE`). Une seconde rupture ne redate rien et ne renotifie
>   personne.

> **Tranché en [#598](https://github.com/Cimavia/cimavia/issues/598)** (relecture de la maquette de
> messagerie, 2026-10-07) : trois règles que la planche ne tranchait pas, reportées dans #611 et
> #612.
>
> - **Mêmes participants, même conversation**, à plusieurs aussi — et plus seulement à deux.
>   Sans nom de groupe, deux conversations aux mêmes participants porteraient le même titre et ne
>   se distingueraient que par leur dernier message. La clé d'unicité couvre donc toutes les
>   conversations (`participantKey`), plus les seules conversations à deux.
> - **Prévenir plutôt qu'interdire** quand un Coach choisi ne suit pas un athlète choisi : C peut
>   réunir TE, qu'il suit seul, et M, qui ne le suit pas. Un second avertissement le dit avant la
>   création, comme celui qui prévient que les athlètes se verront entre eux. Écarté : griser M
>   dans le sélecteur tant qu'il ne suit pas tous les athlètes choisis.
> - **L'aperçu dit qui a écrit** : `ConversationDto` gagne l'auteur du dernier message. L'écart
>   « Vous : » relevé en #20 se lève, et l'aperçu d'une conversation à plusieurs n'est plus
>   anonyme.

> **Tranché en [#597](https://github.com/Cimavia/cimavia/issues/597)** (relecture de la maquette
> de la bibliothèque et des droits d'accès, 2026-10-07) : quatre règles que la planche ne
> tranchait pas, reportées dans #604, #605 et #606.
>
> - **Les tags d'une séance sont ceux de ses exercices**, réunis sans doublon. `Session` n'a pas
>   de tags et n'en gagne pas : en saisir à part en ferait une seconde source qui dériverait.
>   Une séance dont aucun exercice n'a de tag affiche « — ».
> - **Sans entreprise, le partage n'apparaît pas** : ni colonne Propriétaire ni colonne Accès, ni
>   filtre de portée, ni cases à cocher. Un Coach seul n'a personne à qui ouvrir un élément ;
>   afficher « Privé » partout serait du bruit.
> - **Un conflit d'écriture prévient, sans montrer la version serveur** : le 409 laisse la saisie
>   affichée et propose de recharger la dernière version. Ni fusion, ni comparaison, ni nom
>   d'auteur. La question laissée ouverte en #440 est close.
> - **Modifier les droits de plusieurs éléments n'écrit que les bénéficiaires changés** : une
>   ligne restée « Mixte » garde la valeur de chaque élément. Remplacer tous les droits de chaque
>   élément, comme l'écrivait #605, écraserait ces valeurs. Une ligne partie de « Mixte » le garde
>   parmi ses choix : y revenir ne demande pas d'annuler tout le panneau (écart à la frame 6, où
>   « Mixte » n'était qu'un badge).

> **Tranché en [#599](https://github.com/Cimavia/cimavia/issues/599)** (un athlète suivi par plusieurs Coachs, absorbant
> [#364](https://github.com/Cimavia/cimavia/issues/364)) : ce que le cadrage de #593 ne disait pas.
>
> - **Le contrat d'un coach unique est cassé, pas prolongé** : `GET /me/coach` disparaît (404) et
>   un athlète qui ouvre un fil doit désigner le coach (`coachId`, 400 sinon). Tolérer l'ancien
>   corps aurait obligé l'API à choisir un coach au hasard pour un athlète qui en a deux. Les APK
>   installés se cassent donc sur la messagerie : le nouvel APK sort **avec** la promotion du NAS.
> - **« Aucun coach » ne se dit qu'une fois les coachs LUS** (#364) : `coachPresence` rend
>   quatre états (`loading`, `error`, `none`, `some`). Un booléen confondait la lecture en cours et
>   la panne avec l'absence, et annonçait « aucun coach » à un athlète qui en avait un.
> - **Le coach de la séance décide du fil** : le débrief et « Écrire à » visent le coach qui a
>   programmé la séance, pas un coach principal qui n'existe plus. Sur une séance qu'il s'est
>   programmée lui-même, l'athlète n'a personne à qui écrire : ni lien, ni barre d'envoi, une
>   phrase.
> - **Chaque cycle nomme son coach** sur la semaine athlète, web et mobile : deux coachs peuvent
>   diffuser la même semaine.
> - **« Mes coachs » est une liste, même à un seul coach** : une ligne par coach, avec son fil.
>   Sur mobile, l'entrée est une ligne du Profil ; « Message » depuis l'espace coach d'un compte
>   qui cumule bascule d'abord dans l'espace athlète, où vit ce fil.
> - **Les URLs restent** : `/my-coach` (web) et `/join` (mobile) gardent leur chemin. Les liens
>   déjà envoyés, les notifications et les favoris y mènent encore ; seul le titre change.
> - **Une notification de message ouvre le fil de son AUTEUR** : elle porte l'id de la
>   conversation, alors que la route d'un fil attend l'interlocuteur. La liste reçoit l'id et le
>   traduit ; « le » fil de l'athlète, qui suffisait à un seul coach, aurait ouvert celui d'un
>   autre.
>   *Dépassé en [#612](https://github.com/Cimavia/cimavia/issues/612) : la route d'un fil prend
>   l'id de la conversation, il n'y a plus rien à traduire.*

> **Tranché en [#600](https://github.com/Cimavia/cimavia/issues/600)** (compte Entreprise, inscription
> et espace dédié) : ce que le code ne dit pas seul.
>
> - **L'exclusivité se tient deux fois** : le CHECK `user_company_exclusive` en base, et un 400
>   lisible à l'inscription (`create.before`), qui refuse aussi un compte sans aucun type. Le CHECK
>   seul aurait rendu un 500. `role` vaut `COMPANY`, toujours déduit, jamais reçu.
> - **L'entreprise naît après le compte, et se défait avec lui** : `Organization` (id = celui du
>   compte, sans colonne nom) est créée par `create.after`, en `upsert` pour qu'un rejeu ne casse
>   rien. Better Auth n'ouvre pas de transaction autour de l'inscription : si l'entreprise échoue, le
>   compte tout juste créé est supprimé, puis l'échec d'origine remonte. Sans cela, l'adresse
>   restait prise par un compte Entreprise sans entreprise.
> - **Un compte Entreprise ne change pas de type** : `PATCH /me/capabilities` lui répond **403**,
>   et non le 409 d'un `CapabilityBlocker`, qui annonce un blocage levable. `/update-user` refuse
>   `isCompany` (400) comme les autres capacités, dans les deux sens.
> - **Le registre des scopes sépare deux familles** (`TenantScope`) : un modèle d'entraînement n'a
>   pas de clé `company`, un modèle d'entreprise n'a qu'elle. Les routes sans capacité restent
>   ouvertes à l'entreprise (notifications, `me/counterparts`, jetons push) : elles ne rendent que
>   ce qui lui appartient, c'est-à-dire rien, et la coquille web les lit sur chaque écran.
> - **`TrainingCapability`** (`coach | athlete`) type `?as=` et tout ternaire coach/athlète. Élargi
>   à `CapabilityName`, un `space === "coach" ? … : …` rangeait l'entreprise côté athlète sans
>   qu'aucun compilateur ne le signale.
> - **Inscription** : aucun type présélectionné, le choix engageant le compte pour de bon ; sous
>   « Coach et/ou athlète », « Je m'entraîne » reste cochée d'office comme avant. Passer d'une
>   carte à l'autre garde le nom, l'e-mail et le mot de passe saisis.
> - **Web** : deux pages, `/company/coaches` et `/company/athletes`, vides jusqu'à #601 et #602.
>   `/` envoie l'entreprise chez elle : renvoyée au planning comme un athlète, elle bouclait entre
>   `/` et `/planning`. Pas de page Compte pour elle, qui n'y réglerait que des capacités qu'elle ne
>   peut pas prendre : son nom s'affiche en texte simple dans le pied de la barre latérale.
> - **Mobile** : aucun onglet, profil compris ; un écran unique (`/company`) donne l'adresse du web
>   et la déconnexion.

> **Tranché en [#601](https://github.com/Cimavia/cimavia/issues/601)** (l'entreprise ajoute des
> Coachs à son équipe) : ce que le code ne dit pas seul.
>
> - **Une seule table d'invitations, deux émetteurs** : `Invitation` porte `coachId` OU
>   `organizationId` (CHECK `invitation_single_issuer`) et un `role` (`ATHLETE` | `COACH`) ; seule
>   une entreprise propose `COACH` (CHECK `invitation_coach_by_organization`). La table garde son nom
>   `coach_invitation` : la renommer aurait coûté une migration de plus pour rien de lisible.
>   `acceptedByAthleteId` devient `acceptedById`, un Coach pouvant désormais accepter.
> - **Une troisième forme de `TenantScope`, `{ coach, company }`** : `Invitation` est le premier
>   modèle « émis » par les deux familles de #600. Chaque capacité y lit SA colonne — jamais un `OR`.
> - **Le rôle se filtre côté destinataire comme l'adresse** : les routes athlète ne voient que
>   `ATHLETE`, celles du Coach que `COACH`, et un rôle qui ne correspond pas répond le même 404
>   qu'un `id` inconnu (#390). Le cycle de vie commun (expiration, révocation, effacement des refus)
>   vit dans `invitation.lifecycle.ts`, écrit une fois pour les deux émetteurs.
> - **La porte d'inscription est fermée aux entreprises** : une invitation (de Coach ou
>   d'entreprise) ouvre l'inscription d'un Coach ou d'un athlète, jamais celle d'un compte
>   Entreprise. Une entreprise n'entre que par `SIGNUP_ALLOWED_EMAILS`.
> - **Réinviter un membre → 409**, et seulement lui : l'entreprise voit déjà ses membres, le dire
>   ne révèle rien. Toute autre adresse reçoit la même réponse, compte ou pas (#146) — y compris un
>   compte athlète seul, qui ne reçoit ni e-mail ni notification : l'invitation reste en attente
>   jusqu'à expiration.
> - **Les refus restent visibles à l'entreprise**, section « Refusées » qu'elle efface — écart à la
>   maquette, qui n'en montre pas. Aucune notification ne lui est envoyée : elle n'a ni cloche
>   utile ni mobile, la page suffit.
> - **Accepter ne crée aucun lien avec des athlètes** : c'est #602. La carte du Coach annonce déjà
>   « Tu suivras les athlètes de … » — vrai dès que l'entreprise en aura.
> - **Une suite e2e dédiée** (`organization.e2e-spec.ts`) plutôt qu'un ajout à `isolation` : elle
>   éprouve les deux bouts et l'étanchéité entre entreprises sans alourdir le harnais commun.
>   *Depuis #625, c'est le domaine `test/isolation/organization.ts` : la suite se découpe en
>   domaines sous une seule entrée, et le harnais commun est sorti dans `test/support/`.*

> **Tranché en [#602](https://github.com/Cimavia/cimavia/issues/602)** (l'entreprise invite des
> athlètes, suivis par tous ses Coachs) : ce que le code ne dit pas seul.
>
> - **Contrat cassé** : `POST /invitations/:id/accept` rend une LISTE de `CoachAthleteDto` (un
>   lien par Coach de l'entreprise, vide si elle n'en a pas encore), et plus un lien seul. Web et
>   mobile suivent dans la même PR ; l'APK part avec la promotion sur le NAS.
> - **La provenance d'un lien** est `CoachAthlete.organizationId`, en `onDelete: SetNull` :
>   supprimer l'entreprise ne coupe pas le suivi, le lien redevient direct. `null` veut dire
>   « direct », pas « inconnu » : la cellule reste vide, sans « — ».
> - **Un lien direct déjà là est gardé sans provenance** (`skipDuplicates`) : il précède
>   l'entreprise et ne doit pas partir avec elle. Le lien d'un compte vers lui-même est sauté.
> - **Une boucle refuse TOUTE l'arrivée** (409), pour l'athlète comme pour le Coach : un athlète
>   suivi par une partie seulement des Coachs de F contredirait ce que l'invitation lui a annoncé.
> - **Les arrivées dans une même entreprise sont sérialisées** par un verrou
>   (`SELECT … FOR UPDATE` sur `organization`) : sans lui, un athlète et un Coach arrivés au même
>   instant lisaient chacun la liste de l'autre avant son arrivée, et leur lien ne naissait pas — le
>   test e2e de concurrence le fait échouer sans verrou.
> - **La colonne « Coachs » de la page Athlètes se déduit de l'équipe**, pas des liens : tous les
>   Coachs de F suivent tous ses athlètes, et un compte Entreprise ne lit jamais `CoachAthlete`.
>   Lire les liens révélerait les suivis directs, que l'entreprise n'a pas à connaître.
> - **Notifications** : l'invitation d'un athlète réutilise `INVITATION_RECEIVED` (l'entreprise
>   pour émettrice), son acceptation `INVITATION_ACCEPTED`, envoyée à chaque Coach dont le lien
>   vient de naître. L'arrivée d'un Coach est un type neuf, `ORGANIZATION_COACH_JOINED`, envoyé à
>   chaque athlète dont le lien vient de naître : un coach apparaît dans « Mes coachs » sans qu'il
>   l'ait invité. Celui qui était déjà suivi en direct n'apprend rien. Le refus d'un athlète ne
>   prévient pas l'entreprise, comme celui d'un Coach (#601).
> - **`GET /organization/invitations?role=`** sépare les deux pages : sans `role`, 400, plutôt
>   qu'un mélange que l'une des deux devrait filtrer.
> - **L'invitation reçue nomme les Coachs qui suivront** (`issuer.coachNames`), l'invité exclu
>   s'il en est. Liste vide = l'entreprise n'a pas encore de Coach, et la carte le dit.
> - **Routage d'un compte à double capacité** : voir **MC-2**.

> **Tranché en [#953](https://github.com/Cimavia/cimavia/issues/953)** (l'ordre des Coachs d'une
> entreprise reste trié sur la seule `createdAt`) : l'e2e de #602 a échoué une fois, deux noms
> inversés. L'horloge de WSL2 avait reculé entre deux arrivées, comme en #867.
>
> - **Pas de départage par `id`** : il ne joue qu'à date égale. Après un recul, les dates diffèrent
>   et sont à l'envers, l'`id` n'y change rien. La règle du curseur `(createdAt, id)` (#77) évite de
>   perdre une ligne entre deux pages ; ces listes ne sont pas paginées.
> - **Le service ne date pas les arrivées comme les messages** (#867) : aucun écran n'annonce cet
>   ordre, et le pire cas est deux noms intervertis.
> - **C'est le test qui fixe les dates** (`setArrival`), à l'inverse de l'ordre de création : il ne
>   dépend plus de l'horloge, et il échoue si le tri disparaît.

> **Tranché en [#603](https://github.com/Cimavia/cimavia/issues/603)** (la couche d'isolation
> filtre par opération et recopie le propriétaire du parent) : le registre `TENANT_SCOPES` quitte
> l'extension pour `tenancy/tenant-scope.ts`, et chaque capacité y déclare un **constructeur** de
> filtre `(acteur, classe) → where` au lieu d'un nom de colonne. Aucun comportement ne change : les
> 587 e2e existants passent sans modification. Six arbitrages que l'issue ne tranchait pas :
>
> - **Le parent direct, pas la racine.** Un document d'exercice planifié ne porte que la clé de son
>   exercice planifié, pas celle de la planification. Le parent lu avec SON filtre d'écriture vaut
>   la racine : sa colonne `coachId` est déjà celle du propriétaire, et ce mécanisme la tient.
> - **Seul `coachId` est recopié.** `athleteId` reste au service, qui le pose déjà et le tient à
>   jour à la réaffectation d'une planification.
> - **Au seul titre de Coach.** Le parent est déclaré dans le scope coach (`childOf`) ; le débrief
>   et ses médias, créés par l'athlète, gardent l'injection de l'acteur.
> - **La facture suit sa planification**, et reste privée sans elle : `planId` à `null` prend
>   l'acteur, une clé absente est refusée — sans quoi un `connect` passerait à côté de la lecture.
> - **Un enfant se filtre encore par sa colonne.** `throughRoot` existe et se teste, mais n'est
>   branché qu'avec la branche « droit accordé » (#605). Point de vigilance pour elle : Prisma
>   regroupe les `findUnique` d'un même tick et rend à chacun sa ligne en comparant tout le
>   `where` (« Tranché en #626 ») — un filtre de relation n'est pas dans la ligne rendue, ce tri
>   est à reprouver par un e2e concurrent avant de s'y fier *(levé en #814 : sous `AND`, le
>   filtre empêche le regroupement, et ce tri n'a plus lieu)*.
> - **Réaffecter une planification est de l'administration, mais c'est un `update`** : l'opération
>   Prisma ne le dit pas, et l'extension ne lit pas les données pour le deviner. Tenu par le
>   service depuis #607 (`assertCan(…, "reassign")`, 403 à un rédacteur) ; pour l'extension, c'est
>   une écriture. Supprimer une racine (exercice, séance, planification) est, lui, classé `admin`
>   par modèle (`root: true`).
>
> Une création refusée par l'extension est une **erreur** (500), comme ses autres refus : chaque
> service vérifie le parent avant d'écrire et répond 404 ; l'extension est la dernière ligne, pas
> la réponse au client. Une transaction en tableau (`$transaction([…])`) qui créerait un enfant est
> refusée : y glisser la lecture du parent décalerait ses résultats. Pour la lecture dans une
> transaction interactive, voir **MC-3**.
>
> Le coût est assumé : une lecture par clé primaire par création d'enfant, y compris quand le
> service vient de créer le parent — copier une semaine chargée en ajoute quelques dizaines à sa
> transaction. Un cache par transaction aurait mis un état de plus dans la couche qui décide de
> l'isolation ; il se reconsidère si une copie approche le délai d'une transaction interactive.

> **Tranché en [#604](https://github.com/Cimavia/cimavia/issues/604)** (deux Coachs ne s'écrasent
> plus en silence) : la garde de #440 s'étend à l'exercice, à la séance-type, au cycle, à ses
> semaines et à ses séances planifiées. Ce que le code ne dit pas seul :
>
> - **Chaque geste cite la version de ce qu'il remplace.** Le contenu d'une séance planifiée, et son
>   retrait, citent la séance ; un collage, un glisser, un changement de type ou le retrait d'une
>   semaine citent la SEMAINE affichée ; l'en-tête, la diffusion et la suppression d'un cycle citent
>   le cycle. La diffusion
>   aussi : sans elle, un cycle réaffecté par l'autre Coach partait chez un athlète que celui qui
>   diffuse n'avait jamais vu à l'écran, notifié et facturé. Une garde côté serveur seule, sur la
>   version qu'il vient de relire, n'aurait fermé que la fenêtre de quelques millisecondes entre sa
>   lecture et son écriture.
> - **Une semaine avance quand ce qu'elle montre change**, même si sa ligne ne bouge pas : poser,
>   retoucher, retirer une séance, décaler le début du cycle. `touchWeeks` s'appelle **avant toute
>   séance** : l'ordre des verrous est cycle, puis semaines, puis séances, celui des gestes ;
>   l'ordre inverse ferait se tenir deux transactions le verrou que l'autre attend (un 500 de
>   Postgres). Réaffecter le cycle
>   fait avancer toutes ses semaines, et c'est voulu : un collage pensé pour l'athlète d'avant n'a
>   pas à passer chez le suivant. Le trigger Postgres, plus sûr contre l'oubli, est écarté pour
>   l'instant : il mettrait de la logique métier hors du code testé à l'unité, et devrait savoir
>   ignorer le débrief. Le risque est suivi en **MC-4**.
> - **Les créations ne citent pas de version** : rien n'existe encore à avoir lu. Deux semaines
>   ajoutées au même instant visent le même numéro ; la seconde heurte l'unicité et reçoit le même
>   409 (`staleOnCollision`).
> - **Le débrief ne compte pas comme une retouche.** Il passe la séance en DONE sans faire avancer
>   `updatedAt`, qui reste « la dernière écriture du Coach » : sans cette exception, l'athlète qui
>   débriefe ferait refuser l'enregistrement du Coach par un conflit qui ne dit pas vrai. Le mobile
>   compare donc la version ET le statut pour savoir si sa copie hors-ligne est à jour. Une séance
>   débriefée reste modifiable, mais ne se retire plus : ce refus-là passe avant le conflit de
>   version, que recharger ne lèverait pas. Limite en **MC-6**.
> - **404 avant 409, toujours en relisant** : une écriture qui n'a rien écrit relit l'élément par
>   le client tenant. Disparu, ou appartenant à un autre Coach → 404 ; encore là → 409. Un 409 sur
>   un élément supprimé proposerait un « Recharger » qui ne trouverait rien. La fiche athlète (#440)
>   répond encore 409 sans relire : sa disparition, à la rupture d'un lien, est rare.
> - **Un formulaire relit sa réponse dans la transaction** (exercice, séance-type, en-tête, séance
>   planifiée, diffusion) : la ligne y reste verrouillée par notre écriture, la réponse porte donc
>   NOTRE version. Relue après, elle pouvait déjà porter celle de l'autre Coach, et un formulaire
>   qui garde sa saisie la citerait par-dessus son écriture. Les gestes sur la grille, eux, rendent
>   le cycle entier relu après coup : la grille affichée est remplacée par cette réponse, et la
>   version y va avec ce qu'elle montre.
> - **La version citée avance à chaque écriture réussie du même brouillon** : l'exercice
>   s'enregistre en plusieurs temps (consigne, réessai après échec partiel), et chaque temps cite
>   la version que le précédent vient de rendre.
> - **Les gestes sans saisie se relisent, les formulaires gardent la saisie.** Un glisser, un
>   collage, une diffusion refusés affichent un toast et relisent le cycle : il n'y a rien à
>   sauver. L'en-tête, le panneau de séance et les constructeurs gardent la saisie et affichent
>   `CmvStaleBanner`. Le panneau de séance planifiée relit la séance à l'ouverture, au lieu de
>   figer la version d'un cache qui pouvait dater d'une minute.
> - **Horloge et ABA** : la version reste `updatedAt` (#440). Deux écritures dans la même
>   milliseconde, ou deux instances de l'API aux horloges décalées, pourraient reposer la même
>   valeur et laisser passer une écriture périmée. La preview tourne en une seule instance, et des
>   humains ne tapent pas à la milliseconde ; un compteur incrémenté en SQL se reconsidère si la
>   production en lance plusieurs.
> - **Contrat cassé côté web** : `expectedUpdatedAt` est requis sur toute écriture qui remplace
>   (exercice et séance-type supprimés compris depuis #605, **MC-8**). Un onglet resté sur
>   l'ancien bundle (#290) reçoit un 400 en enregistrant, sans perte, jusqu'à ce qu'il recharge.
> - **#361 se ferme ici** : un dépôt pendant une écriture en vol sur le cycle est ignoré, au glisser
>   comme au clavier — `isBusy` se lit sur le cycle entier (`useIsMutating`), plus par instance. La
>   poignée n'est pas grisée pour autant. Un glisser sur une grille déjà périmée reçoit un 409 et
>   la grille se relit, au lieu d'un 400 incompréhensible.
> - **Les factures n'y passent pas**, comme le dit l'issue : leurs statuts sont des transitions
>   gardées, et le brouillon tient en trois champs. Une facturation retouchée par l'autre Coach ne
>   fait donc pas avancer la version du cycle, et la diffusion ne la voit pas.

> **Tranché en [#605](https://github.com/Cimavia/cimavia/issues/605)** (droits d'accès sur les
> exercices et les séances, ouverts aux entreprises) :
>
> - **Table, registre et filtre arrivent ensemble.** `AccessGrant` est créée complète (trois
>   cibles, deux bénéficiaires, `NONE`) pour ne pas migrer deux fois une table qui porte de vraies
>   données ; seules les lignes d'entreprise sur exercices et séances s'écrivent ici. Les CHECK et
>   l'unicité `NULLS NOT DISTINCT` ne se lisent que dans la migration.
> - **Un exercice se lit aussi à travers la séance qui le cite.** La lecture part de la séance
>   prouvée lisible (`include` ancré, exception au piège n°2), jamais d'un id reçu du client.
>   L'exercice privé de C, cité par une séance ouverte, se voit dans cette séance (détail,
>   rechargement, copie planifiée) et nulle part ailleurs : 404 dans la bibliothèque, 400 cité
>   ailleurs. Seul l'exercice du **propriétaire de la séance** passe ainsi : celui d'un tiers D,
>   que C lit par G et cite dans une séance ouverte à F, ne s'ouvre pas à F — les droits de D
>   bornent sa diffusion. La séance en montre la ligne, mais M ne la planifie, ne la recharge ni
>   ne la recite (400). Une ligne reprise qui cite toujours le même exercice n'est pas revérifiée
>   au réenregistrement, même si le droit qui l'avait ouvert a disparu : la séance ne se casse pas
>   sous son auteur.
> - **Les catalogues de métriques se lisent par le client de base**, avec l'id d'un propriétaire
>   tiré d'une lecture scopée : qui lit l'exercice de C lit le catalogue de C. Le DTO d'un
>   exercice, et chaque ligne de séance, embarquent la définition des métriques citées
>   (`customMetrics`). À l'écriture, seules les citations **nouvelles** doivent exister au
>   catalogue du propriétaire : une métrique supprimée depuis ne bloque pas l'enregistrement.
> - **`usedInSessionCount` compte les séances de tous les Coachs**, et la suppression refuse en
>   409 en comptant à part celles des autres, que C ne peut pas retirer lui-même. *Levé en #609 :
>   seules les séances de C refusent, celles des autres gardent une copie figée.*
> - **`coachId` reste dans les DTO** à côté d'`owner`, qu'il redonde (`owner.id`) : le retirer
>   changerait le contrat de l'API en plein épic, pour un champ qui ne ment pas.
> - **Le droit dit le geste, la lecture dit l'existence** : 404 sur un élément illisible, 403 sur
>   un geste que le droit ne couvre pas. Dupliquer en variante reste au propriétaire (403), jusqu'à
>   la recopie des métriques de #609 — *levé en #609 : la lecture suffit.* `grants` n'est rendu qu'au propriétaire (`null` sinon) ;
>   `myAccess.via` nomme l'entreprise qui ouvre le droit, la première par nom à niveau égal.
> - **Un seul geste d'écriture des accès, groupé** (`PATCH /exercises/access`,
>   `PATCH /sessions/access`) : pas de remplacement unitaire, qui n'en serait qu'un cas. N'ouvrir
>   qu'à une entreprise dont le propriétaire est membre (400) ; en retirer une qu'il a quittée
>   reste permis.
> - **Réduire n'est refusé (409) que si un Coach dont une séance cite l'exercice perd la
>   lecture** : passer d'Écriture à Lecture, ou retirer une entreprise dont il n'est pas membre,
>   passe. Les séances-types n'ont pas ce refus : une planification RECOPIE la séance. Le contrôle
>   et l'écriture ne sont pas sérialisés : une séance qui cite l'exercice à la même milliseconde
>   passerait, et resterait lisible par le point précédent. *Levé en #609 : ce Coach garde une
>   copie figée au lieu du refus ; la fenêtre non sérialisée reste (MC-16).*
> - **`GET /me/organizations`** lit les collègues par le client de base, sur les seules
>   entreprises dont l'appartenance vient d'être lue par le scope du Coach.

> **Tranché en [#606](https://github.com/Cimavia/cimavia/issues/606)** (la bibliothèque en
> tableaux, avec propriétaire et droits d'accès, côté web) :
>
> - **Le tableau ne montre que ce que dessinent les frames 1 et 3** : ni description ni pièces
>   jointes d'un exercice, ni note ni aperçu des exercices d'une séance, que les anciennes cartes
>   citaient. Le builder garde les pièces jointes, la note et la composition ; la description, que
>   le builder n'édite plus depuis la consigne, ne s'affiche plus nulle part sur le web.
>   Le propriétaire s'écrit sans pastille d'initiale — `CmvAvatar` fait 36 px, trop pour une ligne
>   de tableau —, et la date porte l'année (`formatInstantDate`), là où la maquette écrit
>   « 6 oct. » : une bibliothèque dure plus d'un an.
> - **Entreprises inconnues ≠ aucune entreprise** (`sharesLibrary` : `null`, `false`, `true`) :
>   le tableau attend `GET /me/organizations` comme sa liste, et dit son échec de la même façon ;
>   le sélecteur du builder de séance, lui, montre le propriétaire que chaque exercice porte sans
>   l'attendre — seules ses bascules, qui demandent une portée, attendent, et ne viennent pas si la
>   lecture échoue : il propose alors tout ce que le Coach lit. Sans entreprise, rien ne se
>   partage : ni ligne propriétaire, ni filtre « Partagés avec moi », ni bascule (frame 14).
> - **Le sélecteur du builder de séance est un tableau, comme la bibliothèque** — *revu en
>   [#653](https://github.com/Cimavia/cimavia/issues/653), qui défait le choix des cartes : le
>   Coach voyait la même liste sous deux formes.* Il suit la frame 8 — Titre · Tags ·
>   Propriétaire —, plus une colonne Dosage : le Coach doit reconnaître ce qu'il ajoute avant de
>   l'ajouter. Le propriétaire dit le droit du Coach (`ownerRightText`, « M · Lecture »), pas la
>   paire Propriétaire / Accès : ici on choisit, on ne règle rien. Ni « Modifié le », ni case à
>   cocher, ni bouton « + » : un clic sur la ligne ajoute, et l'en-tête reste visible quand la
>   liste défile. Ses bascules « Les miens · Partagés » ne s'éteignent pas toutes les
>   deux : la dernière active est verrouillée (`aria-disabled`, atteignable au clavier, l'infobulle
>   dit pourquoi). « Les deux » demande la portée « toutes », que le client n'écrit pas dans l'URL :
>   c'est celle de l'API par défaut. Une recherche vaine parmi les seuls partagés ne propose pas de créer l'exercice manquant.
> - **Lecture = des `fieldset disabled`, et « Fermer » seul** (frame 12) : le formulaire se fige
>   d'un geste, et chaque carte de composition porte le sien, son dépli restant hors de lui pour
>   s'ouvrir encore. Ce que le fieldset ne fige pas suit `readOnly` : le menu d'une carte, la
>   poignée de glisser et l'ajout d'exercice disparaissent, et la consigne (TipTap, un
>   `contenteditable`) passe par `setEditable`. Un champ ajouté hors de ces fieldsets doit le lire
>   aussi. Figé ne suffit pas : la frame 12 montre une fiche, pas un formulaire grisé. Ces
>   fieldsets portent `CMV_EDIT.group`, et ce qui ne sert qu'à éditer — ajouter, retirer, déplacer,
>   les textes d'aide — s'efface par le CSS (`CMV_EDIT.only`) plutôt que par un `readOnly` descendu
>   dans chaque composant ; la grille reste, et ses valeurs. En Écriture tout se modifie, et la
>   suppression reste au propriétaire.
> - **Les métriques d'un élément d'un autre Coach sont celles de son propriétaire** :
>   `mergeCatalogs` réunit le catalogue lu et les définitions que l'élément embarque, la première
>   rencontrée l'emportant. Une ligne ajoutée à une séance planifiée n'envoie pas les siennes : le
>   serveur les résout chez le propriétaire de la source, et le panneau les lit dans la
>   bibliothèque qu'il a déjà chargée.
> - **Un conflit de version à la suppression ouvre le bandeau « Recharger »**, avec un message à
>   lui, même si une saisie est en cours : supprimer, c'est déjà y renoncer. Prendre le message de
>   l'enregistrement en ce cas ferait changer le bandeau à chaque frappe. L'élément supprimé est
>   retiré du cache au lieu d'être relu — sa relecture, un 404 retenté, retenait la navigation qui
>   suit.
> - **« Dupliquer en variante » reste au menu** d'un exercice d'un autre Coach : le cacher
>   demanderait le droit de chaque ligne, que la séance ne porte pas. Le geste relit l'exercice,
>   sans cache, AVANT d'enregistrer la séance : s'il n'est pas au Coach, un toast nomme son
>   propriétaire, et la séance n'avance pas d'une version pour rien. Le 403 de l'API (#605, jusqu'à
>   #609) reste la garde. *Levé en #609 : la variante de tout exercice lisible se crée ; la
>   relecture reste, sans le toast.*

> **Tranché en [#607](https://github.com/Cimavia/cimavia/issues/607)** (droits d'accès sur les
> planifications et leurs factures) :
>
> - **Un droit ne vaut que pour les Coachs de l'athlète**, par un lien actif
>   (`coachesOfPlanAthlete`) : un Coach de F qui ne suit pas TE ne voit pas son cycle, même si F a
>   un droit, et le perd le jour où son lien prend fin. La condition vit dans le filtre ET dans
>   l'octroi : ouvrir le cycle à une entreprise où personne d'autre ne suit l'athlète est refusé
>   (400). Sans athlète, un cycle se partage comme un exercice.
> - **`NONE` s'écrit sur la ligne entreprise d'un cycle, et dit « fermée exprès »** : « Aucun »
>   choisi pour une entreprise dont le propriétaire est membre devient une ligne `NONE`, que le
>   droit par défaut ne rouvre pas à la réaffectation. Ailleurs (exercice, séance), « Aucun » reste
>   l'absence de ligne ; une entreprise quittée perd sa ligne. Les `NONE` ne ressortent pas dans
>   `grants`. Écart à la note de la maquette #597, corrigée.
> - **Le défaut s'applique à la naissance et à l'affectation, jamais rétroactivement** : un cycle
>   né pour un athlète suivi via F, ou affecté à cet athlète, reçoit l'Écriture pour F
>   (`defaultPlanGrant`), sauf si F y est déjà réglée. Aucune migration de données : les cycles
>   créés avant #607 restent fermés tant que leur propriétaire ne les ouvre pas.
> - **Changer d'athlète remet les droits ouverts à plat** : réaffecté ou détaché, un cycle perd
>   ses lignes Lecture et Écriture, décidées pour l'audience d'avant ; il garde ses « Aucun », puis
>   reçoit le défaut du nouvel athlète. Détaché, il redevient privé — sans quoi il s'ouvrirait à
>   toute l'entreprise. Un brouillon qui n'avait pas d'athlète garde les siennes : son audience ne
>   fait que se restreindre aux Coachs du nouveau.
> - **Restent au propriétaire** : supprimer le cycle, gérer ses accès (`GET /plans/:id/organizations`
>   et `PATCH /plans/access`, 403 sinon) et le réaffecter — changer d'athlète, c'est changer qui
>   le voit. Un rédacteur ne choisit donc pas le destinataire d'un cycle qui n'en a pas : il ne
>   peut pas le diffuser. Renvoyer le même athlète passe en Écriture.
> - **La facture suit son cycle** : on la lit si on lit le cycle, on en tient le statut et on
>   l'annule en Écriture ; elle reste émise au nom du propriétaire, quel que soit le Coach qui
>   diffuse. Sans cycle, elle reste privée. Ses rappels restent au propriétaire : le web et le
>   mobile ne proposent la relance qu'à lui, et le rappel « en retard » d'une facture réglée par un
>   autre se clôt au tick suivant (MC-14).
> - **Copier une semaine reste permis en Lecture** : la source se lit, seule la cible doit
>   s'écrire. Le rédacteur ne pose pas de rappel sur le cycle, pour la même raison que la facture.
> - **La boîte des débriefs reste celle du propriétaire** jusqu'à #610 (MC-13, levée depuis) : un Coach à qui le
>   cycle est ouvert en lit les débriefs dans le cycle, pas dans sa boîte. Un fil cite une séance ou
>   un débrief de son athlète si **le Coach du fil** le lit — relu sous son filtre quand c'est
>   l'athlète qui écrit.
> - **Les vues agrégées nomment ce qui n'est pas à soi**, et seulement cela : « Partagé par M ·
>   Lecture via F » sous le cycle ou la facture (planifications, tableau de bord, factures web et
>   mobile). « Moi » sur chaque ligne noierait les quelques-unes qui comptent ; l'athlète, sans
>   droit, ne voit rien de tel.
> - **Le builder se fige en Lecture comme celui de la bibliothèque** (#606) : bandeau, champs
>   désactivés, « Fermer » seul, ni ajout ni glisser ; la facturation se lit sans s'enregistrer.
>   En Écriture tout se modifie, sauf ce qui reste au propriétaire. « Accès » n'apparaît qu'au
>   propriétaire membre d'une entreprise ; le panneau ne propose que les entreprises éligibles, et
>   dit qu'il n'y en a pas plutôt que d'afficher un tableau vide (frame 10). Une entreprise qu'un
>   droit cite encore sans plus y être éligible — le lien de M a pris fin — y a sa ligne, qui ne
>   propose que « Aucun » : le droit n'ouvre plus rien, mais se réveillerait au premier Coach de F
>   qui suivrait l'athlète. La note « par défaut » ne s'affiche que si F a reçu l'Écriture.

> **Tranché en [#608](https://github.com/Cimavia/cimavia/issues/608)** (droit d'accès par Coach,
> prioritaire sur celui de son entreprise) :
>
> - **Deux listes, pas une liste mêlée** : `grants` (entreprises) et `coachGrants` (Coachs), en
>   lecture comme en écriture (`changes` et `coachChanges`). Un bénéficiaire n'est qu'une
>   entreprise OU un Coach : un seul champ porterait des lignes à moitié vides. `coachGrants` va
>   au propriétaire, `NONE` compris ; `null` pour tout autre lecteur.
> - **La règle vit une fois, et le filtre la traduit** : `effectiveAccess` (propriétaire, sinon la
>   ligne du Coach, sinon le plus large de ses entreprises) et `grantedTo` (`OR [ligne Coach ≥
>   niveau, AND [aucune ligne Coach, ligne entreprise ≥ niveau]]`). Un e2e les confronte sur 36
>   cas ; un désaccord lève (500) plutôt que d'ouvrir ce que le DTO dit fermé.
> - **La ligne d'un Coach ouvre sans condition d'appartenance dans le filtre** : seule l'API
>   vérifie, à l'écriture, que le Coach est un collègue d'une entreprise du propriétaire (400
>   sinon, et pour soi-même). Quitter une entreprise devra donc supprimer ces lignes (MC-11).
> - **Sur un cycle, Lecture et Écriture exigent que le Coach suive l'athlète** (400 sinon), comme
>   pour l'entreprise ; « Aucun » se pose pour tout collègue, et le filtre garde la condition
>   d'audience. Réaffecté, le cycle perd ses lignes Coach ouvertes avec celles des entreprises
>   (`resetOpened`) ; les « Aucun » restent. La ligne d'un Coach qui ne suit plus l'athlète
>   n'ouvre plus rien : le panneau la montre à part, et ne propose que « Hérité » pour la rendre.
> - **« Hérité » dit le plus large des droits de TOUTES les entreprises du Coach** dans le
>   panneau, telles qu'elles sont réglées à l'instant — pas seulement celle sous laquelle il
>   apparaît. « Aucun » si aucune ne l'ouvre, « Suit la ligne de F » si l'une est « Mixte ».
> - **Le refus de réduire (409) se juge sur le droit effectif avant et après** : fermer M sur un
>   exercice que sa séance cite est refusé même si F l'ouvre encore ; une ligne de M qui garde la
>   Lecture le protège du retrait de F. *Depuis #609, le même jugement désigne qui reçoit une copie
>   figée, au lieu de refuser.*
> - **La colonne Accès cite les Coachs après les entreprises** : « F · Écriture, M · Aucun ». Un
>   « Aucun » qui ne ferme rien d'ouvert — aucune entreprise n'a de ligne — n'est pas cité, et
>   l'élément reste « Privé ». Le droit qu'un lecteur tient de sa propre ligne se dit sans
>   provenance : « Partagé par C · Écriture ».

> **Tranché en [#609](https://github.com/Cimavia/cimavia/issues/609)** (une séance garde une copie
> figée de l'exercice qu'elle perd) :
>
> - **Une copie par Coach, pas par séance** : toutes les séances de M qui citaient l'exercice
>   pointent la même copie, qu'il possède. Elle garde le titre de la source, sans suffixe — le
>   badge la distingue —, et tout ce qu'elle porte : consigne, blocs, tags, et TOUS les documents,
>   liens compris, sous la même clé objet. La variante, elle, ne reprend que les images de consigne.
> - **Écrite au nom de M, par son scope** : `runAsCoach` donne à l'extension l'acteur M le temps
>   de la copie, dans la transaction de C — comme le tick des rappels. M est prouvé par une séance
>   lue hors scope (piège n°8) ; son scope borne ensuite ce que la copie touche, ses seules
>   séances. Les séances planifiées ne bougent pas : ce sont déjà des copies.
> - **La ligne repointée garde son dosage**, ses métriques réécrites vers le catalogue de M, et sa
>   séance avance d'une version : un builder resté ouvert sur l'ancienne reçoit « Recharger ».
> - **Une métrique citée se reprend si M en a une de même libellé ET de même nature** (type,
>   unité, paliers) ; sinon elle se crée, sous son libellé s'il est libre, puis « libellé (C) »,
>   « libellé (C 2) »… La même règle sert à la variante, qui s'ouvre à tout exercice lisible.
> - **Le badge reste après modification** : « Copie figée — d'après C » dit d'où vient
>   l'exercice, pas qu'il est resté identique ; la date passe en infobulle. Le compte de C effacé,
>   « Copie figée » seul (`SET NULL`, et un `CHECK` qui interdit une provenance sans date).
> - **La confirmation de suppression annonce les copies** : `foreignSessionCount`, rendu au seul
>   propriétaire (`null` pour tout autre lecteur), compte les séances des autres Coachs. Les
>   séances de C gardent le 409, compté sur elles seules.
> - **« Dupliquer en variante » dans le builder d'exercice**, pour tout exercice d'un autre
>   Coach, en Lecture comme en Écriture ; pas pour le sien, qui se duplique depuis la séance qui le
>   compose. Elle part de la version enregistrée : une saisie en cours ferme le bouton. Depuis la
>   séance, l'exercice se relit encore avant d'enregistrer : une ligne peut citer un exercice que
>   seule la séance rend lisible (piège n°2), dont la variante serait un 404.

> **Tranché en [#610](https://github.com/Cimavia/cimavia/issues/610)** (débriefs d'une planification
> partagée, notifiés à chaque Coach, lus par chacun) :
>
> - **« Lu » est une ligne par Coach** (`SessionFeedbackRead`, unique par couple) : la lecture de C
>   n'éteint pas le débrief chez M. Compléter un débrief efface toutes ses lignes. La migration a
>   repris chaque `coachReadAt` posé comme la lecture du Coach du débrief, le seul qui pouvait le
>   marquer lu jusque-là. Les débriefs passés d'un cycle déjà partagé arrivent donc « à relire »
>   chez M : il ne les a jamais lus, comme ceux d'un cycle qu'on lui ouvrirait demain. Le résumé
>   garde le nom `coachReadAt` : il dit désormais la lecture du
>   Coach qui demande. Le détail (`SessionFeedbackDto`), servi aussi à l'athlète, n'en porte plus.
> - **Destinataires** : le propriétaire du cycle, et chaque Coach lié à l'athlète que le filtre de
>   lecture de `SessionFeedback` laisse passer — réévalués à chaque annonce, jamais retenus. Ils
>   reçoivent tout ce que recevait le propriétaire : l'avis dans leur fil direct avec l'athlète
>   (jamais une conversation à plusieurs), et la notification. L'athlète n'en est jamais (#316).
>   Il ne voit pas ce qu'un Coach lit : `coachesWhoRead` relit par le client de base, sous le
>   filtre du registre — le même procédé qui valide un rattachement écrit par l'athlète (#607).
>   Une lecture en panne se rabat sur le seul propriétaire, journalisée : le débrief est écrit, il
>   ne doit pas échouer pour un avis.
> - **La boîte s'ouvre à tout débrief que le Coach lit**, sans nommer le propriétaire du cycle :
>   le débrief parle de l'athlète, que les deux suivent. Écart assumé à la règle « les vues agrégées
>   nomment ce qui n'est pas à soi ».
> - **« Répondu » se lit dans tous les fils** (`firstReply` : date, Coach, nom), par le client de
>   base : la réponse de M est dans le fil de M, que le scope ferme à C. Deux bornes la rendent
>   sûre — les débriefs viennent de la liste scopée, et seuls la date et l'auteur sortent, jamais le
>   contenu, qui reste dans son fil. « D'un Coach » = l'auteur n'est pas l'athlète du débrief :
>   la règle survit aux conversations à plusieurs (#611). Une réponse compte même si son auteur a
>   perdu l'accès depuis — elle a été écrite.
> - **« Répondu par M » sur web et mobile**, « Répondu » seul quand c'est soi (`replyBadge`) ; le
>   badge est arrivé sur la liste mobile à cette occasion.

> **Tranché en [#611](https://github.com/Cimavia/cimavia/issues/611)** (conversations à
> participants, à deux ou à plusieurs) :
>
> - **Le contrat casse plutôt que de survivre** : on ouvre une conversation par
>   `{ participants: [{ userId, capability }] }`, sans `athleteId` ni `coachId`, et
>   `ConversationDto` perd `counterpartId` / `counterpartName` au profit de `kind`, de
>   `participants` (les AUTRES, chacun avec sa marque) et de `lastReadAt` (la mienne). Un ancien
>   APK ne lit plus la messagerie : le nouveau part avec la promotion du NAS.
> - **Vingt autres participants au plus** (`MAX_CONVERSATION_PARTICIPANTS`). Deux participants
>   font un fil `DIRECT`, trois ou plus un `GROUP` — c'est l'API qui en décide.
> - **On réunit ceux qu'on atteint, à leur titre** : un athlète réunit ses Coachs actifs, et
>   aucun autre athlète ; un Coach réunit ses athlètes actifs et les Coachs de ses entreprises
>   (`GET /conversations/candidates`). Nommer quelqu'un à un autre titre — un collègue comme
>   athlète — est refusé (400). Un Coach qui n'a que des collègues a la messagerie
>   (`/me/counterparts`).
> - **Ceux que suivent les collègues ne sortent qu'en ids**, et parmi les athlètes de l'acteur
>   seulement (`followedAthleteIds`) : de quoi prévenir qu'un Coach choisi ne suit pas un
>   athlète choisi (#598), sans rien révéler d'autre. Lus par le client de base, sur des
>   collègues prouvés par `myOrganizations`. `null` côté athlète : la question ne se pose pas.
> - **La marque de lecture est celle du dernier message VU**, jamais l'heure du marquage :
>   `markRead` pose le `createdAt` du dernier message visible, ne recule jamais, et ne fait rien
>   sur un fil vide. Un message arrivé entre la lecture et le marquage reste non lu (course
>   résiduelle : MC-19). La migration reprend le dernier message reçu et lu de chacun : les
>   compteurs ne bougent pas.
> - **Un débrief ne se cite que devant son athlète** : citer un débrief, c'est lui répondre. Entre
>   Coachs, le message compterait « Répondu » (#610) et s'afficherait dans le débrief que
>   l'athlète lit, sans qu'il puisse voir le fil. « Débrief hors de ce fil » (400).
> - **Les participants sont figés par l'extension**, pas par la seule route : toute écriture
>   imbriquée sur `participants`, `participantKey` ou `kind` est refusée en mise à jour, et la
>   création exige l'acteur parmi les participants, à son titre.
> - **Le push et sa trace se jugent par destinataire** : mon message ouvre une série chez X si X
>   a lu mon précédent, ou si je n'avais jamais écrit — la lecture de M n'éteint pas la série
>   chez TI.
> - **Hors du périmètre** : l'écran de création et ses avertissements, le titre d'une conversation
>   à plusieurs ([#612](https://github.com/Cimavia/cimavia/issues/612)). Les écrans actuels ne
>   montrent que les fils `DIRECT` entre un Coach et un athlète (`directCounterpartId`) : une
>   conversation à plusieurs ou entre Coachs existe par l'API, et sa notification mène à la liste
>   sans l'ouvrir. Rien ne la crée encore depuis une interface : elle s'affiche avec #612. *Livré
>   en #612, ci-dessous.*

> **Tranché en [#612](https://github.com/Cimavia/cimavia/issues/612)** (créer et suivre des
> conversations à plusieurs, web et mobile) :
>
> - **Une ligne par conversation, plus par interlocuteur** : la liste ne montre que les
>   conversations existantes, une conversation vide comprise (« — »). Un athlète ou un Coach jamais
>   contacté n'y a pas de ligne : on lui écrit par « Nouvelle conversation ». Fusionner les liens et
>   les conversations, comme #599, aurait mis côte à côte un fil à deux et des groupes où la même
>   personne figure, sans dire lequel ouvrir.
> - **Un fil s'ouvre par l'id de sa conversation** : `?conversation=` sur le web,
>   `/messages/<id>` sur mobile — la route `/messages/<interlocuteur>` disparaît. Les entrées par
>   personne restent là où elles ont un sens : `?athlete=` (tableau de suivi) et `?coach=`
>   (« Mes coachs ») ouvrent le fil à deux, créé au besoin, puis l'URL passe à `?conversation=`.
>   **Seulement vers un candidat** : un lien périmé (athlète parti, coach quitté) n'ouvre rien,
>   plutôt qu'un refus de l'API. « Mes coachs » sur mobile résout le fil à deux, puis y navigue.
> - **La conversation se lit dans MA liste**, jamais par une requête de plus : elle porte ses
>   participants et ma marque de lecture, et `markRead` l'invalide. Une conversation tout juste
>   ouverte y est posée aussitôt (`withConversation`) ; sur mobile, une conversation absente d'une
>   liste chargée la fait relire une fois, puis se dit en panne — un fil vide inviterait à écrire
>   dans une conversation qu'on n'a pas.
> - **Une notification n'ouvre que ce que la liste relue porte** (mobile) : notifiée à l'autre
>   titre, la conversation n'est pas de cet espace, et le fil dirait une panne. On reste sur la
>   liste, où le sélecteur d'espace montre sa pastille.
> - **Un compte ne se choisit qu'à un titre** : cocher M athlète décoche M coach. L'API refuse un
>   même compte deux fois (`createConversationSchema`) ; le sélecteur ne laisse pas le demander.
> - **« Nouvelle conversation » n'est proposée qu'avec quelqu'un à réunir**, et seulement une fois
>   les candidats lus : sinon les états vides E1 (athlète sans coach, avec « Mes coachs ») et
>   « aucun athlète » côté Coach.
> - **« Vous : »** préfixe l'aperçu de mon dernier message — un auteur nommé, pas un vouvoiement :
>   `messages.previewSelf` est exempté du contrôle de registre (`scripts/check-i18n-keys.mjs`).
> - **Le Coach crée aussi depuis son téléphone**, avec la recherche, les sections et les deux
>   avertissements du web : la planche M2 ne montrait que l'athlète.
> - **La pastille d'un espace compte toutes ses conversations**, à plusieurs comprises, sans code
>   client : elle se lit dans les notifications, posées pour chaque destinataire depuis #611.

---

## Informations légales et RGPD ([#778](https://github.com/Cimavia/cimavia/issues/778) · [#259](https://github.com/Cimavia/cimavia/issues/259))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| RG-1 | **Textes rédigés sans juriste** : politique de confidentialité, mentions légales et conditions d'utilisation (`apps/web/legal/fr/`, traduits dans `legal/en/`) partent d'un brouillon relu par l'éditeur seul. Les rôles RGPD y sont simplifiés : l'éditeur est posé seul responsable, alors que le Coach décide lui-même d'une partie de ce qu'il fait des données de ses athlètes. | 🔴 | — *(déclencheur : la mise en production — une relecture juridique, pas une issue de code)* |
| RG-2 | **Prestataires nommés sans inventaire complet** : la politique cite Sentry, Axiom, Scaleway, Expo, Cloudflare et le NAS tels que le code les montre. Vérifié le 2026-11-11 dans les consoles et sur la liste DPF : DPA Sentry 5.1.0 signé ; Sentry et Expo certifiés Data Privacy Framework (Expo en recertification) ; Axiom absent de la liste, couvert par les clauses contractuelles types de son DPA, accepté par l'usage ; rétention de 30 jours chez les deux (offre Developer de Sentry, dataset Axiom `cimavia-logs`), que la politique annonce telle quelle — à amender si l'une des offres change, l'offre Team de Sentry gardant les erreurs 90 jours. Restent la région de Sentry et d'Axiom, le DPA d'Expo (aucun en libre-service), Scaleway et Cloudflare, et le registre des traitements. À amender à la clôture de #783. | 🔴 | [#783](https://github.com/Cimavia/cimavia/issues/783) |
| RG-3 | **Mention, et non case, à l'inscription** : juste tant que la base du traitement est le contrat, et que Cimavia ne demande aucune donnée de santé (« Tranché en #259 »). Si l'une le devient (RGPD art. 9), il faut un consentement explicite et spécifique — une case distincte des conditions d'utilisation, et la date et la version acceptées en base. | 🟡 | — *(déclencheur : l'un de ceux de « Tranché en #259 »)* |
| RG-6 | **Identité de l'éditeur non renseignée** : « prenom nom », « adresse postale » et « telephone » sont publiés tels quels par `legal-notice`, `privacy` et `terms`. `0b63cc7e` a retiré les `&lt;…&gt;`, et le test « n'a plus de champ à remplir » ne voit plus rien. Tant que le NAS héberge, l'éditeur est aussi l'hébergeur : LCEN art. 1-1 exige nom, adresse et téléphone, sans anonymat possible. | 🔴 | — *(déclencheur : l'ouverture publique de `/legal`, avant l'URL en Play Console)* |
| RG-7 | **URL de suppression de compte non déclarée au Play Store** : Google l'exige dans « Sécurité des données » pour toute app qui crée des comptes, mais aucun compte Play Console n'existe encore : Android n'est distribué qu'en interne. La page `/legal/<langue>/account-deletion` est prête. À la déclaration : l'URL de production, pas `app-preview`, et une page qui nomme l'app et le développeur comme la fiche du Store. | 🟡 | — *(déclencheur : la première publication sur le Play Store, avec NV-2)* |

*Résolues, à l'[archive](archive.md) : RG-4, RG-5.*

> **Tranché en #778** (des pages statiques, hors de la SPA) : l'issue demandait « une route publique
> du web ». Elle ne survivrait pas à Cloudflare Access, qui garde tout `app-preview` (#263). Ouvrir
> le seul chemin `/legal` laisserait `/assets/*` et `/config.js` fermés, donc une page cassée ; les
> ouvrir aussi rendrait l'app entière publique, puisqu'une fois chargée la SPA rejoint `/login` sans
> repasser par Cloudflare. D'où trois conséquences.
> - **Du HTML sans JS** : chaque texte est un fragment `apps/web/legal/<langue>/<document>.html`,
>   enveloppé au build par `legal-pages.ts` dans un gabarit dont le style vient de `palette.json`
>   (règle n°3), émis en `dist/legal/…` et servi par nginx en `try_files $uri.html =404` — **jamais
>   le repli SPA**, pour la même raison. Une seule exception Access, sur `/legal`.
> - **nginx juge le chemin BRUT** : Access accorde l'exception sur le chemin tel qu'il arrive, nginx
>   choisit sa `location` sur le chemin normalisé — `/legal/..%2Findex.html` passait Access comme un
>   document légal, puis recevait l'app (constaté au curl). Une garde sur `$request_uri` n'admet
>   sous `/legal` que `/legal/<langue>/<document>`, et refuse partout les barres et points encodés,
>   les doubles barres et les segments `..` ; tout le reste qui commence par `/legal` répond 404.
> - **Les champs à remplir bloquent le merge** : `legal-sources.test.ts` refuse tout `&lt;…&gt;`
>   resté dans un texte — l'identité de l'éditeur et son adresse de contact n'ont pas de valeur
>   par défaut qu'on puisse publier.
> - **Les textes longs ne vont pas dans les catalogues i18n** : la règle n°6 vise l'interface, et
>   dix pages par langue n'y sont pas des libellés. Les libellés et la phrase de la mention, eux,
>   passent par i18next. Un fichier par langue ; `legalDocumentUrl` (`@cmv/shared`) retombe sur le
>   français tant qu'une langue n'est pas rédigée — c'est le texte qui fait foi, et un lien vers une
>   page absente serait une 404. L'anglais est rédigé depuis #938.
> - **L'URL suit l'environnement** : `${WEB_URL}/legal/…` sur le mobile, un chemin relatif sur le
>   web. Celle déclarée aux stores est une donnée de la fiche, modifiable sans nouveau build : pas
>   d'hébergement dédié pour la garder fixe.
>
> **La mention plutôt qu'une case** : la base légale est l'exécution du contrat, qui ne demande pas
> de consentement — d'où RG-3. Les mineurs s'inscrivent avec l'accord déclaré d'un parent, sans
> vérification dans l'app. `<Trans i18nKey>` entre au dépôt pour cette phrase à liens :
> `check:i18n` lit désormais l'attribut, sans quoi une clé absente serait passée inaperçue.

> **Tranché en #944** (ce qui a cessé de servir s'efface, au passage du tick) : RGPD art. 5-1-e,
> sans second cron — `ExpiredDataRetentionService`, appelé par `POST /internal/reminders/tick`.
>
> - **Les durées** : une invitation sans suite — en attente, refusée ou retirée — part 30 jours
>   après son expiration, le temps que son émetteur la renvoie ou solde un refus ; une session
>   d'authentification à son expiration ; un compte jamais confirmé 7 jours après la dernière
>   inscription sur son adresse ou le dernier lien qui y est parti, la durée d'une invitation, qui
>   laisse plusieurs renvois du lien de 24 h. Décisions de Kylian du 2026-12-11.
> - **Les 7 jours courent depuis `updatedAt`, pas `createdAt`** : une seconde inscription sur
>   l'adresse, et chaque lien qui y part — confirmation, réinitialisation —, datent le compte
>   (`touchUnverified`, dans `auth.config`). L'avis d'une seconde inscription envoie le propriétaire
>   vers « mot de passe oublié » ; compté depuis la première, un compte pris six jours plus tôt
>   partirait avant qu'il ait suivi le lien, et sa demande, muette pour une adresse inconnue, ne
>   lui dirait rien. De même pour un lien redemandé la veille du seuil. La datation part après la
>   réponse, comme l'e-mail (#924) : ni durée trahie, ni envoi retenu par son échec. Rien d'autre
>   n'écrit un compte sans session.
> - **Une invitation acceptée reste** : elle est la trace d'un lien, et son adresse est celle d'un
>   compte. L'effacement de l'un des deux comptes l'emporte déjà (#256).
> - **Un compte jamais confirmé ne porte rien** : sans adresse prouvée, aucune session (#270), donc
>   ni invitation acceptée, ni ressource, ni fichier ; l'annuaire le compte pour « pas de compte »,
>   il ne reçoit aucune notification. Seule la ligne `organization` d'une Entreprise, qui part en
>   cascade. La migration de #270 a marqué vérifiés tous les comptes d'avant : aucun n'est visé.
> - **Il part par le chemin d'effacement, en variante** (`eraseUnverified`), jamais par une
>   suppression brute. Trois écarts avec `erase` : les invitations adressées à l'adresse
>   **restent** — elles sont au Coach qui les a envoyées et à qui possède vraiment l'adresse ;
>   **aucun e-mail**, il partirait peut-être chez un tiers ; et le compte doit être **encore
>   périmé** au moment d'effacer — relu avant tout effet, puis exigé par la suppression même
>   (`emailVerified = false`, `updatedAt` antérieur au seuil) : un lien ouvert ou envoyé entre la
>   sélection et l'effacement annule tout. Les deux premiers écarts tiennent à l'adresse non
>   prouvée, pas à la variante : `erase` les applique aussi à un compte non confirmé — l'opérateur,
>   ou le rejeu du journal `account.erased` après une restauration, qu'il partage.
> - **50 comptes et 15 s par passage, un échec n'arrête pas les autres** : journalisé (Axiom,
>   Sentry), le compte est repris au tick suivant. Le budget borne le temps passé à commencer des
>   effacements : il éloigne le tick des 60 s du cron sans le garantir.
> - **Chaque étape du tick est tentée même si une autre échoue** (`runEveryStep`) — rappels,
>   notifications lues et les trois purges —, puis les échecs remontent ensemble : un coach dont
>   les rappels lèvent ne garde pas invitations, sessions et comptes au-delà de ce qu'annonce la
>   politique, et le job reste rouge. Les invitations partent par lots, une transaction par lot avec leurs notifications : un
>   arriéré dépasserait le délai d'une transaction interactive, et ne serait jamais validé.
> - **Pas de purge des `Verification`** (liens de réinitialisation) : Better Auth 1.7 supprime
>   toutes les lignes expirées à chaque lecture d'un jeton, tant que `verification.disableCleanup`
>   n'est pas posé. Le poser un jour demanderait de l'ajouter ici.
>
> **Tranché en #259** (ni hébergeur certifié HDS, ni consentement de l'art. 9) : décision de Kylian
> du 2026-12-30, **sans qualification juridique** — une appréciation motivée, que rien d'officiel
> ne confirme. Le manquement au HDS est pénal : ce qui suit dit sur quoi elle tient, et ce qui la
> fait tomber.
>
> - **Le HDS vise un contexte, pas un champ** : l'art. L.1111-8 du code de la santé publique
>   s'applique aux données de santé « recueillies à l'occasion d'activités de prévention, de
>   diagnostic, de soins ou de suivi social et médico-social ». Un Coach sportif qui suit un
>   Athlete n'en mène aucune. Le seul cas qui y entrait — un kiné ou un médecin du sport qui suit
>   un patient — est **exclu par les conditions d'utilisation** (§ 4).
> - **Le RGPD art. 9 regarde aussi la destination** : une blessure notée est une donnée de santé
>   pour la CNIL, même dans un texte libre. Cimavia n'en demande donc **nulle part** : aucun champ
>   dédié, et aucun libellé qui y invite — le placeholder de la fiche athlète citait une épaule
>   douloureuse (web) et des blessures (mobile), réécrit en #259. Ce que l'utilisateur y écrit de
>   lui-même reste accessoire, et la politique de confidentialité le prévient déjà.
> - **La fréquence cardiaque du catalogue est une consigne**, pas une mesure : le Coach prescrit
>   une intensité (bpm, % FC max), l'Athlete ne saisit aucune valeur — il coche ce qu'il a fait
>   (#715).
> - **Le maillon faible : la métrique maison.** Un Coach peut créer « Poids » ou « FC de repos »
>   (`CustomMetric`) ; Cimavia ne la lit pas et ne peut pas la refuser sans juger un libellé.
> - **Le choix de l'hébergeur de production ne dépend plus d'une certification** : une zone
>   standard suffit, l'arbitrage se fait sur le coût et la résidence en France.
>
> **Ce qui fait tomber la décision** — alors une qualification (juriste, ou question écrite à
> l'ANS et à la CNIL), la case de RG-3, et un hébergeur HDS si le HDS s'y applique :
> - un champ, une métrique du catalogue ou un libellé qui demande une donnée de santé ;
> - un usage sport-santé sur prescription (activité physique adaptée), ou un professionnel de
>   santé qui suit ses patients malgré les conditions d'utilisation ;
> - une métrique maison de santé rencontrée en pratique, ou une plainte.

---

## Vérification d'adresse à l'inscription ([#270](https://github.com/Cimavia/cimavia/issues/270))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| AV-1 | **Un compte pris avec l'adresse d'un autre n'est pas tout à fait neutralisé** : depuis #270, il ne sert à rien sans le lien — pas de connexion, et il compte comme « pas de compte » pour les invitations —, et une seconde inscription sur l'adresse en efface le mot de passe. Depuis #944, il est effacé s'il n'est pas confirmé 7 jours après la dernière inscription sur l'adresse ou le dernier lien qui y est parti. Restent deux cas, dans ces 7 jours. (1) **Personne ne conteste** : le tiers peut faire envoyer le lien à l'adresse (connexion refusée, renvoi public) ; si son propriétaire l'ouvre sans avoir rien demandé, le compte du tiers est confirmé — l'e-mail dit d'ignorer un lien non sollicité, c'est la seule parade. Le tiers peut aussi tenir la fenêtre ouverte sans fin : chaque lien qu'il fait partir, chaque réinscription redate le compte, et il peut se réinscrire après la purge — chaque fois au prix d'un e-mail chez le propriétaire, qui l'alerte. Rien de pire qu'avant #944, où le compte restait à jamais. (2) **Le propriétaire reprend le compte** par « mot de passe oublié » et retrouve le nom et les capacités choisis par le tiers — une entreprise à la place d'un athlète, que rien ne défait. Au-delà des 7 jours, le compte est parti : le propriétaire s'inscrit sur une adresse libre. | 🟢 | — *(déclencheur : un premier compte usurpé signalé, ou l'ouverture des inscriptions au public)* |
| AV-2 | **Une réponse qui dépend de l'existence d'un compte en trahit encore un peu par sa durée, à l'écriture près** : depuis #924, aucun e-mail n'y est plus attendu, et Better Auth hache le mot de passe sur les deux branches de l'inscription. Restent les écritures en base : l'adresse neuve crée le compte et ses identifiants quand la prise efface un mot de passe et date le compte (#944), ou ne fait rien ; « mot de passe oublié » écrit un jeton pour un compte et ne fait qu'une lecture factice sinon ; l'invitation d'un Coach écrit une notification pour un compte athlète et rien sinon ; celle d'une entreprise écrit une notification pour un compte qui porte la capacité du rôle, et rien sinon (son nom, elle le lit dans tous les cas). Quelques millisecondes, à extraire du bruit du réseau sous le plafond par IP — loin des centaines que coûtait l'envoi SMTP. | 🟢 | — *(déclencheur : ouverture des inscriptions au public ; égaliser demanderait une écriture factice sur chaque branche courte)* |
| AV-3 | **Le plafond des avis « tu as déjà un compte » vit en mémoire** (`EmailVerificationMailer`) : une instance, une table. Plusieurs instances d'API multiplient le plafond, un redémarrage le remet à zéro. | 🟢 | — *(déclencheur : plus d'une instance d'API ; le déplacer alors en base ou dans le stockage secondaire de Better Auth)* |
| AV-4 | **Un e-mail d'auth parti après la réponse se perd si l'API est arrêtée de force pendant l'envoi** (#924) : la demande a déjà répondu 200, rien ne le renverra. L'arrêt normal l'attend (`MailDispatcher.onApplicationShutdown`, APRÈS la fermeture du serveur HTTP : une requête servie pendant l'arrêt est comptée), dans le délai de grâce du conteneur (10 s) — plus court que le délai de socket du transport (30 s) : seul un fournisseur lent au moment d'une promotion le perd. Le client peut toujours redemander le lien. | 🟢 | — *(déclencheur : un lien manquant signalé autour d'une promotion ; la sortie est une file persistée)* |

*Résolues, à l'[archive](archive.md) : AV-5.*

> **Tranché en #270** (une adresse se prouve avant toute connexion) : P7-9 laissait qui connaissait
> l'adresse d'un Athlete invité créer le compte à sa place. Better Auth porte la vérification
> (`requireEmailVerification`) ; ce qui suit est ce que la configuration ne dit pas seule.
>
> - **Toute la connexion est fermée, pas seulement les invitations** : un compte non vérifié reçoit
>   `403 EMAIL_NOT_VERIFIED` à la connexion, et l'API renvoie le lien au passage (`sendOnSignIn`).
>   Ne fermer que l'acceptation d'invitation aurait laissé un compte usurpé utilisable — et chaque
>   futur geste sensible à garder un par un.
> - **Les comptes existants sont marqués vérifiés par migration** : ils ont été créés sur invitation
>   ou sur liste (#263), par des personnes que l'éditeur connaît. Leur imposer un lien les aurait
>   déconnectés sans gain.
> - **La porte d'inscription passe AVANT la route** (`hooks.before`) : avec la vérification active,
>   Better Auth transforme une erreur levée à la création en succès générique — le `403 inscription
>   fermée` serait devenu un faux « e-mail envoyé ». `create.before` la rejoue quand même
>   (`assertMayCreate`, constat de revue) : une création qui ne passe pas par `/sign-up/email` ne doit
>   pas l'éviter, et un succès générique y vaut mieux qu'un compte créé.
> - **Une adresse déjà inscrite répond comme une neuve** : plus de `422`, qui disait à n'importe qui
>   qu'un compte existe. Son propriétaire reçoit un e-mail « tu as déjà un compte »
>   (`onExistingUserSignUp`) — le seul qui sache quoi en faire. Les écrans disent donc « ouvre
>   l'e-mail », jamais « compte créé ». Les capacités se refusent pour la même raison AVANT la route :
>   levé à la création, leur `400` n'aurait touché que les adresses neuves.
> - **Une seconde inscription sur un compte jamais confirmé en EFFACE le mot de passe** (constat de
>   revue) : le jeton du lien ne porte que l'adresse, et confirme le compte qui la détient. Le
>   propriétaire qui s'inscrit après un tiers attend un lien ; s'il ouvrait celui du tiers, le mot de
>   passe du tiers deviendrait bon. Effacé, il ne reste rien à personne, et l'avis au propriétaire
>   (« un compte attend ta confirmation ») le mène à « mot de passe oublié » — **qui confirme
>   l'adresse** (`onPasswordReset`) : le lien est arrivé dans sa boîte, la preuve est la même.
>   Remplacer le compte plutôt que l'effacer a été écarté : un tiers qui le remplacerait à son tour
>   ferait confirmer le sien par le lien que le propriétaire attend. Le prix, assumé : qui a
>   seulement oublié son inscription choisit lui aussi un mot de passe.
> - **Le lien est construit par l'API** : `EmailVerificationMailer` remplace le `callbackURL` par
>   `${WEB_URL}/verify-email`, et le client n'en envoie aucun au renvoi. Ce retour est une page WEB,
>   pas un deep link : le lien s'ouvre souvent sur un autre appareil. Better Auth refuse en 403 tout
>   `callbackURL` hors de ses origines de confiance : l'origine de `WEB_URL` y entre donc d'office
>   (`browserOrigins`), au lieu de dépendre d'un `CORS_ORIGINS` complet.
> - **Non vérifié = absent pour le canal d'invitation** (#146) : `accountByEmail` et
>   `athleteIdByEmail` ne voient que les adresses vérifiées. Sinon l'invitation partirait en
>   notification vers le compte du squatteur, et le vrai destinataire ne recevrait rien.
> - **Un lien ouvert sur un compte sans mot de passe ne confirme rien** (constat de revue) : le lien
>   envoyé au tiers AVANT l'effacement reste valide, et l'ouvrir rendrait le compte vérifié sans
>   personne pour s'y connecter. `beforeEmailVerification` le refuse et renvoie la page avec
>   `?error=PASSWORD_REQUIRED` : choisir un mot de passe, qui confirme l'adresse au passage.
> - **L'avis « tu as déjà un compte » part au plus une fois par heure et par adresse** (constat de
>   revue) : sans plafond, répéter l'inscription inondait la boîte du propriétaire, sous le seul
>   plafond par IP. En mémoire — dette AV-3.
> - **La page de retour ne recopie pas le code d'erreur** : `?error=` se réduit à trois issues —
>   confirmée, lien invalide (expiré ou forgé : se connecter renvoie un lien neuf), compte sans mot
>   de passe (mène à « mot de passe oublié »).

> **Tranché en [#924](https://github.com/Cimavia/cimavia/issues/924)** (la réponse n'attend pas
> l'e-mail qui dépend d'un compte) : la réinitialisation, l'inscription, le renvoi du lien, la
> connexion non vérifiée et les deux invitations répondaient pareil pour une adresse inscrite et une
> inconnue, mais attendaient l'aller-retour SMTP du seul côté où l'e-mail part — des centaines de
> millisecondes mesurables de l'extérieur.
>
> - **Détaché par l'API (`MailDispatcher`), pas par `advanced.backgroundTasks` de Better Auth**, que
>   l'issue proposait. Ce mécanisme ne couvre pas `/send-verification-email`, qui appelle son
>   callback directement sous un plancher de 500 ms qu'un SMTP lent dépasse ; et il aurait mis en
>   arrière-plan TOUT `onExistingUserSignUp`, effacement du mot de passe compris (#270) — une
>   connexion relancée aussitôt avec l'ancien mot de passe serait passée. L'effacement reste attendu,
>   seul l'avis part après la réponse.
> - **Les callbacks d'auth rendent `void`** (`SendAuthLink`) : le type dit que rien n'est à
>   attendre, sans l'imposer — TypeScript accepte une fonction `async` à sa place. C'est l'e2e
>   `mail-timing` qui le tient.
> - **L'envoi part dans une micro-tâche** (`detach`, constat de revue) : appelé sur place, une
>   exception levée en composant le message remontait dans la route, hors du `try` de Better Auth —
>   un 500 pour une adresse inscrite seulement. Une implémentation `async` du callback n'y est pas
>   attendue non plus, et son rejet est journalisé.
> - **Un avis « adresse déjà inscrite » qui n'est pas parti rend son créneau** (constat de revue,
>   antérieur à #924) : le plafond d'une heure se réservait avant l'envoi, et un SMTP en panne
>   laissait le propriétaire sans nouvelles pour l'heure entière.
> - **L'attente à l'arrêt est `onApplicationShutdown`, pas `onModuleDestroy`** (constat de revue) :
>   Nest détruit les modules avant de fermer le serveur HTTP, et une requête servie entre les deux
>   aurait lancé un envoi que personne n'attendait. Les notifications, elles, restent sur
>   `onModuleDestroy` : leur e-mail lit encore Prisma, qui se déconnecte avant l'arrêt (#350).
> - **Les invitations suivent** : leur e-mail ne part que vers une adresse sans compte, et leur
>   durée disait au Coach ou à l'entreprise qui est inscrit. Seul un compte connecté pouvait le
>   mesurer, sous la limite de #782 — même mécanisme, rien à garder à part.
> - **On prouve l'absence d'attente, on ne mesure pas l'écart** : l'e2e `mail-timing` retient le
>   SMTP (`holdMails`) et chaque route doit répondre quand même. Une mesure de durée serait instable
>   en CI ; le résidu d'écriture est consigné (AV-2), la perte à l'arrêt forcé aussi (AV-4).

## Suppression de compte ([#256](https://github.com/Cimavia/cimavia/issues/256))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| SC-1 | **Effacer une entreprise ne fige rien pour ses Coachs** : un Coach dont la séance cite l'exercice d'un autre Coach, ouvert à l'entreprise, perd ce droit et garde la citation. MC-16 montre que la séance reste lisible, mais il ne pourrait plus la réenregistrer telle quelle. | 🟢 | — *(déclencheur : le premier départ d'une entreprise qui a des Coachs actifs)* |
| SC-2 | **Le plafond des mots de passe faux vit en mémoire** (`ErasureAttemptsService`) : une instance, une table, comme AV-3. Plusieurs instances d'API multiplient le plafond. | 🟢 | — *(déclencheur : plus d'une instance d'API)* |
| SC-4 | **Le journal qui rejoue les suppressions n'est pas durable sur le NAS** : `account.erased` part dans les logs, qui ne quittent le conteneur que si Axiom est branché (`AXIOM_TOKEN` vide par défaut), et les logs Docker ne survivent pas à un déploiement. Une suppression faite par `erase-account.cli`, elle, n'écrit son identifiant que dans le terminal de l'opérateur. Sans ces traces, une restauration fait revenir des comptes supprimés depuis la copie. | 🟡 | — *(déclencheur : `AXIOM_TOKEN` posé sur le NAS, ou le choix de l'hébergement de production)* |
| SC-6 | **La purge retire ses objets un par un**, 200 par tick horaire : un compte de plusieurs milliers de fichiers met un jour à se vider. `DeleteObjects` en traite 1 000 par appel, au prix d'une gestion des échecs partiels. | 🟢 | — *(déclencheur : une file qui ne se vide pas en une journée)* |
| SC-3 | **Une conversation de groupe survit vide** quand son dernier participant part : la ligne ne porte que des identifiants, plus aucun nom ni message. | 🟢 | — *(déclencheur : une purge générale des conversations)* |
| SC-7 | **Un autre téléphone garde le suivi local du compte parti** : seul l'appareil du geste le purge. Cache et documents, eux, partent à l'écran de connexion dès que le serveur confirme qu'il n'y a personne, ou par « Changer de compte » depuis la fenêtre de reconnexion ([#439](https://github.com/Cimavia/cimavia/issues/439)). Le suivi (`cimavia-block-tracking:*`) n'a pas de propriétaire connu : il reste sur le disque, et le compte suivant ne peut pas ouvrir ces séances. | 🟢 | — *(déclencheur : une demande d'effacement sur tous les appareils ; la sortie serait de préfixer ces clés par l'identifiant du compte)* |
| SC-8 | **Le suivi local n'a pas de propriétaire** : les clés sont `cimavia-block-tracking:<séance>`. Sur un téléphone partagé, un compte qui se supprime emporte aussi les coches qu'un autre compte, déconnecté, n'avait pas encore débriefées. Elles se recochent. Des clés portant l'identifiant du compte le régleraient, au prix d'une reprise des entrées déjà écrites. | 🟢 | — *(déclencheur : un retour d'un téléphone partagé entre deux comptes)* |

*Résolues, à l'[archive](archive.md) : SC-5.*

> **Tranché en #256** (décisions de Kylian du 2026-11-08) :
>
> - **Tout part, des deux côtés.** Un Coach perd les plans, débriefs et messages de l'athlète qui s'en
>   va, et inversement : conserver la moitié d'un fil garderait la parole de quelqu'un qui a demandé
>   à partir. Seule exception, ses **factures émises restent chez le Coach**, pièce comptable, nom
>   figé dans `erasedAthleteName` et cycle détaché ; une facture d'un Coach qui part part avec lui.
> - **Route à nous, mot de passe obligatoire.** `/delete-user` de Better Auth retire session et mot
>   de passe avant la ligne, sans transaction, et laisse passer une session récente sans mot de
>   passe : il reste fermé. La commande `erase-account.cli` est le seul chemin sans mot de passe.
> - **`Invoice.athleteId` perd sa clé étrangère sans devenir nullable** : le DTO, le regroupement
>   par athlète et les écrans ne bougent pas. L'identifiant restant ne désigne plus personne.
> - **Les objets se retirent après le commit, depuis une file** (`PendingObjectDeletion`), vidée à la
>   fin de l'effacement puis à chaque tick : un stockage en panne n'annule pas un effacement, et une
>   clé n'y entre que si plus aucune ligne ne la cite. Lues depuis les lignes, jamais par préfixe.
> - **Les sauvegardes s'effacent par rotation** : toutes bornées dans le temps, durée écrite dans
>   la politique, et une restauration rejoue les suppressions postérieures (`deploy/preview/README.md`).
>   Le journal `account.erased` ne porte que l'identifiant : c'est lui qui permet ce rejeu.
> - **Les copies figées s'écrivent avant la transaction principale**, dans le scope de chaque Coach
>   qui les garde : si l'effacement échoue ensuite, la séance de l'autre Coach garde sa copie. Sans
>   gravité (le contenu est le même) et rejouable, là où une transaction unique aurait dû mêler le
>   client de base et le client tenant.
> - **Les notifications d'un groupe qu'on quitte partent pour tout le monde**, y compris celles d'un
>   autre expéditeur : le modèle n'a que `actorName`, qui confond les homonymes et rate un compte
>   renommé. Un aperçu perdu ne coûte rien (le fil et le compteur de non-lus n'en dépendent pas), un
>   nom resté contredirait la décision.
> - **Une copie figée ne porte pas le nom de qui part** : une métrique homonyme s'appelle « Cotation
>   (copie) », et non « Cotation (Camille) ».
> - **Le survivant n'est pas prévenu** : une notification conserverait le nom de qui est parti.

> **Tranché en [#795](https://github.com/Cimavia/cimavia/issues/795)** (suppression du compte sur le
> web, décisions de Kylian du 2026-11-08) :
>
> - **L'Entreprise a une page Compte, comme les autres comptes.** Revient sur #600, où son nom restait
>   un simple texte : la suppression doit lui être accessible. Capacités et notifications lui restent
>   masquées : elle ne peut pas en prendre, et ne reçoit aucun de ces e-mails.
> - **Une réponse perdue n'est pas un échec** : le compte part au COMMIT. Sans réponse écrite par
>   l'API (coupure, proxy) ou sur un 5xx, le web relit la session, et part sur la confirmation si
>   l'API répond qu'elle n'existe plus. Un 401 ne vaut départ qu'après une telle issue inconnue ;
>   sans elle, la session était perdue avant le geste. Pas de relectures répétées : elles feraient
>   attendre chaque panne, et le nouvel essai de la personne tranche déjà.
> - **La relecture de session sur 401 est suspendue pendant la suppression** : l'API envoie l'e-mail
>   après le COMMIT, une lecture de la page recevrait un 401 et ouvrirait la fenêtre de reconnexion.
>   Elle le reste après une issue inconnue, jusqu'à quitter l'écran. Écart assumé : Better Auth relit
>   aussi la session au retour sur l'onglet, sans passer par là ; sur le chemin normal, le `204` ramène
>   sur la confirmation. Et une session absente reste la seule preuve d'un départ : une session
>   expirée pile pendant une coupure annoncerait à tort la suppression, un cas trop étroit pour
>   mériter une route d'API.
> - **Une page statique pour Google Play**, `/legal/<langue>/account-deletion` : Google veut une
>   adresse qui nomme l'app, donne les étapes et ce qui est conservé, sans renvoyer vers l'app, et ne
>   dit pas si une connexion préalable est admise. Déconnecté, `/account/delete` part sur `/login`
>   sans rien montrer de tout ça. L'exception Access `/legal` la couvre déjà. Le lien vers
>   `/account/delete` est le seul lien interne d'un texte légal hors documents ; en preview il bute
>   sur Access, l'e-mail de contact reste la voie publique.
> - **La confirmation est hors de `CmvRoleGate`, atteinte par un rechargement complet** : la session
>   gardée en mémoire ouvrirait sinon la fenêtre de reconnexion sur un compte disparu.
> - **Les durées sont écrites sur la page publique** : Google demande toute durée de conservation
>   supplémentaire. 60 jours au plus pour les sauvegardes, la durée de `deploy/preview/README.md` ;
>   tant que le compte du Coach existe pour ses factures et ses copies d'exercices. `privacy.html` et
>   `terms.html` sont corrigés ici plutôt qu'en #796 : livré sans elles, le web les contredirait.

> **Tranché en [#796](https://github.com/Cimavia/cimavia/issues/796)** (suppression du compte sur le
> mobile, 2026-11-09) :
>
> - **`signOut` est la porte de la purge, sur une session déjà morte.** Le plugin Expo vide cookie et
>   session AVANT d'appeler le réseau, et n'expose aucune autre façon de le faire ; la réponse est
>   ignorée. `auth.sign-out.test.ts` tient ce contrat contre une montée de Better Auth.
> - **Pas de révocation du token push** : il part en cascade avec le compte, et l'appel échouerait
>   en 401.
> - **`navigation.reset` plutôt que `replace` ou `dismissAll`** : un seul geste vide la pile. Avec
>   `replace`, Retour ramènerait sur les onglets d'un compte disparu ; avec `dismissAll`, l'écran du
>   dessous reprendrait le focus et sa garde redirigerait, faute de session.
> - **Le suivi local n'est purgé qu'à la suppression.** Une déconnexion le garde : ces coches
>   attendent leur débrief, et le compte suivant ne peut pas ouvrir ces séances.
> - **L'Entreprise a son entrée, sur son propre écran** : elle peut s'inscrire depuis l'app et n'a
>   pas de Profil, or la suppression doit pouvoir commencer dans l'app qui a créé le compte.
> - **L'issue inconnue est la même que sur le web** (`createConfirmedErasure`, `@cmv/shared`). Un
>   401 sans issue inconnue s'y dit comme un refus, la fenêtre de reconnexion en donnant la cause
>   ([#439](https://github.com/Cimavia/cimavia/issues/439)). L'écart assumé en #795 vaut ici : une session absente reste la seule preuve d'un départ, et sur le mobile
>   ce faux positif effacerait aussi le suivi local.
> - **Le bouton s'éteint hors ligne, et l'envoi est borné à 30 s.** Constaté sur émulateur : posée sur
>   une connexion déjà ouverte, la requête n'échoue pas, elle attend, et le compte part au retour du
>   réseau. Une sonde qui se trompe (VPN, portail) prive du geste dans l'app, pas du geste : la page
>   web et l'e-mail restent ouverts. Le délai passé, c'est une issue inconnue ordinaire.

## Limite de débit des routes métier ([#782](https://github.com/Cimavia/cimavia/issues/782))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| RL-1 | **Les compteurs de débit vivent en mémoire** (`ThrottlerStorageService` de `@nestjs/throttler`) : une instance, une table, comme AV-3 et SC-2. Plusieurs instances d'API multiplient chaque borne, un redémarrage les remet à zéro. | 🟢 | — *(déclencheur : plus d'une instance d'API ; un stockage partagé alors, Redis ou Postgres)* |
| RL-2 | **Les bornes ne sont pas mesurées** : Axiom n'a jamais reçu de journaux, et la ligne de journal d'une requête ne porte pas l'id de l'utilisateur. Elles sont déduites du code (`RATE_LIMITS`). | 🟡 | — *(déclencheur : `AXIOM_TOKEN` posé, et l'id de l'acteur dans `requestLogProps` ; relire alors les 429 par route)* |
| RL-3 | **Une lecture refusée par le plafond global dit « erreur de chargement »**, pas « attends » : les états d'erreur des écrans ne reçoivent pas l'erreur, seulement leur texte. Le plafond (300 / min) est taillé pour qu'un usage normal ne l'atteigne pas, et le blocage ne dure qu'une minute sans s'allonger aux essais. | 🟢 | — *(déclencheur : un 429 sur une lecture vu dans les journaux, une fois RL-2 levée)* |
| RL-4 | **Le repli IP du limiteur Nest ne regroupe pas une IPv6 par `/64`**, comme Better Auth le fait pour les siens : un client IPv6 qui change d'adresse dans son préfixe change de compteur. Sans effet aujourd'hui — aucune route publique n'est comptée, `/health` et le tick sont `NoRateLimit`. | 🟢 | — *(déclencheur : une première route publique comptée ; normaliser alors l'IP comme `normalizeIP` de Better Auth)* |

> **Tranché en [#782](https://github.com/Cimavia/cimavia/issues/782)** (2026-11-11 ; les bornes et
> le sort des 429 chez Sentry sont des choix de Kylian) :
>
> - **La clé est l'acteur, pas l'IP.** La garde passe après l'AuthGuard de Better Auth et après
>   `CapabilitiesGuard` (`RateLimitModule`, importé après `CapabilityModule`) : une requête sans
>   session a déjà pris son 401, un 403 ne coûte rien. L'IP ne reste qu'en repli, pour une route
>   publique future — lue dans l'en-tête du proxy depuis #781, voir ci-dessous.
> - **`/health` et le tick des rappels ne sont pas comptés** (`NoRateLimit`, qui saute TOUS les
>   compteurs, politique du contrôleur comprise) : un 429 ferait déclarer l'API morte par la sonde,
>   et le tick est déjà fermé par son secret.
> - **Chaque compteur est par acteur, toutes routes confondues** (`actorKey`) : la clé par défaut
>   de la librairie inclut la route, ce qui aurait fait du plafond global 300 par route, et multiplié
>   par quatre la borne d'upload — le coût de stockage qu'elle protège est celui de l'acteur, pas
>   d'une route. Global 300 / min ; upload 40 / min et 200 / h pour les quatre URL ensemble ; envoi
>   de message 30 / min ; les deux invitations (Coach et Entreprise) 30 / h. Les autres e-mails
>   vont à des comptes déjà liés : le plafond global suffit.
> - **Les valeurs sont déduites, pas mesurées** (RL-2) : ≈ 16 requêtes par minute et par onglet de
>   polling ; un débrief part en un lot de 30 médias au plus (20 photos, 10 vidéos), une URL chacun,
>   d'où 40 et non les 20 d'abord proposés, tirés du seul lot de messages (10).
> - **Un refus compte** : la garde passe avant la validation, un corps invalide consomme la borne
>   comme un succès. Sinon un script n'aurait qu'à envoyer n'importe quoi.
> - **Le 429 du limiteur ne part pas chez Sentry** — un script qui insiste en viderait le quota. Il
>   reste dans la ligne de journal. Le 429 du mot de passe faux sur la suppression du compte, lui,
>   part : il dit une tentative.
> - **Les clients traduisent le statut** (`common.rateLimited`), sans lire le corps, et ne relancent
>   pas une lecture refusée (`shouldRetryQuery`) : l'essai consommerait la borne à vider. Seule
>   `createApiErrorMessage` sort de `@cmv/shared` : la version brute tairait le 429. Les écritures
>   le disent ; une LECTURE refusée garde l'erreur de chargement générique (RL-3).
> - **Un 429 écrit par un proxy part chez Sentry**, comme toute réponse que l'API n'a pas écrite
>   (#699) : aucun proxy n'en rend aujourd'hui, et le jour où une règle Cloudflare en produirait,
>   les voir est le but.
> - **Un seul en-tête, le `Retry-After` standard, sur le seul 429** (`RateLimitGuard`). Ceux de la
>   librairie portent le nom du compteur (`Retry-After-upload-minute`, `X-RateLimit-*-global`),
>   qu'aucun client ni proxy ne lit.
> - **Les e2e remettent les compteurs à zéro avant et après chaque cas**
>   (`ResettableThrottlerStorage`) : la suite d'isolation partage ses acteurs, et un athlète y
>   demande bien plus de 40 URL d'upload par minute. Après aussi, parce que le `beforeAll` d'un
>   domaine passe avant le premier `beforeEach`. Chaque cas garde les vraies bornes.

> **Tranché en [#781](https://github.com/Cimavia/cimavia/issues/781)** (2026-11-13 ; la variable
> et l'alignement du limiteur Nest sont des choix de Kylian) :
>
> - **L'IP du client se lit dans un seul en-tête, `CLIENT_IP_HEADER`**, et non dans
>   `x-forwarded-for`. Cloudflare AJOUTE l'IP du client à celui qu'il reçoit : un client qui en
>   envoie un en produit deux, et Better Auth, qui renonce alors à l'IP, le comptait dans un
>   compteur unique par route — `/sign-in` à 3 tentatives par 10 s pour tous ceux dans son cas.
>   Derrière Cloudflare, c'est `cf-connecting-ip`, qu'il écrit lui-même et écrase s'il arrive du
>   client.
> - **Une variable, et non une constante** : l'en-tête tient au proxy devant l'API, et la production
>   n'est pas choisie. **Obligatoire sur un tier déployé** (`envSchema`) : un oubli empêche
>   le démarrage au lieu de remettre le compteur commun. Le compose du NAS la pose **en dur**, à
>   côté de `cloudflared` — elle décrit le trajet de ce fichier, pas un réglage de l'exploitant.
> - **L'en-tête n'est fiable que si l'API n'est joignable QUE par le proxy** : aucun port publié
>   sur le NAS. Une production joignable en direct devra fermer cet accès, ou choisir un autre
>   en-tête, avant de poser la variable.
> - **Le limiteur Nest lit le même en-tête** pour son repli sans acteur (`actorTracker`) :
>   `request.ip` y était l'adresse de `cloudflared`, la même pour tous. Il n'en croit qu'une
>   adresse valide, comme Better Auth : absent, répété ou libre, l'en-tête envoie le client dans
>   `ip:unknown` — jamais sur l'adresse du proxy, que rien ne distingue, ni sur une valeur qu'un
>   client changerait à chaque requête.
> - **`x-forwarded-for` et `forwarded` sont refusés** comme valeur de la variable : ce sont des
>   listes que chaque proxy allonge, le défaut même qu'elle remplace.
> - **Sans la variable** (local, e2e), rien ne change : Better Auth compte `127.0.0.1` en
>   développement et en test, où sa limite est de toute façon éteinte ; Nest compte la connexion.

## Photo de profil ([#117](https://github.com/Cimavia/cimavia/issues/117))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| PP-1 | **L'émetteur entreprise d'une invitation sert encore `coachNames`**, les noms seuls, à côté de `coaches` qui les porte avec leur pastille : un APK d'avant #119, ou un onglet resté ouvert, valide la réponse contre l'ancien schéma, et sans ce champ il refuserait TOUTE la liste des invitations. À retirer (schéma, `organizationIssuer`, fixtures) une fois l'APK suivant installé chez les athlètes de la bêta. L'inverse n'est pas couvert : un APK neuf contre une API d'avant #119 ne trouve pas `coaches` — l'API se promeut avant l'APK, ou avec. | 🟢 | — *(à retirer à la promotion qui suit #119 ; pas d'issue pour un champ à supprimer)* |
| PP-2 | **Une photo lue hors ligne, après l'expiration de son URL signée, s'affiche en initiales** : le cache des requêtes, persisté sur le téléphone, garde l'URL que la fenêtre de `createCacheableDownloadUrl` a signée ; passé ce délai, l'image ne charge plus et `CmvAvatar` retombe sur les initiales (`onError`) jusqu'au prochain chargement en ligne. Repli volontaire : la couleur et les initiales restent justes, et la personne reste reconnaissable. | 🟢 | — *(hors ligne seulement, sans perte d'information)* |

> **Tranché en [#118](https://github.com/Cimavia/cimavia/issues/118) /
> [#119](https://github.com/Cimavia/cimavia/issues/119)** (2026-11-30 ; la couleur nullable, les huit
> teintes, la photo partout et le compte Entreprise sont des choix de Kylian) :
>
> - **La couleur est nullable** (`User.avatarColor`) : `null` veut dire « jamais choisie », et la
>   teinte se tire alors de l'id (`avatarColorOf`, `@cmv/shared`) — stable d'une session à l'autre,
>   sans migration de données pour les comptes existants. Une teinte choisie se garde ; revenir au
>   tirage n'est pas offert, la teinte tirée étant une teinte comme une autre.
> - **Huit teintes, une famille à part** (`decor`) : une pastille distingue deux personnes, elle ne
>   signale rien. Les familles d'état (`success`, `error`…) restent réservées aux états.
> - **Une teinte stockée inconnue retombe sur le tirage** (`avatarColorOf`) : la colonne est un
>   texte, et une teinte retirée du nuancier un jour ne doit pas casser la lecture de tous ceux qui
>   l'avaient choisie. L'écriture, elle, n'accepte que les huit teintes (`PATCH /me/avatar`).
> - **La photo suit le nom, partout où une pastille apparaît** : relations, invitations, messagerie,
>   débriefs, factures, cycles, pages de l'entreprise. Elle est lue avec le nom par
>   `UserDirectoryService.identitiesByIds` (client de base, ids issus de lignes déjà scopées) :
>   quiconque voit un nom voit la pastille qui va avec, rien de plus.
> - **Tout compte a une pastille, Entreprise comprise** (son logo) : `/me/avatar` n'exige aucune
>   capacité, et la cible est toujours l'acteur.
> - **Les listes signent les pastilles sans repli** (tranché en revue de la PR #940) : une ligne
>   qui cite une photo appelle le storage, et un storage non configuré (`S3_*` absentes) fait
>   répondre 503 à toute la liste. Voulu : la signature est un calcul local, qui n'échoue que sur
>   cette configuration — et une photo n'existe que si le storage l'était à l'envoi. Rendre
>   `imageUrl: null` ferait dire à `null` deux choses, « pas de photo » et « storage absent »
>   (règle dure n°5), et masquerait une instance mal configurée. Les pièces jointes de la messagerie
>   en dépendaient déjà.
> - **Deux gestes concurrents du même compte ne s'écrasent pas** : la photo s'écrit sous celle
>   qui a été LUE (`updateMany` filtré sur `avatarPath`). Le geste devancé — un retrait au
>   téléphone pendant un envoi au web — répond 409, et la photo qu'il venait d'envoyer part à la
>   purge : rien ne la cite.
> - **Une seule porte d'écriture** : `/me/avatar`. Le champ `image` de Better Auth est vidé à
>   l'inscription et refusé sur `/update-user` — sinon n'importe quelle URL, hors de notre storage,
>   s'afficherait chez les autres.
> - **URL signée stable par fenêtre** (`createCacheableDownloadUrl`) : la messagerie rafraîchie en
>   boucle rend la même URL, que le navigateur et le téléphone gardent en cache. Réservée aux objets
>   immuables sous leur clé — une photo remplacée prend une clé neuve, l'ancienne part à la purge.
> - **Le client cadre et réduit** : carré central (`avatarCropOf`), 512 px au plus, en JPEG — sauf
>   une image qui peut être transparente (PNG, WebP, GIF), gardée en PNG : le logo d'une entreprise
>   aurait sinon un fond noir (`avatarEncodingOf`). Le storage ne relit que le type et le poids
>   (2 Mo au plus) ; la dimension reste une cible, pas une borne vérifiée — l'API ne voit jamais le
>   binaire. Le nom envoyé est neutre (`photo.jpg`, `photo.png`) : celui d'origine dirait parfois
>   plus qu'on ne croit.
> - **Le nuancier ne s'offre que sans photo** : la couleur ne se voit qu'aux initiales.
> - **Un athlète parti (#256) n'a plus de pastille** sur les factures qui gardent son nom figé
>   (`athleteAvatar: null`) : plus de visage ni de couleur à prêter à qui n'existe plus.
> - **Sa propre pastille ne rafraîchit que l'écran Compte** : les listes où l'on apparaît sont celles
>   des AUTRES, qui la relisent à leur prochain chargement.
