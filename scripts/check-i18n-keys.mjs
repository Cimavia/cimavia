#!/usr/bin/env node
/**
 * Vérifie les clés i18n contre les catalogues (#115).
 *
 * POURQUOI ce script existe : une clé écrite en dur est vue par TypeScript et par i18next. Une clé
 * ASSEMBLÉE ne l'est par personne.
 *
 *     t(`reminder.toast.${reminder.status}`)
 *
 * Renommer `reminder.toast.DONE`, ou ajouter une valeur à `ReminderStatus` sans clé correspondante :
 * typecheck vert, tests verts, lint vert — et l'UI affiche `reminder.toast.ARCHIVED` en clair, en
 * production. Ce script est le seul filet sous cette famille de bugs.
 *
 * CE QU'IL VÉRIFIE
 *   A. Clés littérales — `t("a.b")`, `labelKey: "a.b"`, `toast.onSuccess("a.b")`, `i18nKey="a.b"`, et les tables
 *      partagées `const X_KEY = { … }` de @cmv/shared.
 *   B. Préfixes dynamiques — t(`a.b.${x}`) : le nœud `a.b` doit exister et porter des enfants.
 *   C. Motifs à trou — t(`a.b.${x}.title`) : CHAQUE enfant de `a.b` doit porter `title`.
 *   D. Suffixes sur préfixe variable — t(`${labelPrefix}.remove`) : le suffixe doit exister sous
 *      chaque valeur littérale affectée à cette variable (elles sont passées en dur, cf.
 *      `SessionBuilder` / `ScheduledSessionPanel`).
 *   E. Clés mortes — présentes au catalogue, mentionnées nulle part (non bloquant sans `--strict`).
 *   F. Registre — aucun vouvoiement, ni au catalogue français ni dans les chaînes de l'API.
 *   G. Traduction — `en.json` porte chaque clé de `fr.json` et rien de plus, avec les mêmes
 *      variables et balises, et un pluriel complet partout où le français en a un (#87).
 *
 * CE QU'IL NE PEUT PAS VÉRIFIER : les valeurs derrière `${x}` en B, qui viennent d'un enum au
 * runtime. B garantit que le nœud parent existe ; C et D vont plus loin quand la forme le permet.
 * Les préfixes dynamiques sont donc listés en fin de rapport, pour relecture humaine.
 *
 * Chaque app a son catalogue ; `packages/shared` est analysé avec LES DEUX, puisque ses tables
 * (`NOTIFICATION_LABEL_KEY`…) sont rendues par les deux clients.
 *
 * Usage : `pnpm check:i18n` — ajouter `--strict` pour que les clés mortes fassent échouer aussi.
 */

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SHARED = "packages/shared/src";

const TARGETS = [
  {
    app: "web",
    catalog: "apps/web/src/shared/locale/fr.json",
    translation: "apps/web/src/shared/locale/en.json",
    sources: ["apps/web/src", SHARED],
  },
  {
    app: "mobile",
    catalog: "apps/mobile/shared/locale/fr.json",
    translation: "apps/mobile/shared/locale/en.json",
    sources: ["apps/mobile/app", "apps/mobile/feature", "apps/mobile/shared", SHARED],
  },
];

// i18next résout `key_other` depuis `key` : ces variantes ne sont jamais citées par le code, et ne
// sont pas mortes pour autant.
const PLURAL_SUFFIXES = ["_zero", "_one", "_two", "_few", "_many", "_other"];

