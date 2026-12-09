import { configDefaults, defineConfig, mergeConfig } from "vitest/config";
import { BaseSequencer, type TestSpecification } from "vitest/node";
import e2e from "./vitest.config.e2e";

/**
 * L'ordre des fichiers, du plus rapide au plus lent (#815). Stryker arrête une passe au premier
 * test en échec (`bail`) : un mutant tué par un unitaire ne doit pas payer d'abord les minutes de
 * la suite d'isolation. Or l'ordre de Vitest met en tête les fichiers en échec, puis les plus
 * longs, d'après un cache que les trois workers partagent et réécrivent après chaque passe — il
 * changeait donc d'un mutant à l'autre, au gré de ce que venait d'écrire un voisin. Le rang est
 * fixe ici, et le cache ignoré : les unitaires, puis les specs e2e qui montent leur propre app,
 * puis l'isolation, la plus longue. Il remplace tout le tri de Vitest, `projects` et `groupOrder`
 * compris : la config n'a qu'un projet, et un second demanderait d'y revenir.
 */
const ISOLATION = "/test/isolation.e2e-spec.ts";

function rank({ moduleId }: TestSpecification): number {
  if (moduleId.endsWith(".test.ts")) return 0;
  return moduleId.endsWith(ISOLATION) ? 2 : 1;
}

class FastestFirst extends BaseSequencer {
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    return [...files].sort((a, b) => rank(a) - rank(b) || a.moduleId.localeCompare(b.moduleId));
  }
}

/**
 * Le juge du mutation testing de la tenancy (#626) : la suite e2e, et non un mock — l'extension se
 * teste en intégration (« Tranché en #506 »), c'est donc là qu'un filtre retiré doit faire échouer
 * un test. S'y ajoutent les unitaires des deux dossiers mutés, qui tiennent ce que le HTTP
 * n'atteint pas (contexte absent, `?as=` invalide) : `mergeConfig` concatène les `include`.
 */
export default mergeConfig(
  e2e,
  defineConfig({
    test: {
      include: ["src/tenancy/**/*.test.ts", "src/auth/decorator/**/*.test.ts"],
      // Le `dist` compilé ne porte aucun mutant : cette spec ne jugerait rien, et `test:mutation`
      // ne le construit pas (#671).
      exclude: [...configDefaults.exclude, "test/compiled-dist.e2e-spec.ts"],
      coverage: { enabled: false },
      sequence: { sequencer: FastestFirst },
    },
  }),
);
