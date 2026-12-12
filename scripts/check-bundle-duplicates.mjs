#!/usr/bin/env node
/**
 * Refuse un paquet chargé en deux copies dans le bundle mobile (#760) ou web (#952).
 *
 * POURQUOI ce script existe : en 1.16.0, deux copies de `react-native-css-interop` ont effacé tout
 * le style NativeWind, sur Android comme sur iOS — CI verte, build EAS réussi, aucune erreur à
 * l'exécution. Les styles s'enregistraient dans le store d'une copie, les composants lisaient
 * celui de l'autre. Sur le web, deux copies de `react` ou de `@tanstack/react-query` casseraient les
 * contextes de la même façon. Vitest ne passe ni par Metro ni par le build de Vite : seul le bundle
 * porte le graphe réel des modules.
 *
 * CE QU'IL FAIT, dans l'ordre :
 *   1. il passe le banc `scripts/bundle-duplicates/fixtures/` : un changement de format des chemins
 *      dans Metro ou dans Vite rendrait sinon la garde muette. Chaque fixture est une sourcemap, augmentée de
 *      champs `x_cmv_*` : `x_cmv_exceptions` les doublons admis (aucun si absent),
 *      `x_cmv_doublons` les paquets qui doivent être refusés, `x_cmv_perimees` les exceptions qui
 *      doivent être signalées périmées (aucune si absent). Rien d'autre ne doit l'être ;
 *   2. il construit le bundle de chaque app avec ses sourcemaps (ou lit celui de `--dir`) ;
 *   3. il échoue si un même paquet y vient de deux dossiers `.pnpm`. La clé est le dossier ENTIER,
 *      pas la version : il porte aussi le jeu de pairs, et deux copies de même version ont chacune
 *      leur état.
 *
 * Zéro doublon, exceptions déclarées dans `APPS` avec leur raison (tranché en #760) : une liste de
 * singletons ne protégerait que ce qu'on a pensé à y mettre. Une exception qui ne correspond plus à
 * rien échoue aussi, pour que la liste ne garde que des raisons vraies — d'où une liste PAR APP
 * (#952) : commune, un doublon admis sur l'une serait déclaré périmé sur l'autre.
 *
 * Android seul : le graphe JS est le même sur iOS, au code `*.ios.*` près, qui ne change pas
 * quelles copies sont résolues.
 *
 * Usage : `pnpm check:bundle [mobile|web] [--dir <dossier du bundle>]` — sans app, les deux ; sans
 * `--dir`, il construit dans un dossier temporaire. `--dir` exige de nommer l'app, et se lit depuis
 * le dossier où la commande est tapée. Sous GitHub Actions, chaque signalement devient une
 * annotation.
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { benchHolds } from "./fixture-bench.mjs";
import { escapeData, escapeProperty } from "./github-annotation.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURES = join(ROOT, "scripts/bundle-duplicates/fixtures");
// `node_modules/.pnpm/<dossier>/node_modules/<paquet, @scope compris>/…`, en tête de chemin ou
// après un `/` (Metro écrit `/node_modules/…`, Vite `../../node_modules/…`) : le dossier porte la
// version et les pairs, et pnpm le raccourcit en hash quand il est trop long.
const PNPM_SOURCE = /(?:^|\/)node_modules\/\.pnpm\/([^/]+)\/node_modules\/((?:@[^/]+\/)?[^/]+)\//;

/**
 * Les apps surveillées : leur dossier, la commande qui y construit le bundle AVEC ses sourcemaps
 * dans un dossier donné, et les doublons admis. Une raison dit pourquoi deux copies ne cassent rien.
 *
 * Le web se construit par `vite build` seul : le `tsc` du script `build` est l'affaire de l'image.
 * Les exceptions du mobile sont vides depuis #945 : la seconde copie de `nanoid`, la seule admise
 * jusque-là, venait de `@react-navigation/core`.
 *
 * @type {Record<string, { cwd: string, build: (outDir: string) => string[], exceptions: Map<string, string> }>}
 */
const APPS = {
  mobile: {
    cwd: join(ROOT, "apps/mobile"),
    build: (outDir) => [
      "expo",
      "export",
      "--platform",
      "android",
      "--source-maps",
      "--output-dir",
      outDir,
    ],
    exceptions: new Map(),
  },
  web: {
    cwd: join(ROOT, "apps/web"),
    build: (outDir) => ["vite", "build", "--outDir", outDir, "--emptyOutDir"],
    exceptions: new Map(),
  },
};

