import { DocumentType, DocumentUsage, type ExerciseDocumentDto } from "@cmv/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Un système de fichiers en mémoire, plutôt que le mock minimal du harnais : ce module ne fait
 * QUE du système de fichiers, et un mock qui répond toujours « le fichier existe » ne prouverait
 * rien de sa logique de présence, de purge ou de renommage.
 */
const DOCUMENTS = "file:///documents";

const files = new Set<string>();
const directories = new Set<string>();
/** Un stockage qui refuse de répondre — carte retirée, droits perdus : `exists` lève. */
let unreadable = false;

function join(parts: readonly (string | { uri: string })[]): string {
  return parts
    .map((part) => (typeof part === "string" ? part : part.uri).replace(/\/+$/, ""))
    .join("/");
}

class FakeDirectory {
  readonly uri: string;
  constructor(...parts: (string | { uri: string })[]) {
    this.uri = join(parts);
  }
  get exists() {
    return directories.has(this.uri);
  }
  /** `intermediates: true` crée la CHAÎNE : sans ça le double laisserait la racine inexistante. */
  create() {
    let current = this.uri;
    while (current.length > DOCUMENTS.length && current.startsWith(DOCUMENTS)) {
      directories.add(current);
      current = current.slice(0, current.lastIndexOf("/"));
    }
  }
  /** Comme le natif : sous-répertoires ET fichiers, au premier niveau seulement. */
  list(): (FakeDirectory | FakeFile)[] {
    const isChild = (uri: string) =>
      uri.startsWith(`${this.uri}/`) && !uri.slice(this.uri.length + 1).includes("/");
    return [
      ...[...directories].filter(isChild).map((uri) => new FakeDirectory(uri)),
      ...[...files].filter(isChild).map((uri) => new FakeFile(uri)),
    ];
  }
  delete() {
    for (const uri of [...directories]) {
      if (uri === this.uri || uri.startsWith(`${this.uri}/`)) directories.delete(uri);
    }
    for (const uri of [...files]) {
      if (uri.startsWith(`${this.uri}/`)) files.delete(uri);
    }
  }
}

class FakeFile {
  uri: string;
  constructor(...parts: (string | { uri: string })[]) {
    this.uri = join(parts);
  }
  get exists() {
    if (unreadable) throw new Error("EACCES");
    return files.has(this.uri);
  }
  delete() {
    files.delete(this.uri);
  }
  /** Comme le natif : refuse d'écraser, et l'objet désigne ensuite la destination. */
  async move(destination: FakeFile) {
    if (!files.has(this.uri)) throw new Error("ENOENT");
    if (files.has(destination.uri)) throw new Error("DestinationAlreadyExists");
    files.delete(this.uri);
    this.uri = destination.uri;
    files.add(this.uri);
  }
  static downloadFileAsync = vi.fn(
    async (_url: string, destination: FakeFile, _options?: { idempotent?: boolean }) => {
      files.add(destination.uri);
      return destination;
    },
  );
}

vi.mock("expo-file-system", () => ({
  Directory: FakeDirectory,
  File: FakeFile,
  Paths: { document: { uri: DOCUMENTS } },
}));

const { cacheDocument, localDocumentUri, purgeAllDocuments, purgePlansExcept, storeGeneration } =
  await import("./document-cache");

const ROOT = `${DOCUMENTS}/plan-documents-v2`;
/** La racine d'avant #947, où un fichier tronqué peut porter son nom final. */
const LEGACY_ROOT = `${DOCUMENTS}/plan-documents`;