// Une chaîne qui a la FORME d'une clé. Ne dit pas que c'en est une — cf. l'asymétrie ci-dessous.
const KEY_SHAPE = /^[a-z]\w*(?:\.\w+)+$/;
const QUOTED = /["'`]([\w.]+)["'`]/g;
const TEMPLATE = /`([^`]*)`/g;

// ── Extraction ───────────────────────────────────────────────────────────────

// En Node plutôt que par `find` : pas de shell, donc pas de commande assemblée à relire (#400).
// Trié, pour que le rapport ne dépende pas de l'ordre du disque.
function listFiles(dir, keep) {
  return readdirSync(resolve(ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && keep(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
}

function sourceFiles(dirs) {
  return dirs.flatMap((dir) =>
    listFiles(dir, (name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)),
  );
}

// Toute chaîne en forme de clé, où qu'elle soit. Sert UNIQUEMENT au contrôle E.
function collectMentions(src, mentioned) {
  for (const [, value] of src.matchAll(QUOTED)) {
    if (KEY_SHAPE.test(value)) mentioned.add(value);
  }
}

/**
 * Clés lues à une position qui ne laisse aucun doute : argument direct de `t()`, champ `*Key`,
 * argument de toast, valeur d'une table `X_KEY` / `X_BADGE` partagée. Une clé absente du catalogue
 * y est une ERREUR.
 */
function collectLiterals(src, literals) {
  const add = (value) => {
    if (KEY_SHAPE.test(value)) literals.add(value);
  };
  for (const [, v] of src.matchAll(/\bt\(\s*"([\w.]+)"/g)) add(v);
  for (const [, v] of src.matchAll(/\b\w*[Kk]ey\s*:\s*"([\w.]+)"/g)) add(v);
  for (const [, v] of src.matchAll(/\bon(?:Success|Info)\(\s*"([\w.]+)"/g)) add(v);
  // `<Trans i18nKey="…">` (#778) : la phrase qui porte des liens. Attribut JSX, d'où `=` et non `:`.
  for (const [, v] of src.matchAll(/\bi18nKey="([\w.]+)"/g)) add(v);
  for (const [, body] of src.matchAll(/const\s+[A-Z0-9_]*(?:KEY|BADGE)\s*=\s*\{([\s\S]*?)\n\}/g)) {
    for (const [, v] of body.matchAll(/"([\w.]+)"/g)) add(v);
  }
}

const PREFIX_NAME = /[Pp]refix$/;

/**
 * Les valeurs attendues derrière un trou, DÉCLARÉES à côté de leur usage :
 *
 *     // i18n-values reminder.toast: ReminderStatus, created
 *     toast.onSuccess(`reminder.toast.${reminder.status}`)
 *
 * Sans elles, ce script ne vérifiait que l'existence du NŒUD parent — et laissait donc passer
 * exactement le bug qu'il existe pour attraper : renommer `reminder.toast.DONE` en `ARCHIVED` garde
 * un nœud à quatre enfants, et rien ne bronchait.
 *
 * Chaque terme est soit un enum (`export const X = {…} as const`, résolu par le registre), soit une
 * valeur littérale — `messages.preview` n'accepte que trois des quatre `MessageType`, un message
 * TEXTE portant son propre aperçu.
 *
 * Déclarer plutôt que deviner : inférer l'enum depuis `${reminder.status}` demanderait le typage
 * complet, et une heuristique se tromperait en silence — soit le défaut qu'on corrige ici.
 */
const ANNOTATION = /i18n-values\s+([\w.]+)\s*:\s*([^\n*]+)/g;

/**
 * `export const X = { A: "A" } as const` et `const Y = ["a", "b"] as const` : les deux formes qui
 * portent un ensemble de valeurs dans ce dépôt.
 *
 * ⚠️ `[^;]` et non `[\s\S]` dans le corps, et c'est un CORRECTIF (#172) : le quantificateur
 * paresseux traversait les instructions. Une déclaration ordinaire — `const others = [second,
 * ...rest];` — ouvrait un match qui courait jusqu'au prochain `as const` du fichier, enregistrait
 * l'énumération suivante sous le nom de la variable, et faisait DISPARAÎTRE la vraie. Symptôme
 * observé : `plan.stateFilter.PLAN_ROW_FILTERS` déclarée absente, à des dizaines de lignes de la
 * cause, alors que `PLAN_ROW_FILTERS` était bien exportée.
 *
 * Un point-virgule termine une instruction et ne peut pas apparaître à l'intérieur d'un littéral de
 * tableau ou d'objet : l'interdire borne le match à la déclaration en cours. Ce n'est pas un
 * analyseur syntaxique — il en faudrait un pour être exact —, mais c'est la borne qui manquait.
 */
const CONST_ENUM = /(?:export\s+)?const\s+(\w+)\s*=\s*([{[])([^;]*?)[}\]]\s*as const/g;

// Les littéraux affectés à une variable de préfixe (`labelPrefix="library.session"`), qui rendent
// le contrôle D possible : sans eux, `${labelPrefix}` serait indéchiffrable.
function collectPrefixLiterals(src, prefixLiterals) {
  for (const [, name, value] of src.matchAll(/(\w+)\s*=\s*"([\w.]+)"/g)) {
    if (!PREFIX_NAME.test(name) || !KEY_SHAPE.test(value)) continue;
    if (!prefixLiterals.has(name)) prefixLiterals.set(name, new Set());
    prefixLiterals.get(name).add(value);
  }
}

/**
 * À quelle forme de clé ce gabarit correspond-il, s'il en est une ? Le tri se fait sur la FORME,
 * pas sur l'appelant — un gabarit d'URL ou de classe CSS ne ressemble pas à une clé.
 */
function classifyTemplate(template) {
  if (!template.includes("${")) return null;

  const head = template.slice(0, template.indexOf("${"));
  const suffix = template.slice(template.lastIndexOf("}") + 1).replace(/^\./, "");
  if (!/^[\w.]*$/.test(suffix)) return null;

  if (head === "") {
    // `${var}.suffix` — seule une variable NOMMÉE « …Prefix » est retenue : sinon `${count}px`
    // passerait pour une clé.
    const name = /^\$\{\s*(\w+)\s*\}/.exec(template)?.[1];
    if (name == null || suffix === "" || !PREFIX_NAME.test(name)) return null;
    return { kind: "variable", name, suffix };
  }

  if (!/^[a-z]\w*(?:\.\w+)*\.$/.test(head)) return null;
  return { kind: "prefix", name: head.slice(0, -1), suffix };
}

/**
 * On lit TOUS les gabarits, pas seulement ceux passés à `t()` :
 * ``toast.onSuccess(`reminder.toast.${status}`)`` en est un, et c'est précisément celui qui cassait
 * en silence.
 */
function collectTemplates(src, dynamicPrefixes, variablePrefixes) {
  for (const [, template] of src.matchAll(TEMPLATE)) {
    const found = classifyTemplate(template);
    if (found == null) continue;

    const into = found.kind === "variable" ? variablePrefixes : dynamicPrefixes;
    if (!into.has(found.name)) into.set(found.name, new Set());
    if (found.suffix !== "") into.get(found.name).add(found.suffix);
  }
}

/**
 * Deux niveaux de certitude, et c'est délibéré : strict pour ACCUSER (`literals`), permissif pour
 * DISCULPER (`mentioned`). L'inverse produirait soit des faux positifs bloquants, soit un contrôle
 * qui ne trouve rien. `mentioned` rattrape les chemins que ce script ne sait pas lire — ternaire
 * (`isEditing ? "a.submitEdit" : "a.submitCreate"`), helper local (`done("a.b")`), clé portée par
 * une erreur (`new MediaRejectedError("messages.media.imageTooBig")`).
 */
// Registre des ensembles de valeurs : `nom → {valeurs}`.
function collectEnums(src, enums) {
  for (const [, name, , body] of src.matchAll(CONST_ENUM)) {
    const values = [...body.matchAll(/"([^"]+)"/g)].map(([, value]) => value);
    // Un objet porte des VALEURS (`A: "A"`), un tableau des éléments : dans les deux cas ce sont
    // les chaînes entre guillemets, les clés d'objet du dépôt n'en portant pas.
    // Objet (`A: "A"`) comme tableau (`["a"]`) : ce sont les chaînes entre guillemets dans les deux
    // cas — les clés d'objet du dépôt n'en portent pas.
    // Union plutôt qu'écrasement si deux fichiers déclarent le même nom : une union peut exiger une
    // clé de trop (erreur VISIBLE), un écrasement en oublierait une en silence.
    if (values.length === 0) continue;
    const known = enums.get(name) ?? new Set();
    for (const value of values) known.add(value);
    enums.set(name, known);
  }
}

function collectAnnotations(src, annotations) {
  for (const [, prefix, list] of src.matchAll(ANNOTATION)) {
    const terms = list
      .split(",")
      .map((term) => term.trim())
      .filter(Boolean);
    if (terms.length > 0) annotations.set(prefix, terms);
  }
}

function extract(files) {
  const literals = new Set();
  const mentioned = new Set();
  const dynamicPrefixes = new Map();
  const variablePrefixes = new Map();
  const prefixLiterals = new Map();
  const enums = new Map();
  const annotations = new Map();

  for (const file of files) {
    const src = readFileSync(file, "utf8");
    collectMentions(src, mentioned);
    collectLiterals(src, literals);
    collectPrefixLiterals(src, prefixLiterals);
    collectTemplates(src, dynamicPrefixes, variablePrefixes);
    collectEnums(src, enums);
    collectAnnotations(src, annotations);
  }

  return {
    literals,
    mentioned,
    dynamicPrefixes,
    variablePrefixes,
    prefixLiterals,
    enums,
    annotations,
  };
}

// Un terme d'annotation est soit un enum du registre, soit une valeur littérale.
function resolveExpected(terms, enums) {
  const values = new Set();
  for (const term of terms) {
    const fromEnum = enums.get(term);
    if (fromEnum == null) values.add(term);
    else for (const value of fromEnum) values.add(value);
  }
  return values;
}

// ── Catalogue ────────────────────────────────────────────────────────────────

function nodeAt(catalog, key) {
  return key.split(".").reduce((node, part) => (node == null ? undefined : node[part]), catalog);
}

function isLeaf(catalog, key) {
  return typeof nodeAt(catalog, key) === "string";
}

function leafKeys(node, prefix = "") {
  if (typeof node === "string") return [prefix];
  return Object.entries(node).flatMap(([part, child]) =>
    leafKeys(child, prefix === "" ? part : `${prefix}.${part}`),
  );
}

// ── Registre (contrôle F) ────────────────────────────────────────────────────

/**
 * Le produit TUTOIE son lecteur — les deux plateformes, les deux rôles, e-mails et push compris
 * (`architecture-choice.md` §10, tranché en #124). Ce contrôle refuse le vouvoiement AVANT qu'il
 * n'entre au catalogue.
 *
 * POURQUOI un contrôle plutôt qu'une ligne de doc : la dérive s'était déjà produite deux fois — le
 * catalogue web en entier, puis le bloc `account.capabilities` ajouté vouvoyé AUX DEUX catalogues
 * APRÈS que #124 l'ait diagnostiquée. Une convention que rien n'applique n'est pas une convention.
 *
 * DEUX MOTIFS, parce que le pronom ne suffit pas : « Saisissez votre e-mail » vouvoie par le
 * pronom, « Réessayez » par le seul impératif. Trois des chaînes trouvées en #124 n'avaient aucun
 * pronom — aucun grep manuel ne les avait sorties, celui-ci les a trouvées du premier coup.
 *
 * PÉRIMÈTRE : les catalogues FRANÇAIS des deux apps, et les chaînes littérales d'`apps/api/src`
 * (refus d'exception rendus tels quels par `apiErrorMessage`, catalogue e-mail, libellés de push).
 * Le jour où `en.json` arrive (#87) il ne doit PAS passer ici : le contrôle est branché sur les
 * seuls catalogues `fr.json`.
 */
const VOUVOIEMENT = /(?<!\p{L})(?:vous|votre|vos|vôtres?|veuillez)(?!\p{L})/giu;
const IMPERATIF = /(?<!\p{L})\p{L}+ez(?!\p{L})/giu;

// Les mots en -ez qui ne sont pas des verbes. À compléter, jamais à contourner.
const NON_VERBES = new Set(["assez", "chez", "nez", "rez"]);

/**
 * Les clés où « vous » n'est pas un vouvoiement adressé au lecteur. `messages.previewSelf` : le
 * préfixe « Vous : » de l'aperçu d'un fil, convention de messagerie que la maquette prévoit
 * (#612) — il nomme l'auteur du message, il ne s'adresse à personne. Une clé s'inscrit ICI plutôt
 * que de faire sauter le contrôle.
 */
const REGISTRE_EXEMPT = new Set(["messages.previewSelf"]);

// Les chaînes littérales d'un source TypeScript : doubles quotes et gabarits — Biome normalise les
// quotes simples, il n'y a rien d'autre à lire. Les commentaires passent au travers, et c'est
// voulu : ils ne s'affichent nulle part.
const LITTERAUX = [/"((?:[^"\\]|\\.)*)"/g, /`((?:[^`\\]|\\.)*)`/g];

// Le mot fautif, ou `null`. Le mot plutôt qu'un booléen : c'est lui qui rend l'erreur actionnable.
function vouvoiement(text) {
  const pronom = text.match(VOUVOIEMENT);
  if (pronom != null) return pronom[0];
  for (const [mot] of text.matchAll(IMPERATIF)) {
    if (!NON_VERBES.has(mot.toLowerCase())) return mot;
  }
  return null;
}

function checkRegistre(catalog) {
  const errors = [];
  for (const key of leafKeys(catalog)) {
    if (REGISTRE_EXEMPT.has(key)) continue;
    const mot = vouvoiement(nodeAt(catalog, key));
    if (mot != null) errors.push(`[F] vouvoiement (« ${mot} ») : ${key}`);
  }
  return errors;
}

function checkApiRegistre() {
  const errors = [];
  const files = listFiles(
    "apps/api/src",
    (name) => name.endsWith(".ts") && !name.endsWith(".spec.ts"),
  );
  // Les messages des schémas partagés s'affichent comme un refus de l'API (#936).
  files.push(join(ROOT, "packages/shared/src/schema-message.ts"));
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    for (const pattern of LITTERAUX) {
      for (const [, value] of src.matchAll(pattern)) {
        const mot = vouvoiement(value);
        if (mot == null) continue;
        errors.push(
          `[F] vouvoiement (« ${mot} ») : ${relative(ROOT, file)} — ${value.slice(0, 70)}`,
        );
      }
    }
  }
  return errors;
}

// ── Traduction (contrôle G) ──────────────────────────────────────────────────

/**
 * `fallbackLng: "fr"` rend une clé oubliée en anglais INVISIBLE : i18next sert le français, sans
 * erreur ni avertissement, et l'écran mélange les deux langues. Aucun test ne le voit — ils
 * tournent en français. Ce contrôle est le seul à lire `en.json`.
 *
 * On compare des FAMILLES et non des clés : une famille est une clé débarrassée de son suffixe de
 * pluriel. L'anglais a le droit de pluraliser une phrase que le français écrit en une forme
 * (« {{count}} à traiter »), et `_zero` n'existe que là où une langue le veut ; exiger les mêmes
 * clés à l'identique refuserait une bonne traduction. Il garde alors la clé NUE en plus : un appel
 * sans `count` la cherche telle quelle, et sans elle `fallbackLng` servirait le français. Le
 * contrôle ne sait pas si chaque appel passe un `count` : il exige la clé nue dès que le français
 * l'a, même quand `_one` suffirait. Plus strict que nécessaire, mais sans coût — le singulier
 * anglais s'écrit sous la clé nue, comme le français, et i18next l'y trouve pour `count: 1`.
 *
 * Les variables (`{{count}}`) et les balises de `<Trans>` (`<terms>`, `<feedbacks/>`) se comparent
 * sur l'union de la famille : une variable perdue s'affiche vide, une balise renommée casse le lien
 * qu'elle portait — dans les deux cas sans erreur.
 */
const JETON = /\{\{\s*(\w+)[^}]*\}\}|<\/?(\w+)\s*\/?>/g;

