import { describe, expect, it } from "vitest";
import { CURSOR_PAGE_MAX_LIMIT } from "./cursor-page.schema";
import {
  attachFeedbackMediaSchema,
  FEEDBACK_INBOX_PAGE_SIZE,
  FEEDBACK_INBOX_SEARCH_MAX_LENGTH,
  feedbackInboxQuerySchema,
  isAllowedFeedbackAudioMime,
  MAX_FEEDBACK_AUDIO_SIZE_BYTES,
  MediaType,
  maxFeedbackMediaCount,
  maxFeedbackMediaSizeBytes,
  requestFeedbackUploadUrlSchema,
  upsertSessionFeedbackSchema,
} from "./feedback.schema";
import {
  MAX_FEEDBACK_PHOTO_SIZE_BYTES,
  MAX_FEEDBACK_VIDEO_DURATION_SECONDS,
  MAX_FEEDBACK_VIDEO_SIZE_BYTES,
} from "./media.schema";
import { SESSION_MAX_BLOCKS } from "./session-block.schema";

describe("feedbackInboxQuerySchema (#201)", () => {
  // L'API ne choisit pas le segment de l'écran : sans lui, elle sert tout, par pages.
  it("sert « Tous » par pages quand rien n'est demandé", () => {
    expect(feedbackInboxQuerySchema.parse({})).toEqual({
      segment: "all",
      limit: FEEDBACK_INBOX_PAGE_SIZE,
    });
  });

  it("lit le segment, la recherche coupée, le curseur et la taille de page", () => {
    expect(
      feedbackInboxQuerySchema.parse({
        segment: "todo",
        q: "  Léa ",
        before: "abc_-1",
        limit: "5",
      }),
    ).toEqual({ segment: "todo", q: "Léa", before: "abc_-1", limit: 5 });
  });

  // Un champ effacé, ou des espaces seuls : pas de recherche, et non une recherche de « ».
  it("traite une recherche blanche comme une absence de recherche", () => {
    expect(feedbackInboxQuerySchema.parse({ q: "   " }).q).toBeUndefined();
  });

  it.each([
    ["un segment inconnu", { segment: "archived" }],
    ["une recherche trop longue", { q: "x".repeat(FEEDBACK_INBOX_SEARCH_MAX_LENGTH + 1) }],
    ["une page au-delà du plafond", { limit: String(CURSOR_PAGE_MAX_LIMIT + 1) }],
    ["un curseur hors alphabet", { before: "a/b" }],
    // Un `?cursor=` mal nommé serait sinon ignoré : la même page reviendrait en boucle.
    ["une clé inconnue", { cursor: "abc" }],
    // `?q=a&q=b` arrive en tableau : refusé par Zod, pas un 500 au `.trim()`.
    ["une recherche répétée", { q: ["a", "b"] }],
  ])("refuse %s", (_, query) => {
    expect(feedbackInboxQuerySchema.safeParse(query).success).toBe(false);
  });

  // L'intercepteur de tenancy lit `?as=` dans la même requête : toléré ici, pas refusé.
  it("tolère le paramètre de capacité", () => {
    expect(feedbackInboxQuerySchema.parse({ as: "coach" }).as).toBe("coach");
  });
});

describe("upsertSessionFeedbackSchema", () => {
  it("accepte un débrief sans texte (débrief média-seul, complété en plusieurs fois)", () => {
    expect(upsertSessionFeedbackSchema.safeParse({ content: null }).success).toBe(true);
    expect(upsertSessionFeedbackSchema.safeParse({}).success).toBe(true);
  });

  it("refuse un champ inconnu (schéma strict)", () => {
    const result = upsertSessionFeedbackSchema.safeParse({
      content: "Bonne séance",
      status: "DONE",
    });
    expect(result.success).toBe(false);
  });

  it("refuse l'ancien suivi par exercice (#723)", () => {
    expect(upsertSessionFeedbackSchema.safeParse({ tracking: {} }).success).toBe(false);
  });
});

describe("requestFeedbackUploadUrlSchema", () => {
  const video = {
    type: MediaType.VIDEO,
    fileName: "essai.mp4",
    mimeType: "video/mp4",
    size: 1024,
    durationSeconds: 30,
  };

  it("accepte une vidéo dans les plafonds", () => {
    expect(requestFeedbackUploadUrlSchema.safeParse(video).success).toBe(true);
  });

  it("refuse une vidéo plus longue que la borne", () => {
    const result = requestFeedbackUploadUrlSchema.safeParse({
      ...video,
      durationSeconds: MAX_FEEDBACK_VIDEO_DURATION_SECONDS + 1,
    });
    expect(result.success).toBe(false);
  });

  it("refuse une vidéo plus lourde que la borne", () => {
    const result = requestFeedbackUploadUrlSchema.safeParse({
      ...video,
      size: MAX_FEEDBACK_VIDEO_SIZE_BYTES + 1,
    });
    expect(result.success).toBe(false);
  });

  /**
   * Valeur LITTÉRALE : les cas ci-dessus lisent la constante, et resteraient verts si elle
   * retombait à 60 s. C'est cette valeur restée à 60 s qui refusait les vidéos de plus de 50 Mo
   * une fois la taille relevée, une minute de vidéo dépassant presque toujours ce poids (#386).
   */
  it("laisse une vidéo durer trois minutes", () => {
    expect(MAX_FEEDBACK_VIDEO_DURATION_SECONDS).toBe(180);
    expect(
      requestFeedbackUploadUrlSchema.safeParse({ ...video, durationSeconds: 180 }).success,
    ).toBe(true);
  });

  it("refuse un mime vidéo non supporté", () => {
    const result = requestFeedbackUploadUrlSchema.safeParse({ ...video, mimeType: "video/avi" });
    expect(result.success).toBe(false);
  });

  it("refuse une durée sur une photo (champ inconnu pour la branche IMAGE)", () => {
    const result = requestFeedbackUploadUrlSchema.safeParse({
      type: MediaType.IMAGE,
      fileName: "voie.jpg",
      mimeType: "image/jpeg",
      size: 1024,
      durationSeconds: 10,
    });
    expect(result.success).toBe(false);
  });
});