function fileDocument(overrides: Partial<ExerciseDocumentDto> = {}): ExerciseDocumentDto {
  return {
    id: "doc-1",
    type: DocumentType.FILE,
    usage: DocumentUsage.ATTACHMENT,
    url: "https://storage.test/signed?x=1",
    fileName: "progression-charge.pdf",
    mimeType: "application/pdf",
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

beforeEach(() => {
  unreadable = false;
  files.clear();
  directories.clear();
  FakeFile.downloadFileAsync.mockClear();
});

/** Un téléchargement qui a commencé d'écrire puis s'est interrompu : réseau coupé en route. */
function cutDownload() {
  FakeFile.downloadFileAsync.mockImplementationOnce(async (_url, destination) => {
    files.add(destination.uri);
    throw new Error("ECONNRESET");
  });
}

describe("localDocumentUri", () => {
  it("rend null tant que le document n'est pas descendu", () => {
    expect(localDocumentUri("plan-1", fileDocument())).toBeNull();
  });

  it("rend le fichier local une fois descendu", async () => {
    await cacheDocument("plan-1", fileDocument());

    expect(localDocumentUri("plan-1", fileDocument())).toBe(`${ROOT}/plan-1/doc-1.pdf`);
  });

  /**
   * Deux cycles peuvent porter des copies du même document de bibliothèque. Le rangement par
   * cycle est ce qui rend la purge de l'un sans effet sur l'autre.
   */
  it("ne confond pas le même document dans deux cycles", async () => {
    await cacheDocument("plan-1", fileDocument());

    expect(localDocumentUri("plan-2", fileDocument())).toBeNull();
  });

  /**
   * Un stockage qui lève ne doit pas casser l'écran qui lit la consigne : `null` le renvoie à l'URL
   * signée, comme un fichier jamais descendu.
   */
  it("rend null quand le stockage refuse de répondre", async () => {
    await cacheDocument("plan-1", fileDocument());
    unreadable = true;

    expect(localDocumentUri("plan-1", fileDocument())).toBeNull();
  });

  it("rend null pour un lien externe, qui n'a pas d'octets à garder", () => {
    expect(localDocumentUri("plan-1", fileDocument({ type: DocumentType.LINK }))).toBeNull();
  });
});

describe("cacheDocument", () => {
  it("crée le répertoire du cycle puis descend le fichier", async () => {
    await expect(cacheDocument("plan-1", fileDocument())).resolves.toBe(true);

    expect(directories.has(`${ROOT}/plan-1`)).toBe(true);
    expect(FakeFile.downloadFileAsync).toHaveBeenCalledTimes(1);
  });

  /**
   * Le cœur du dispositif : une passe de réconciliation repasse sur TOUS les documents des cycles
   * visibles à chaque ouverture. Sans ce court-circuit, chacune re-téléchargerait le cycle entier.
   */
  it("ne redescend pas un document déjà présent", async () => {
    await cacheDocument("plan-1", fileDocument());
    await expect(cacheDocument("plan-1", fileDocument())).resolves.toBe(true);

    expect(FakeFile.downloadFileAsync).toHaveBeenCalledTimes(1);
  });

  it("ne descend pas un lien externe", async () => {
    await expect(cacheDocument("plan-1", fileDocument({ type: DocumentType.LINK }))).resolves.toBe(
      false,
    );

    expect(FakeFile.downloadFileAsync).not.toHaveBeenCalled();
  });

  /**
   * URL signée périmée, disque plein, réseau coupé en route : l'échec est un `false`, jamais une
   * exception. Un document manquant dégrade la lecture, il ne fait pas tomber l'écran.
   */
  it("rend false sans lever quand le téléchargement échoue", async () => {
    FakeFile.downloadFileAsync.mockRejectedValueOnce(new Error("403"));

    await expect(cacheDocument("plan-1", fileDocument())).resolves.toBe(false);
    expect(localDocumentUri("plan-1", fileDocument())).toBeNull();
  });

  /**
   * Le cœur de #947 : le téléchargement écrit au fil de l'eau. Il vise un temporaire, déplacé une
   * fois complet — le nom final n'existe que pour un fichier entier.
   */
  it("télécharge à côté puis déplace : seul le fichier final reste", async () => {
    // Relevée à l'appel : le déplacement change ensuite l'uri de l'objet passé.
    const writtenTo: string[] = [];
    FakeFile.downloadFileAsync.mockImplementationOnce(async (_url, destination) => {
      writtenTo.push(destination.uri);
      files.add(destination.uri);
      return destination;
    });

    await cacheDocument("plan-1", fileDocument());

    expect(writtenTo).toEqual([`${ROOT}/plan-1/doc-1.pdf.~part`]);
    expect(FakeFile.downloadFileAsync.mock.calls[0]?.[2]).toEqual({ idempotent: true });
    expect([...files]).toEqual([`${ROOT}/plan-1/doc-1.pdf`]);
  });

  /**
   * Avant #947, le morceau écrit portait le nom final : la passe suivante le croyait entier, et
   * l'athlète ouvrait hors ligne un PDF tronqué, que rien ne retéléchargeait.
   */
  it("un téléchargement coupé en route ne laisse rien, et le document reste à descendre", async () => {
    cutDownload();

    await expect(cacheDocument("plan-1", fileDocument())).resolves.toBe(false);
    expect(files.size).toBe(0);
    expect(localDocumentUri("plan-1", fileDocument())).toBeNull();

    await expect(cacheDocument("plan-1", fileDocument())).resolves.toBe(true);
    expect(FakeFile.downloadFileAsync).toHaveBeenCalledTimes(2);
  });

  /** L'app tuée en plein téléchargement : aucun `catch` n'a tourné, le morceau est resté. */
  it("ne compte pas un temporaire laissé comme présent, et l'écrase", async () => {
    new FakeDirectory(ROOT, "plan-1").create();
    files.add(`${ROOT}/plan-1/doc-1.pdf.~part`);

    expect(localDocumentUri("plan-1", fileDocument())).toBeNull();
    await expect(cacheDocument("plan-1", fileDocument())).resolves.toBe(true);
    expect([...files]).toEqual([`${ROOT}/plan-1/doc-1.pdf`]);
  });

  it("rend false et jette le temporaire quand le déplacement échoue", async () => {
    const move = vi.spyOn(FakeFile.prototype, "move").mockRejectedValueOnce(new Error("EIO"));
    try {
      await expect(cacheDocument("plan-1", fileDocument())).resolves.toBe(false);
      expect(files.size).toBe(0);
    } finally {
      move.mockRestore();
    }
  });

  /**
   * Une passe relancée par un écran remonté pendant que la précédente tourne : deux écritures sur
   * le même temporaire en laisseraient un mélange, que le déplacement baptiserait entier.
   */
  it("ne lance qu'un téléchargement pour deux appels simultanés sur le même document", async () => {
    // Un vrai téléchargement prend du temps : le second appel arrive avant qu'il n'ait fini.
    FakeFile.downloadFileAsync.mockImplementationOnce(async (_url, destination) => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      files.add(destination.uri);
      return destination;
    });

    const [first, second] = await Promise.all([
      cacheDocument("plan-1", fileDocument()),
      cacheDocument("plan-1", fileDocument()),
    ]);

    expect([first, second]).toEqual([true, true]);
    expect(FakeFile.downloadFileAsync).toHaveBeenCalledTimes(1);
  });

  /**
   * Une déconnexion pendant le téléchargement : le fichier qui arrive est celui du compte QUITTÉ,
   * et le magasin vient d'être vidé pour le suivant. Il ne doit pas y entrer.
   */
  it("n'écrit pas le fichier d'un compte quitté pendant son téléchargement", async () => {
    FakeFile.downloadFileAsync.mockImplementationOnce(async (_url, destination) => {
      purgeAllDocuments();
      files.add(destination.uri);
      return destination;
    });

    await expect(cacheDocument("plan-1", fileDocument())).resolves.toBe(false);
    expect(files.size).toBe(0);
  });

  /** Le compte suivant ne reprend pas le téléchargement du compte quitté : il lance le sien. */
  it("relance le téléchargement d'un document après un changement de compte", async () => {
    let finish: () => void = () => undefined;
    FakeFile.downloadFileAsync.mockImplementationOnce(async (_url, destination) => {
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      return destination;
    });
    const quitted = cacheDocument("plan-1", fileDocument());
    await vi.waitFor(() => expect(FakeFile.downloadFileAsync).toHaveBeenCalledTimes(1));

    purgeAllDocuments();

    await expect(cacheDocument("plan-1", fileDocument())).resolves.toBe(true);
    expect(FakeFile.downloadFileAsync).toHaveBeenCalledTimes(2);
    finish();
    await expect(quitted).resolves.toBe(false);
  });

  /** Le déplacement refuse d'écraser : arrivé second, il ne fait pas d'un document présent un échec. */
  it("rend true quand le fichier final est apparu pendant le téléchargement", async () => {
    FakeFile.downloadFileAsync.mockImplementationOnce(async (_url, destination) => {
      files.add(destination.uri);
      files.add(`${ROOT}/plan-1/doc-1.pdf`);
      return destination;
    });

    await expect(cacheDocument("plan-1", fileDocument())).resolves.toBe(true);
    expect([...files]).toEqual([`${ROOT}/plan-1/doc-1.pdf`]);
  });

  it("reprend l'extension du nom d'origine, et rien d'autre", async () => {
    await cacheDocument("plan-1", fileDocument({ id: "doc-2", fileName: "notes" }));
    await cacheDocument("plan-1", fileDocument({ id: "doc-3", fileName: null }));
    await cacheDocument("plan-1", fileDocument({ id: "doc-4", fileName: "a.tar.gz" }));

    expect(files.has(`${ROOT}/plan-1/doc-2`)).toBe(true);
    expect(files.has(`${ROOT}/plan-1/doc-3`)).toBe(true);
    expect(files.has(`${ROOT}/plan-1/doc-4.gz`)).toBe(true);
  });

  /**
   * `fileName` vient du coach et sert à composer un chemin : une extension qui n'en est pas une
   * est ignorée plutôt que recopiée.
   */
  it("ignore une extension qui n'en est pas une", async () => {
    await cacheDocument("plan-1", fileDocument({ id: "doc-5", fileName: "seance.v1/../etc" }));

    expect(files.has(`${ROOT}/plan-1/doc-5`)).toBe(true);
  });
});

describe("purgePlansExcept", () => {
  it("supprime les cycles absents de la liste et garde les autres", async () => {
    await cacheDocument("plan-1", fileDocument());
    await cacheDocument("plan-2", fileDocument());

    purgePlansExcept(["plan-1"]);

    expect(localDocumentUri("plan-1", fileDocument())).not.toBeNull();
    expect(localDocumentUri("plan-2", fileDocument())).toBeNull();
    expect(directories.has(`${ROOT}/plan-2`)).toBe(false);
  });

  /**
   * Une relation rompue ne laisse aucun cycle visible : la même opération vide tout, sans que la
   * rupture ait à être détectée pour elle-même.
   */
  it("vide tout quand plus aucun cycle n'est visible", async () => {
    await cacheDocument("plan-1", fileDocument());

    purgePlansExcept([]);

    expect(localDocumentUri("plan-1", fileDocument())).toBeNull();
  });

  it("ne lève pas quand le magasin n'existe pas encore", () => {
    expect(() => purgePlansExcept(["plan-1"])).not.toThrow();
  });

  /**
   * Un temporaire laissé par une app tuée n'est écrasé que par un nouvel essai du même document :
   * retiré du cycle entre-temps, il resterait à vie sans cette purge (#947). Un document dont
   * l'extension d'origine est « .part », lui, est un document.
   */
  it("jette les téléchargements interrompus des cycles gardés, et eux seuls", async () => {
    await cacheDocument("plan-1", fileDocument());
    await cacheDocument("plan-1", fileDocument({ id: "doc-7", fileName: "notes.part" }));
    files.add(`${ROOT}/plan-1/doc-9.pdf.~part`);

    purgePlansExcept(["plan-1"]);

    expect([...files].sort()).toEqual([`${ROOT}/plan-1/doc-1.pdf`, `${ROOT}/plan-1/doc-7.part`]);
  });

  /** Une passe relancée pendant que la précédente télécharge encore ne lui retire pas son fichier. */
  it("garde le temporaire d'un téléchargement en vol", async () => {
    let finish: () => void = () => undefined;
    FakeFile.downloadFileAsync.mockImplementationOnce(async (_url, destination) => {
      files.add(destination.uri);
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      return destination;
    });
    const pending = cacheDocument("plan-1", fileDocument());
    await vi.waitFor(() => expect(files.has(`${ROOT}/plan-1/doc-1.pdf.~part`)).toBe(true));

    purgePlansExcept(["plan-1"]);
    finish();

    await expect(pending).resolves.toBe(true);
    expect([...files]).toEqual([`${ROOT}/plan-1/doc-1.pdf`]);
  });

  /** Un temporaire qui résiste ne coûte que lui : les cycles listés après lui partent quand même. */
  it("purge les cycles suivants même quand un temporaire résiste", async () => {
    await cacheDocument("plan-1", fileDocument());
    await cacheDocument("plan-2", fileDocument());
    files.add(`${ROOT}/plan-1/doc-9.pdf.~part`);
    const remove = vi.spyOn(FakeFile.prototype, "delete").mockImplementation(() => {
      throw new Error("EBUSY");
    });
    try {
      purgePlansExcept(["plan-1"]);
    } finally {
      remove.mockRestore();
    }

    expect(directories.has(`${ROOT}/plan-2`)).toBe(false);
  });
});

describe("racine d'une version précédente (#947)", () => {
  /** Ce qu'une version d'avant a pu laisser : un fichier coupé sous son nom final. */
  function legacyTruncated() {
    new FakeDirectory(`${LEGACY_ROOT}/plan-1`).create();
    files.add(`${LEGACY_ROOT}/plan-1/doc-1.pdf`);
  }

  it("ne sert pas un fichier écrit par une version précédente, et le redescend", async () => {
    legacyTruncated();

    expect(localDocumentUri("plan-1", fileDocument())).toBeNull();
    await expect(cacheDocument("plan-1", fileDocument())).resolves.toBe(true);
    expect(FakeFile.downloadFileAsync).toHaveBeenCalledOnce();
  });

  it("efface l'ancienne racine à la purge partielle", () => {
    legacyTruncated();

    purgePlansExcept(["plan-1"]);

    expect(directories.has(LEGACY_ROOT)).toBe(false);
    expect([...files]).toEqual([]);
  });

  it("efface l'ancienne racine à la purge totale", () => {
    legacyTruncated();

    purgeAllDocuments();

    expect(directories.has(LEGACY_ROOT)).toBe(false);
  });
});

describe("purgeAllDocuments", () => {
  it("efface le magasin entier", async () => {
    await cacheDocument("plan-1", fileDocument());
    await cacheDocument("plan-2", fileDocument());

    purgeAllDocuments();

    expect(directories.has(ROOT)).toBe(false);
    expect(files.size).toBe(0);
  });

  it("ne lève pas quand il n'y a rien à effacer", () => {
    expect(() => purgeAllDocuments()).not.toThrow();
  });
});

describe("storeGeneration", () => {
  /**
   * L'époque est ce qui permet à une passe de téléchargement en vol de s'apercevoir que le compte
   * a changé sous elle. Sans elle, elle continuait d'écrire les séances du compte quitté dans le
   * cache du suivant.
   */
  it("change à chaque purge totale", () => {
    const before = storeGeneration();

    purgeAllDocuments();

    expect(storeGeneration()).not.toBe(before);
  });

  it("ne change pas pour une purge partielle, qui ne quitte aucun compte", async () => {
    await cacheDocument("plan-1", fileDocument());
    const before = storeGeneration();

    purgePlansExcept([]);

    expect(storeGeneration()).toBe(before);
  });
});
