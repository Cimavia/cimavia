import { DocumentType, type ExerciseDocumentDto } from "@cmv/shared";
import { Directory, File, Paths } from "expo-file-system";

/**
 * Les documents des cycles diffusés, gardés sur l'appareil pour rester lisibles sans réseau (#95).
 *
 * POURQUOI un magasin de fichiers. Le cache de requêtes conserve le déroulé d'une séance, mais les
 * documents n'y sont que des URLs signées cinq minutes : hors réseau elles ne valent rien, et une
 * URL vieille d'une semaine ressortie du cache persisté ne vaut pas davantage. Seul l'octet posé
 * sur le disque survit aux deux.
 *
 * `Paths.document` et NON `Paths.cache` : l'OS vide le cache sous pression mémoire, ce qu'il ferait
 * précisément quand l'athlète en a besoin — en salle, app rouverte après des jours. Le prix assumé
 * est que ces fichiers entrent dans la sauvegarde iCloud de l'appareil.
 *
 * Rangement `<planId>/<documentId>.<ext>` : la purge d'un cycle est alors la suppression d'un
 * répertoire, sans index à tenir à jour — donc sans index à désynchroniser.
 *
 * Tout y est défensif : un magasin de documents est un CONFORT. Un disque plein, un répertoire
 * disparu ou un téléchargement refusé doivent dégrader la lecture vers l'URL signée, jamais faire
 * tomber l'écran.
 */

/**
 * La racine porte une version (#947). Avant elle, un téléchargement coupé laissait sous son nom
 * FINAL un fichier tronqué, que rien ne distingue d'un fichier entier : le téléchargement sûr ne
 * protège que les fichiers à venir. Changer de racine abandonne d'un coup tout ce qu'une version
 * précédente a écrit — chaque document redescend une fois, par le chemin sûr, à la première passe
 * en ligne — et les purges effacent l'ancienne.
 */
const ROOT_DIRECTORY_NAME = "plan-documents-v2";
const LEGACY_ROOT_DIRECTORY_NAMES = ["plan-documents"] as const;

/**
 * L'ÉPOQUE du magasin : incrémentée à chaque purge totale, donc à chaque changement de compte.
 *
 * Une passe de téléchargement dure — quarante séances tirées l'une après l'autre — et rien
 * n'empêchait l'athlète de se déconnecter au milieu. Elle continuait alors sur sa lancée, écrivant
 * les séances du compte QUITTÉ dans un cache que `resetAccountData` venait de vider, et des
 * fichiers dans un magasin qu'il venait d'effacer. C'est la fuite entre comptes que le journal
 * décrit déjà pour le cache de requêtes, réintroduite par la porte de derrière. Comparer l'époque
 * la referme sans que la passe ait à connaître l'authentification.
 */
let generation = 0;

export function storeGeneration(): number {
  return generation;
}

// Bornée et filtrée : `fileName` vient du coach, et sert ici à composer un chemin.
const EXTENSION_PATTERN = /^[a-z0-9]{1,8}$/;

/**
 * Le suffixe d'un document EN COURS de téléchargement (#947). Sur Android, `downloadFileAsync`
 * écrit au fil de l'eau dans la destination qu'on lui donne : un réseau coupé en route, ou l'app
 * tuée, y laissait un fichier tronqué que chaque passe suivante croyait entier. Le téléchargement
 * vise donc `<nom>.~part`, déplacé au nom final une fois complet : le nom final n'existe que pour
 * un fichier entier, et un temporaire ne compte jamais comme présent.
 *
 * Le tilde le rend impossible à confondre avec une extension reprise du coach : `extensionOf` n'en
 * rend que d'alphanumériques, et un document « notes.part » reste un document.
 */
const PARTIAL_SUFFIX = ".~part";

/**
 * Les téléchargements en vol, par époque et chemin final. Deux appels pour le même document — une
 * passe relancée par un écran remonté pendant que la précédente tourne encore — ne lancent qu'un
 * téléchargement : deux écritures sur le même temporaire en laisseraient un mélange, que le
 * déplacement baptiserait entier. L'époque dans la clé : le compte suivant ne reprend pas le
 * téléchargement du compte quitté.
 */