/**
 * Les dossiers `.pnpm` d'où vient chaque paquet des `sources`.
 *
 * @param {string[]} sources - les `sources` d'une ou plusieurs sourcemaps.
 * @returns {Map<string, Set<string>>} paquet → dossiers ; vide si aucun chemin n'est sous `.pnpm`.
 */
function copiesByPackage(sources) {
  const copies = new Map();
  for (const source of sources) {
    const match = PNPM_SOURCE.exec(source);
    if (match == null) continue;
    const [, folder, name] = match;
    if (!copies.has(name)) copies.set(name, new Set());
    copies.get(name).add(folder);
  }
  return copies;
}

/**
 * Ce que la garde refuse.
 *
 * @param {Map<string, Set<string>>} copies - paquet → dossiers.
 * @param {Iterable<string>} exceptions - les paquets dont le doublon est admis.
 * @returns {{ refused: [string, Set<string>][], stale: string[] }} les doublons non admis, et les
 *   exceptions qui ne correspondent plus à aucun doublon.
 */
function judge(copies, exceptions) {
  const admitted = new Set(exceptions);
  const found = [...copies].filter(([, folders]) => folders.size > 1);
  const doubled = new Set(found.map(([name]) => name));
  return {
    refused: found.filter(([name]) => !admitted.has(name)),
    stale: [...admitted].filter((name) => !doubled.has(name)),
  };
}

/** Un champ de fixture : une liste de noms, `[]` seulement si le champ est déclaré optionnel. */
function fixtureList(map, file, field, optional) {
  const value = map[field];
  if (value == null && optional) return [];
  if (!Array.isArray(value)) throw new Error(`fixture ${file} : \`${field}\` doit être une liste.`);
  return value;
}

/** Le banc tient-il ? Ses écarts sont rapportés au passage. */
function fixturesHold() {
  const expected = new Set();
  const reported = new Set();
  for (const file of readdirSync(FIXTURES).filter((name) => name.endsWith(".json"))) {
    const map = JSON.parse(readFileSync(join(FIXTURES, file), "utf8"));
    for (const pkg of fixtureList(map, file, "x_cmv_doublons", false)) {
      expected.add(`${file} doublon ${pkg}`);
    }
    for (const pkg of fixtureList(map, file, "x_cmv_perimees", true)) {
      expected.add(`${file} périmée ${pkg}`);
    }
    const copies = copiesByPackage(fixtureList(map, file, "sources", false));
    const { refused, stale } = judge(copies, fixtureList(map, file, "x_cmv_exceptions", true));
    for (const [pkg] of refused) reported.add(`${file} doublon ${pkg}`);
    for (const pkg of stale) reported.add(`${file} périmée ${pkg}`);
  }
  return benchHolds({
    name: "Banc des doublons du bundle",
    expected,
    reported,
    culprit:
      "les chemins des sourcemaps ont changé de forme, ou le tri des exceptions ne fait plus ce qu'il dit (scripts/check-bundle-duplicates.mjs).",
  });
}

/**
 * Construit le bundle d'une app, sourcemaps comprises, dans `outDir`. Deux réglages, lus par
 * `apps/web/vite.config.ts` : sans `SENTRY_AUTH_TOKEN`, sinon un poste qui l'a posé téléverserait ses
 * sourcemaps à Sentry ; et sans le budget de taille, qu'un doublon dépasse souvent, ce qui ferait
 * échouer le build avant que la garde ait nommé le paquet. Le budget reste l'affaire de l'image.
 */
function buildBundle(app, outDir) {
  console.log(`Build du bundle ${app} dans ${outDir}…`);
  const { SENTRY_AUTH_TOKEN: _, ...inherited } = process.env;
  const env = { ...inherited, SKIP_BUNDLE_BUDGET: "1" };
  const { cwd, build } = APPS[app];
  const run = spawnSync("pnpm", ["exec", ...build(outDir)], { cwd, env, stdio: "inherit" });
  if (run.error != null) {
    throw new Error(`le build du bundle ${app} n'a pas démarré : ${run.error.message}`);
  }
  if (run.signal != null) {
    throw new Error(`le build du bundle ${app} a été interrompu (${run.signal}).`);
  }
  if (run.status !== 0) {
    throw new Error(`le build du bundle ${app} a échoué (code ${run.status}).`);
  }
}