function familyOf(key) {
  const plural = PLURAL_SUFFIXES.find((suffix) => key.endsWith(suffix));
  return plural == null ? key : key.slice(0, -plural.length);
}

// famille → clés présentes (avec leur suffixe éventuel).
function families(catalog) {
  const out = new Map();
  for (const key of leafKeys(catalog)) {
    const family = familyOf(key);
    if (!out.has(family)) out.set(family, []);
    out.get(family).push(key);
  }
  return out;
}

function tokensOf(catalog, keys) {
  const tokens = new Set();
  for (const key of keys) {
    for (const [, variable, tag] of nodeAt(catalog, key).matchAll(JETON))
      tokens.add(variable ?? tag);
  }
  return tokens;
}

const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
const listed = (set) => [...set].sort((a, b) => a.localeCompare(b)).join(", ") || "∅";

// Le français pluralise : l'anglais doit porter `_other` et une forme singulière (la clé nue, que
// i18next prend pour `_one`, ou `_one` lui-même).
function pluralGap(frKeys, enKeys) {
  if (frKeys.every((key) => familyOf(key) === key)) return null;
  const has = (suffix) => enKeys.some((key) => key.endsWith(suffix));
  if (!has("_other")) return "_other";
  if (!has("_one") && !enKeys.some((key) => familyOf(key) === key)) return "_one";
  return null;
}

