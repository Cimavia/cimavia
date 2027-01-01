# Priorités du backlog

Repriorisation du 2026-12-01 (skill `prioriser`) : les issues fermées sont retirées, les
priorités revues sur le fond, et les manques trouvés ont reçu une issue (#942 → #954).

- **Prio** : le label `prio:` de l'issue sur GitHub — 🔴 `urgent` · 🟠 `high` · 🟡 `med` · ⚪ `low`.
- **Fermée** : ✅ quand l'issue est fermée — cochée dans la PR qui la livre (skill `feature`, §7).
- Les épics conteneurs (#68, #69, #70, #71, #100, #114, #412) n'y figurent pas : leur priorité
  est celle de leur enfant ouvert le plus prioritaire.

## Sécurité

| Issue | Nom | Prio | Fermée |
|---|---|---|---|
| #816 | La CSP du web n'est qu'observée : elle signale les violations sans en bloquer aucune | 🟠 | ✅ |
| #924 | La durée de « mot de passe oublié » révèle si le compte existe | 🟡 | ✅ |
| #81 | Inspection serveur des durées (ffprobe) | ⚪ | |

## Conformité et données personnelles

| Issue | Nom | Prio | Fermée |
|---|---|---|---|
| #942 | Les pages légales publient « prenom nom » et « adresse postale » à la place de l'éditeur | 🔴 | |
| #259 | Cadrage : les données imposent-elles un hébergeur HDS ? | 🔴 | ✅ |
| #943 | L'e-mail d'invitation ne renvoie pas à la politique de confidentialité | 🟠 | ✅ |
| #783 | Cadrage : quelles données personnelles partent chez Sentry, Axiom, Scaleway, Expo et Cloudflare ? | 🟡 | |
| #944 | Invitations expirées, comptes jamais confirmés et sessions expirées restent en base | 🟡 | ✅ |

## Bugs

| Issue | Nom | Prio | Fermée |
|---|---|---|---|
| #922 | Débrief : un texte de réponse qui ne part pas ne dit rien | 🟡 | ✅ |
| #921 | Débrief : hors ligne et sans cache, l'écran reste sur un spinner | 🟡 | ✅ |
| #945 | Le thème de navigation du mobile est ignoré : `ThemeProvider` vient de `@react-navigation/native` | 🟡 | ✅ |
| #946 | Le rappel « le cycle se termine » garde l'ancienne fin d'un cycle reporté | 🟡 | ✅ |
| #947 | Un document hors ligne coupé en plein téléchargement est cru présent | 🟡 | ✅ |
| #948 | Hors ligne, un envoi mobile se met en pause sans rien dire | 🟡 | ✅ |
| #930 | « Dupliquer en variante » refusé en 400 près de la borne du titre | ⚪ | ✅ |
| #891 | Les push Android tombent dans le canal anglais « Miscellaneous » | ⚪ | ✅ |

## Performance et scalabilité

| Issue | Nom | Prio | Fermée |
|---|---|---|---|
| #80 | Compression vidéo 720p sur le mobile avant envoi | 🟠 | ✅ |
| #139 | Endpoint d'agrégat du dashboard coach | ⚪ | |
| #140 | Pagination du tableau de suivi | ⚪ | |
| #79 | Exercices et séances : `?page` / `?limit` | ⚪ | |
| #78 | Notifications : pagination par curseur | ⚪ | |
| #86 | Alléger l'image API | ⚪ | |

## Fiabilité, exploitation et livraison

| Issue | Nom | Prio | Fermée |
|---|---|---|---|
| #779 | La copie hors du NAS est manuelle : une panne du NAS perd tout depuis la dernière | 🔴 | |
| #784 | Personne n'est prévenu quand l'API ou le stockage de preview tombe | 🟠 | |
| #255 | Le profil EAS production n'a pas d'URL d'API | ⚪ | |
| #418 | La promotion ne sait viser que preview | ⚪ | |
| #84 | Migrations Prisma dans une étape de déploiement dédiée | ⚪ | |
| #411 | Terraform pour Cloudflare et Scaleway | ⚪ | |
| #248 | Release Sentry du mobile | ⚪ | |
| #99 | Relire les receipts Expo | ⚪ | |
| #289 | Cadence des releases | ⚪ | |

## Fonctionnalités

| Issue | Nom | Prio | Fermée |
|---|---|---|---|
| #565 | Copier le texte d'un message sur téléphone | 🟡 | |
| #3 | Rôle admin et back-office | 🟡 | |
| #2 | Feedback in-app | ⚪ | |
| #725 | Enregistrer le temps et le score d'un bloc | ⚪ | |
| #936 | Anglais : les refus de l'API dans la langue de la requête | ⚪ | ✅ |
| #938 | Anglais : documents légaux | ⚪ | ✅ |
| #950 | Anglais : les durées d'entraînement s'écrivent à la française | ⚪ | ✅ |
| #951 | Anglais : l'e-mail d'invitation part toujours en français | ⚪ | ✅ |
| #203 | Cadrage : archiver un cycle terminé | ⚪ | |
| #223 | Cadrage : relancer sur une facture en retard | ⚪ | |
| #149 | Export Google Calendar | ⚪ | |
| #150 | Cadrage : outil de facturation externe | ⚪ | |
| #94 | Durée de séance | ⚪ | |
| #98 | Grouper les ajustements d'un même cycle | ⚪ | ✅ |
| #155 | Miniature vidéo dans la messagerie | ⚪ | ✅ |

## Qualité et outillage

| Issue | Nom | Prio | Fermée |
|---|---|---|---|
| #815 | 91 % des mutants de la tenancy rejouent toute la suite | 🟠 | ✅ |
| #851 | Passer à TypeScript 7 | ⚪ | |
| #852 | Passer à Tailwind 4, web et mobile | ⚪ | |
| #952 | `check:bundle` ne surveille que le mobile | ⚪ | ✅ |
| #953 | L'e2e « L'entreprise invite des athlètes » dépend de l'ordre des créations | ⚪ | ✅ |
| #954 | `description` survit à côté d'`instructions` (contract d'EX-1) | ⚪ | ✅ |

## Accessibilité et lisibilité

| Issue | Nom | Prio | Fermée |
|---|---|---|---|
| #949 | Le texte d'un média dans une bulle à soi échoue le contraste AA | 🟡 | ✅ |
| #931 | Le panneau latéral ne retient pas le focus | 🟡 | ✅ |
| #896 | Les Pressable de feature du mobile n'annoncent pas leur rôle | ⚪ | ✅ |
| #1 | Thème clair | ⚪ | |

## Notes

- **#779 et #942** ne demandent pas de code : Hyper Backup vers une copie hors site, et
  l'identité de l'éditeur. C'est à Kylian de les faire.
- **#80** est monté après l'enquête de #809 : les vidéos brutes de la caméra font 62 à 69 Mbit/s,
  ce qu'une 5G réelle ne tient pas.
- **#255 et #418** sont descendus : depuis #287, un build `production` sans URL échoue au lieu
  de produire un binaire cassé, et #418 attendait #259, tranchée sans HDS.
- **#81** attend #962 : une inspection serveur n'a de sens qu'avec le pipeline de transcodage, que
  #80 n'a pas posé — la compression s'y fait sur le mobile.
