// @ts-check
/**
 * @cmv/tokens — preset Tailwind partagé (web + Expo/NativeWind).
 *
 * Source de vérité unique des tokens du design system Cimavia
 * (« Granite A · Rondeur 8px · Type A »).
 *
 * Convention (CLAUDE.md) : TOUS les tokens custom sont préfixés `cmv`.
 *   couleurs  -> bg-cmv-*, text-cmv-*, border-cmv-*
 *   typo      -> font-cmv-*, text-cmv-<role>
 *   rayons    -> rounded-cmv-*
 *   spacing   -> p-cmv-*, gap-cmv-*, ...
 *
 * La palette elle-même vit dans `palette.json` : c'est la SEULE source des hex, lisible par ce
 * preset (JS) comme par le code applicatif (TS) qui doit thémer la navigation native.
 *
 * Familles d'état (`accent`, `success`, `warning`, `error`, `info`, `violet`) — quatre nuances, un
 * seul rôle chacune, pour que la pastille d'état se compose sans jamais choisir un hex. `violet`
 * n'a pas de sens d'état propre : c'est le palier au-delà du rouge d'une échelle (compteurs non
 * lus du tableau de suivi, #705), et il porte le même trio pour que rien ne s'y écrive à part.
 *   DEFAULT -> aplat sans texte (bandeau, barre de toast, point, barre de progression) — JAMAIS
 *              du texte, ni sous du texte clair : `text-hi` y tombe à 3.5:1 sur `accent`, le blanc
 *              à 4.2. Le bandeau `warning`, clair, porte un texte sombre (`text-cmv-bg-0`).
 *   soft    -> fond de la pastille (teinte à 16 % sur le fond sombre).
 *   line    -> bordure de la pastille (même teinte à 34 %).
 *   on      -> TOUT texte d'état : message d'erreur, lien, titre de section, et texte posé sur
 *              `soft`. La nuance claire, ≥ 6.4:1 sur chacun de nos fonds.
 * `fill` (sur `accent` et `error`) -> aplat qui PORTE un texte : bouton plein, bulle à soi, badge,
 *   entrée active. Le DEFAULT foncé de 5 %, sous `text-cmv-text-on-fill` (blanc) : 4.58 et 4.61:1.
 *   `accent-fill-hover` le fonce encore au survol (5.19:1) — `hi`, plus clair, y ferait tomber le
 *   blanc sous AA. Le texte sombre tenait aussi AA sur le DEFAULT, mais éteignait le bouton (#218).
 * Le DEFAULT en texte passe ou non AA selon le fond : `accent` et `error` tombent sous 4.5:1 sur
 * `surface` (4.08 et 4.20) et `surface-hi` (3.67 et 3.78), `accent` déjà sur `bg-1` (4.44) ; seul
 * `bg-0` leur laisse AA, et `warning` passe partout. La règle ne dépend pas du fond, pour qu'on
 * n'ait pas à recalculer un couple à chaque carte (#218) : le plugin Biome `noStateColorAsText`
 * la tient. `hi` garde son sens habituel (variante plus claire du DEFAULT, survol d'un aplat) et
 * n'existe que sur `accent`.
 *
 * Famille DÉCORATIVE (`decor`, #119) — la couleur de la pastille d'initiales, choisie par chacun ou
 * tirée de son id. Huit teintes, chacune un couple : DEFAULT le fond, `on` ses initiales (≥ 6:1).
 *   bg-cmv-decor-<teinte> + text-cmv-decor-<teinte>-on, jamais l'un sans l'autre.
 * Séparée des familles d'état, et pas par goût du rangement : une pastille ne DIT rien, elle
 * distingue deux personnes. Lui prêter `success` ou `error` ferait lire une alerte là où il n'y a
 * qu'un nom (arbitrage #37). Ses fonds sont éteints — un contraste de 1.2 à 1.4 contre `surface` —
 * pour qu'une colonne de pastilles ne concurrence pas les badges d'état voisins, quand bien même
 * quatre de ses textes (ceux de la maquette `coach_dashboard_athletes`) reprennent des tons `on`.
 * Elle ne sert QUE la pastille : un fond `decor` ailleurs inventerait un sens qu'elle n'a pas. Les
 * noms vivent aussi dans `AVATAR_COLORS` (`@cmv/shared`), que la couleur choisie doit respecter.
 *
 * Contraintes :
 *   - Tailwind CSS v3.4 (NativeWind 4 ne supporte pas Tailwind v4).
 *   - Hex bruts (pas de variables CSS) : lisibles par NativeWind ET le web.
 *     Thème sombre unique pour le MVP.
 *
 * Design system fait main : aucune bibliothèque de primitives tierce (pas de shadcn/Radix).
 *   Si l'une venait à être introduite pour des primitives complexes (menu, dialog, combobox),
 *   ses composants resteraient NON préfixés, dans un dossier `ui/` à part — sans jamais
 *   introduire de token non préfixé dans ce preset (cf. architecture-choice.md §5).
 *
 * Consommation :
 *   apps/web/tailwind.config.js     -> presets: [require('@cmv/tokens/tailwind-preset')]
 *   apps/mobile/tailwind.config.js  -> presets: [require('@cmv/tokens/tailwind-preset')]
 */