// Les formes qu'une famille doit porter en anglais : le pluriel complet, et la clé nue quand le
// français l'a — un appel sans `count` la demande, et i18next ne la déduit pas de `_one`.
function formErrors(family, frKeys, enKeys) {
  const errors = [];
  const gap = pluralGap(frKeys, enKeys);
  if (gap != null) errors.push(`[G] pluriel incomplet : ${family} (il manque ${gap})`);
  if (frKeys.includes(family) && !enKeys.includes(family)) {
    errors.push(
      `[G] clé nue absente : ${family} (l'anglais ne l'a qu'au pluriel : y écrire le singulier)`,
    );
  }
  return errors;
}

function checkTranslation(catalog, translation) {
  const errors = [];
  const fr = families(catalog);
  const en = families(translation);

  for (const [family, frKeys] of fr) {
    const enKeys = en.get(family);
    if (enKeys == null) {
      errors.push(`[G] traduction absente : ${family}`);
      continue;
    }
    for (const key of enKeys) {
      if (nodeAt(translation, key).trim() === "") errors.push(`[G] traduction vide : ${key}`);
    }
    const frTokens = tokensOf(catalog, frKeys);
    const enTokens = tokensOf(translation, enKeys);
    if (!sameSet(frTokens, enTokens)) {
      errors.push(
        `[G] jetons différents : ${family} (fr : ${listed(frTokens)} ; en : ${listed(enTokens)})`,
      );
    }
    errors.push(...formErrors(family, frKeys, enKeys));
  }

  for (const family of en.keys()) {
    if (!fr.has(family)) errors.push(`[G] clé sans source française : ${family}`);
  }
  return errors;
}