describe("attachFeedbackMediaSchema", () => {
  it("exige la clé objet issue de l'upload", () => {
    const result = attachFeedbackMediaSchema.safeParse({
      type: MediaType.IMAGE,
      fileName: "voie.jpg",
      mimeType: "image/jpeg",
      size: 1024,
    });
    expect(result.success).toBe(false);
  });

  // Le drapeau est optionnel : une app pas encore mise à jour ne l'envoie pas (#537).
  it("accepte un rattachement avec ou sans la suite d'un lot", () => {
    const media = {
      type: MediaType.IMAGE,
      storagePath: "a/b.jpg",
      fileName: "voie.jpg",
      mimeType: "image/jpeg",
      size: 1024,
    };

    expect(attachFeedbackMediaSchema.safeParse(media).success).toBe(true);
    expect(attachFeedbackMediaSchema.safeParse({ ...media, continuesBatch: true }).success).toBe(
      true,
    );
  });
});

describe("maxFeedbackMediaCount", () => {
  /**
   * Valeurs LITTÉRALES, relevées en a8feb3f : comparer la fonction à sa propre constante ne
   * protégeait rien (le test annonçait encore « 3 vidéos et 5 photos », un ancien plafond). Ce
   * quota désactive le bouton d'ajout ET fonde le 409 de l'API — le changer doit être voulu.
   */
  it("plafonne un débrief à 20 photos, 10 vidéos et 20 notes vocales", () => {
    expect(maxFeedbackMediaCount(MediaType.IMAGE)).toBe(20);
    expect(maxFeedbackMediaCount(MediaType.VIDEO)).toBe(10);
    expect(maxFeedbackMediaCount(MediaType.AUDIO)).toBe(20);
  });
});

describe("maxFeedbackMediaSizeBytes", () => {
  // Le plafond de poids suit le type : la vidéo est le principal poste de coût du stockage.
  it("borne chaque type de média à son propre poids", () => {
    expect(maxFeedbackMediaSizeBytes(MediaType.IMAGE)).toBe(MAX_FEEDBACK_PHOTO_SIZE_BYTES);
    expect(maxFeedbackMediaSizeBytes(MediaType.VIDEO)).toBe(MAX_FEEDBACK_VIDEO_SIZE_BYTES);
    expect(maxFeedbackMediaSizeBytes(MediaType.AUDIO)).toBe(MAX_FEEDBACK_AUDIO_SIZE_BYTES);
    expect(MAX_FEEDBACK_AUDIO_SIZE_BYTES).toBe(100 * 1024 * 1024);
  });
});

describe("isAllowedFeedbackAudioMime", () => {
  it.each(["audio/m4a", "audio/mp4", "audio/aac"])("accepte %s, capturé nativement", (mime) => {
    expect(isAllowedFeedbackAudioMime(mime)).toBe(true);
  });

  // Le débrief se fait sur mobile : pas de webm (enregistrement navigateur), contrairement à la
  // messagerie.
  it.each(["audio/webm", "audio/mpeg", "video/mp4", ""])("refuse %s", (mime) => {
    expect(isAllowedFeedbackAudioMime(mime)).toBe(false);
  });
});

describe("le suivi par bloc remonté avec un débrief (#716)", () => {
  const withBlocks = (blockTracking: unknown) =>
    upsertSessionFeedbackSchema.safeParse({ blockTracking });
  const keyed = <T>(count: number, value: T) =>
    Object.fromEntries(Array.from({ length: count }, (_, index) => [`b${index}`, value]));

  it("accepte une entrée par bloc que la séance peut porter, pas une de plus", () => {
    expect(withBlocks(keyed(SESSION_MAX_BLOCKS, null)).success).toBe(true);
    expect(withBlocks(keyed(SESSION_MAX_BLOCKS + 1, null)).success).toBe(false);
  });

  it("accepte des cases d'exercice et « Bloc fait », pas deux fois la même", () => {
    const checked = [
      { row: 0, key: "a" },
      { row: 0, key: null },
    ];
    expect(withBlocks({ b1: { checked } }).success).toBe(true);
    expect(withBlocks({ b1: { checked: [...checked, checked[0]] } }).success).toBe(false);
  });
});