const cmv = require("./palette.json");

/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      colors: { cmv },

      // Familles logiques. Noms réels enregistrés PAR APP :
      //   web    : @fontsource / next/font -> 'Space Grotesk', 'IBM Plex Sans', 'IBM Plex Mono'
      //   mobile : @expo-google-fonts      -> ex. 'SpaceGrotesk_600SemiBold'
      // Le chargement des polices ne va PAS ici.
      fontFamily: {
        "cmv-display": ["Space Grotesk", "system-ui", "sans-serif"],
        "cmv-heading": ["Space Grotesk", "system-ui", "sans-serif"],
        "cmv-sans": ["IBM Plex Sans", "system-ui", "sans-serif"],
        "cmv-mono": ["IBM Plex Mono", "ui-monospace", "monospace"],
      },

      // Rôles typographiques -> text-cmv-display, text-cmv-title, ...
      fontSize: {
        // Le chronomètre, lu à bout de bras : posé au sol ou sur un banc, l'athlète doit voir le
        // temps restant sans se pencher. `cmv-display` (40 px) n'y suffit pas — c'est le SEUL
        // usage de ce palier, et il n'a pas vocation à en servir d'autres.
        "cmv-chrono": ["96px", { lineHeight: "100px", letterSpacing: "-0.03em", fontWeight: "700" }],
        "cmv-display": ["40px", { lineHeight: "44px", letterSpacing: "-0.025em", fontWeight: "700" }],
        "cmv-title": ["24px", { lineHeight: "28px", fontWeight: "600" }],
        "cmv-subtitle": ["16px", { lineHeight: "21px", fontWeight: "600" }],
        "cmv-body": ["15px", { lineHeight: "25px", fontWeight: "400" }],
        "cmv-caption": ["13px", { lineHeight: "18px", fontWeight: "500" }],
      },

      // Rayons -> rounded-cmv-md (= 8px = "Rondeur 8px" verrouillée)
      borderRadius: {
        "cmv-sm": "6px",
        "cmv-md": "8px",
        "cmv-lg": "12px",
        "cmv-xl": "16px",
        "cmv-pill": "999px",
      },

      // Échelle Base 4 -> p-cmv-md, gap-cmv-lg, ...
      spacing: {
        "cmv-xs": "4px",
        "cmv-sm": "8px",
        "cmv-md": "12px",
        "cmv-lg": "16px",
        "cmv-xl": "22px",
        "cmv-2xl": "32px",
        "cmv-3xl": "48px",
      },
    },
  },
};