// ── Contrôles ────────────────────────────────────────────────────────────────

function checkLiterals(catalog, literals, errors) {
  for (const key of literals) {
    if (!isLeaf(catalog, key)) errors.push(`[A] clé absente : ${key}`);
  }
}

/**
 * Les enfants d'un nœud à trou : les valeurs ANNONCÉES par l'annotation quand il y en a une — c'est
 * elle qui rend le contrôle réel — sinon les enfants présents au catalogue, ce qui ne vérifie plus
 * que la forme des sous-clés.
 */
function expectedChildren(node, prefix, annotations, enums, unverified) {
  const terms = annotations.get(prefix);
  if (terms == null) {
    unverified.push(prefix);
    return Object.keys(node);
  }
  return [...resolveExpected(terms, enums)];
}

// Une valeur attendue derrière le trou : soit une feuille (`a.b.VALEUR`), soit un sous-arbre dont
// on vérifie chaque suffixe (`a.b.VALEUR.title`).
function checkChild(catalog, prefix, child, suffixes, errors, reachable) {
  if (suffixes.size === 0) {
    const key = `${prefix}.${child}`;
    reachable.add(key);
    if (!isLeaf(catalog, key)) errors.push(`[B] clé absente : ${key}`);
    return;
  }
  for (const suffix of suffixes) {
    const key = `${prefix}.${child}.${suffix}`;
    reachable.add(key);
    if (!isLeaf(catalog, key)) errors.push(`[C] clé absente : ${key}`);
  }
}