const inFlight = new Map<string, Promise<boolean>>();

function rootDirectory(): Directory {
  return new Directory(Paths.document, ROOT_DIRECTORY_NAME);
}

function planDirectory(planId: string): Directory {
  return new Directory(rootDirectory(), planId);
}

/**
 * L'extension est reprise du nom d'origine : sans elle, l'application tierce à qui on tend le PDF
 * n'a plus que le type MIME pour deviner ce qu'elle ouvre, et certaines s'y refusent. Reprise par
 * le fichier joint d'un message (#771), pour la même raison.
 */
export function extensionOf(fileName: string | null): string {
  const candidate = fileName?.split(".").pop()?.toLowerCase();
  if (candidate == null || candidate === fileName?.toLowerCase()) return "";
  return EXTENSION_PATTERN.test(candidate) ? `.${candidate}` : "";
}

function documentName(document: ExerciseDocumentDto): string {
  return `${document.id}${extensionOf(document.fileName)}`;
}

function documentFile(planId: string, document: ExerciseDocumentDto): File {
  return new File(planDirectory(planId), documentName(document));
}

/** Un lien externe n'a pas d'octets à nous : il s'ouvre chez son hôte, réseau ou pas. */
function isDownloadable(document: ExerciseDocumentDto): boolean {
  return document.type === DocumentType.FILE;
}

/**
 * Le fichier local d'un document, ou `null` s'il n'est pas sur l'appareil.
 *
 * `null` dit « pas ici », jamais « pas de document » : l'appelant retombe sur l'URL signée quand
 * il a du réseau, et n'annonce l'indisponibilité que lorsqu'il n'en a pas.
 */