/** Les `sources` de toutes les sourcemaps du bundle : un doublon peut traverser deux morceaux. */
function bundledSources(outDir) {
  const maps = readdirSync(outDir, { recursive: true })
    .filter((file) => file.endsWith(".map"))
    .map((file) => join(outDir, file));
  if (maps.length === 0) {
    throw new Error(`aucune sourcemap dans ${outDir} : le bundle a-t-il été construit avec ?`);
  }
  return maps.flatMap((file) => JSON.parse(readFileSync(file, "utf8")).sources);
}

function annotate(title, text) {
  if (process.env.GITHUB_ACTIONS !== "true") return;
  console.log(`::error title=${escapeProperty(title)}::${escapeData(text)}`);
}

/** Rapporte les doublons non admis et les exceptions périmées ; `true` si rien n'est à signaler. */
function verdict(app, copies) {
  const { refused, stale } = judge(copies, APPS[app].exceptions.keys());

  for (const [name, folders] of refused) {
    const text = `${app} : ${name} est chargé en ${folders.size} copies : ${[...folders].sort().join(", ")}`;
    console.error(`✗ ${text}`);
    annotate(`doublon ${name} (${app})`, text);
  }
  if (refused.length > 0) {
    console.error(
      `    aligner les déclarations (ou le lockfile) pour qu'une seule copie reste, ou déclarer l'exception de l'app ${app} dans APPS (scripts/check-bundle-duplicates.mjs) avec sa raison.`,
    );
  }
  for (const name of stale) {
    const text = `${app} : ${name} n'est plus en double, retirer son exception.`;
    console.error(`✗ exception périmée, ${text}`);
    annotate(`exception ${name} (${app})`, text);
  }
  return refused.length === 0 && stale.length === 0;
}

/** Juge le bundle d'une app, construit pour l'occasion si `given` est `null` ; `true` s'il tient. */
function bundleHolds(app, given) {
  const outDir = given ?? mkdtempSync(join(tmpdir(), `cmv-bundle-${app}-`));
  try {
    if (given == null) buildBundle(app, outDir);
    const copies = copiesByPackage(bundledSources(outDir));
    // Aucun chemin `.pnpm` : le bundler a changé de forme, et la garde ne verrait plus rien.
    if (copies.size === 0) {
      throw new Error(`aucun paquet sous node_modules/.pnpm dans les sourcemaps de ${outDir}.`);
    }
    if (!verdict(app, copies)) return false;
    const admitted = [...APPS[app].exceptions.keys()];
    const except = admitted.length === 0 ? "" : ` hors ${admitted.join(", ")}`;
    console.log(`Bundle ${app} : ${copies.size} paquets, aucun en double${except}.`);
    return true;
  } finally {
    if (given == null) rmSync(outDir, { recursive: true, force: true });
  }
}

/** L'app demandée (`null` : toutes) et le dossier de `--dir` (`null` : à construire). */
function parseArguments(args) {
  const usage = `usage : \`pnpm check:bundle [${Object.keys(APPS).join("|")}] [--dir <dossier>]\``;
  const { values, positionals } = parseArgs({
    args,
    options: { dir: { type: "string" } },
    allowPositionals: true,
  });
  const [app = null, ...extra] = positionals;
  if (extra.length > 0 || (app != null && !Object.hasOwn(APPS, app))) {
    throw new Error(`argument inconnu : ${positionals.join(" ")} — ${usage}`);
  }
  if (values.dir == null) return { app, dir: null };
  if (values.dir === "") throw new Error(`--dir attend un dossier — ${usage}`);
  // Un dossier ne contient qu'un bundle, et chaque app a ses exceptions.
  if (app == null) throw new Error(`--dir exige de nommer l'app — ${usage}`);
  // pnpm lance le script depuis la racine : `INIT_CWD` est le dossier où la commande est tapée.
  return { app, dir: resolve(process.env.INIT_CWD ?? process.cwd(), values.dir) };
}

try {
  const { app, dir } = parseArguments(process.argv.slice(2));
  if (fixturesHold()) {
    // Toutes les apps sont jugées avant de conclure : un doublon mobile ne cache pas celui du web.
    const verdicts = (app == null ? Object.keys(APPS) : [app]).map((name) =>
      bundleHolds(name, dir),
    );
    if (verdicts.includes(false)) process.exitCode = 1;
  } else {
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