function checkDynamicPrefixes(catalog, found, errors, reachable, unverified) {
  for (const [prefix, suffixes] of found.dynamicPrefixes) {
    const node = nodeAt(catalog, prefix);
    if (node == null || typeof node !== "object") {
      errors.push(`[B] préfixe dynamique absent : ${prefix}.\${…}`);
      continue;
    }
    const children = expectedChildren(node, prefix, found.annotations, found.enums, unverified);
    for (const child of children) {
      checkChild(catalog, prefix, child, suffixes, errors, reachable);
    }
  }
}

function checkSuffixesUnder(catalog, prefix, suffixes, errors, reachable) {
  for (const suffix of suffixes) {
    const key = `${prefix}.${suffix}`;
    reachable.add(key);
    if (!isLeaf(catalog, key)) errors.push(`[D] clé absente : ${key}`);
  }
}

function checkVariablePrefixes(catalog, variablePrefixes, prefixLiterals, errors, reachable) {
  for (const [name, suffixes] of variablePrefixes) {
    const prefixes = prefixLiterals.get(name);
    if (prefixes == null) {
      errors.push(`[D] préfixe variable non résolu : \${${name}} (aucun littéral trouvé)`);
      continue;
    }
    for (const prefix of prefixes) {
      checkSuffixesUnder(catalog, prefix, suffixes, errors, reachable);
    }
  }
}