export function localDocumentUri(planId: string, document: ExerciseDocumentDto): string | null {
  if (!isDownloadable(document)) return null;
  try {
    const file = documentFile(planId, document);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

/**
 * Descend un document s'il n'est pas déjà là. Rend `true` quand le fichier est présent à la
 * sortie — qu'on vienne de le tirer ou qu'il y fût déjà.
 *
 * L'URL signée expire en cinq minutes : elle doit être FRAÎCHE à l'appel, ce dont l'orchestrateur
 * répond en la lisant juste avant.
 */
export function cacheDocument(planId: string, document: ExerciseDocumentDto): Promise<boolean> {
  if (!isDownloadable(document)) return Promise.resolve(false);

  const key = flightKey(planId, documentName(document));
  const current = inFlight.get(key);
  if (current != null) return current;

  const pending = download(planId, document).finally(() => {
    if (inFlight.get(key) === pending) inFlight.delete(key);
  });
  inFlight.set(key, pending);
  return pending;
}

function flightKey(planId: string, name: string): string {
  return `${generation}:${planId}/${name}`;
}

async function download(planId: string, document: ExerciseDocumentDto): Promise<boolean> {
  const started = generation;
  let partial: File | null = null;
  let target: File | null = null;
  try {
    const directory = planDirectory(planId);
    const name = documentName(document);
    target = new File(directory, name);
    if (target.exists) return true;

    if (!directory.exists) directory.create({ intermediates: true, idempotent: true });

    // `idempotent` : un temporaire laissé par une app tuée est écrasé, pas un motif d'échec.
    partial = new File(directory, `${name}${PARTIAL_SUFFIX}`);
    await File.downloadFileAsync(document.url, partial, { idempotent: true });
    // Le compte a changé pendant le téléchargement : ce fichier est celui du compte QUITTÉ.
    if (generation !== started) {
      discard(partial);
      return false;
    }
    // `move` et non `rename` : sur Android, `rename` COPIE puis efface sous l'API 26, et une app
    // tuée pendant la copie laisserait le fichier tronqué sous son nom final. `move` tente d'abord
    // un `renameTo`, atomique dans un même répertoire à toute version — comme `moveItem` sur iOS.
    await partial.move(target);
    return true;
  } catch {
    // Réseau coupé en route, disque plein, 403 sur une signature périmée : on réessaiera à la
    // passe suivante. Rien à dire à l'athlète ici — c'est la LECTURE qui saura si ça manque. Le
    // morceau déjà écrit ne sert à rien : il repart tout de suite plutôt qu'à la passe suivante.
    if (partial != null) discard(partial);
    return target != null && isPresent(target);
  }
}

/** Le déplacement refuse d'écraser : un fichier final apparu entre-temps reste un document présent. */
function isPresent(file: File): boolean {
  try {
    return file.exists;
  } catch {
    return false;
  }
}

function discard(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // Le prochain essai du même document l'écrase (`idempotent`).
  }
}

/**
 * Ne garde que les cycles listés et supprime les autres — et, dans ceux qui restent, que les
 * fichiers ENTIERS.
 *
 * Une seule opération pour deux bornes de purge : un cycle terminé sort des cycles visibles, une
 * relation rompue les fait tous sortir. Exprimer ce qui RESTE plutôt que ce qui part évite d'avoir
 * à énumérer les causes de disparition — celle qu'on oublierait laisserait des fichiers à vie.
 *
 * Les temporaires partent avec (#947) : une app tuée en plein téléchargement en laisse un, que seul
 * un nouvel essai du même document écraserait — jamais, si le coach l'a retiré entre-temps. Ceux
 * d'un téléchargement EN VOL restent : une passe relancée pendant que la précédente tourne encore
 * lui retirerait le fichier qu'elle écrit.
 */
export function purgePlansExcept(keptPlanIds: readonly string[]): void {
  discardLegacyRoots();
  try {
    const root = rootDirectory();
    if (!root.exists) return;

    const kept = new Set(keptPlanIds);
    for (const entry of root.list()) {
      const planId = entry.uri.replace(/\/$/, "").split("/").pop();
      if (planId == null) continue;
      if (!kept.has(planId)) entry.delete();
      else if (entry instanceof Directory) discardPartials(planId, entry);
    }
  } catch {
    // Purge ratée = de l'espace disque en trop, pas une donnée fausse. La passe suivante reprendra.
  }
}

/**
 * Les racines d'une version précédente du magasin, dont aucun fichier n'est plus lu. Chacune à
 * part : celle qui résiste ne doit pas garder les suivantes.
 */
function discardLegacyRoots(): void {
  for (const name of LEGACY_ROOT_DIRECTORY_NAMES) {
    try {
      const legacy = new Directory(Paths.document, name);
      if (legacy.exists) legacy.delete();
    } catch {
      // De l'espace disque en trop, jamais un document faux : la passe suivante reprendra.
    }
  }
}

/**
 * Les temporaires orphelins d'un cycle gardé. Un échec ici ne doit pas arrêter la purge des cycles
 * listés après lui : il ne coûte qu'un temporaire, eux coûtent des documents entiers.
 */
function discardPartials(planId: string, directory: Directory): void {
  try {
    for (const entry of directory.list()) {
      const name = entry.uri.split("/").pop() ?? "";
      if (!(entry instanceof File) || !name.endsWith(PARTIAL_SUFFIX)) continue;
      if (!inFlight.has(flightKey(planId, name.slice(0, -PARTIAL_SUFFIX.length)))) discard(entry);
    }
  } catch {
    // Le répertoire ne se liste pas : la passe suivante reprendra.
  }
}

/**
 * Efface tout le magasin — appelé au changement de compte.
 *
 * Le raisonnement est celui de `resetQueryCache`, appliqué à des octets plutôt qu'à du JSON :
 * laisser les PDF du coach précédent sur l'appareil du compte suivant serait la même fuite, en
 * plus lisible.
 */
export function purgeAllDocuments(): void {
  // AVANT la suppression : ce qui compte est qu'aucune passe en vol ne se croie plus légitime,
  // même si l'effacement lui-même échoue.
  generation += 1;
  discardLegacyRoots();
  try {
    const root = rootDirectory();
    if (root.exists) root.delete();
  } catch {
    // Idem : rien à rattraper ici, et rien qui vaille de faire échouer une déconnexion.
  }
}