function findDeadKeys(catalog, reachable) {
  return leafKeys(catalog).filter((key) => {
    if (reachable.has(key)) return false;
    const plural = PLURAL_SUFFIXES.find((suffix) => key.endsWith(suffix));
    return plural == null || !reachable.has(key.slice(0, -plural.length));
  });
}

const readCatalog = (path) => JSON.parse(readFileSync(resolve(ROOT, path), "utf8"));

function check({ app, catalog: catalogPath, translation, sources }) {
  const catalog = readCatalog(catalogPath);
  const found = extract(sourceFiles(sources));
  const errors = [];
  const reachable = new Set([...found.literals, ...found.mentioned]);

  const unverified = [];

  checkLiterals(catalog, found.literals, errors);
  checkDynamicPrefixes(catalog, found, errors, reachable, unverified);
  checkVariablePrefixes(catalog, found.variablePrefixes, found.prefixLiterals, errors, reachable);

  // Le registre ne concerne que le français : `en.json` (#87) n'a pas de vouvoiement à trouver.
  const registre = catalogPath.endsWith("fr.json") ? checkRegistre(catalog) : [];

  const traduction = checkTranslation(catalog, readCatalog(translation));

  return { app, errors, registre, traduction, dead: findDeadKeys(catalog, reachable), unverified };
}

// ── Rapport ──────────────────────────────────────────────────────────────────

const strict = process.argv.includes("--strict");
let failed = false;

for (const target of TARGETS) {
  const { app, errors, registre, traduction, dead, unverified } = check(target);
  console.log(`\n=== ${app} ===`);

  if (errors.length === 0) {
    console.log("clés référencées : toutes présentes ✅");
  } else {
    failed = true;
    for (const error of errors) console.log(`❌ ${error}`);
  }

  if (registre.length === 0) {
    console.log("registre : tutoiement partout ✅");
  } else {
    failed = true;
    for (const error of registre) console.log(`❌ ${error}`);
  }

  if (traduction.length === 0) {
    console.log("traduction : en.json aligné sur fr.json ✅");
  } else {
    failed = true;
    for (const error of traduction) console.log(`❌ ${error}`);
  }

  if (dead.length > 0) {
    if (strict) failed = true;
    console.log(`\n${strict ? "❌" : "⚠️ "} clés jamais mentionnées (${dead.length}) :`);
    for (const key of dead) console.log(`   ${key}`);
  }

  if (unverified.length > 0) {
    if (strict) failed = true;
    const names = [...new Set(unverified)].sort((a, b) => a.localeCompare(b));
    console.log(
      `\n${strict ? "❌" : "⚠️ "} préfixes sans annotation \`i18n-values\` (valeurs non vérifiées) :`,
    );
    for (const name of names) console.log(`   ${name}.\${…}`);
  }
}

const apiRegistre = checkApiRegistre();
console.log("\n=== api ===");
if (apiRegistre.length === 0) {
  console.log("registre : tutoiement partout ✅");
} else {
  failed = true;
  for (const error of apiRegistre) console.log(`❌ ${error}`);
}

process.exit(failed ? 1 : 0);
