import { describe, expect, it } from "vitest";
import {
  type CoachFeedbackSummaryDto,
  MAX_FEEDBACK_AUDIOS,
  MAX_FEEDBACK_PHOTOS,
  MAX_FEEDBACK_VIDEOS,
  MediaType,
} from "../dto/feedback.schema";
import {
  countUnreadFeedbacks,
  draftAfterLoad,
  inboxOfPages,
  openedFeedback,
  remainingMediaSlots,
  replyBadge,
} from "./feedback.util";

function summary(id: string, content: string | null = null): CoachFeedbackSummaryDto {
  return {
    id,
    scheduledSessionId: `ss_${id}`,
    planId: "p_1",
    athleteId: "a_1",
    athleteName: "Léa",
    sessionTitle: "Fractionné",
    scheduledDate: "2026-11-20",
    content,
    mediaCount: 0,
    coachReadAt: null,
    firstReply: null,
    createdAt: "2026-11-20T08:00:00.000Z",
    updatedAt: "2026-11-20T08:00:00.000Z",
  };
}

describe("inboxOfPages", () => {
  it("met les pages bout à bout, la plus récente en tête", () => {
    const inbox = inboxOfPages({
      pages: [
        { items: [summary("f3"), summary("f2")], nextCursor: "c1" },
        { items: [summary("f1")], nextCursor: null },
      ],
      pageParams: [null, "c1"],
    });
    expect(inbox.map((feedback) => feedback.id)).toEqual(["f3", "f2", "f1"]);
  });

  /**
   * Le débrief complété pendant qu'on pagine : relu en tête par la page 1, encore présent dans la
   * page 3 restée en cache. Une ligne ne fait que remonter — celle du haut est la plus fraîche.
   */
  it("garde la première occurrence d'un débrief vu sur deux pages", () => {
    const inbox = inboxOfPages({
      pages: [
        { items: [summary("f1", "complété"), summary("f3")], nextCursor: "c1" },
        { items: [summary("f2"), summary("f1", "avant")], nextCursor: null },
      ],
      pageParams: [null, "c1"],
    });
    expect(inbox.map((feedback) => [feedback.id, feedback.content])).toEqual([
      ["f1", "complété"],
      ["f3", null],
      ["f2", null],
    ]);
  });

  it("rend une boîte vide quand la première page l'est", () => {
    expect(inboxOfPages({ pages: [{ items: [], nextCursor: null }], pageParams: [null] })).toEqual(
      [],
    );
  });
});

describe("countUnreadFeedbacks", () => {
  it("compte les débriefs que le coach n'a pas ouverts", () => {
    const feedbacks = [
      { coachReadAt: null },
      { coachReadAt: "2026-07-29T08:00:00.000Z" },
      { coachReadAt: null },
    ];
    expect(countUnreadFeedbacks(feedbacks)).toBe(2);
  });

  /**
   * LA distinction qui justifie que ce compteur existe au lieu d'un `list.length` : une liste
   * ABSENTE (chargement, panne réseau) rend `null` → « — », tandis qu'une liste vide rend `0`. Les
   * confondre afficherait « rien à relire » sur une API injoignable — le fallback silencieux que la
   * règle nullable interdit.
   */
  it("distingue « je ne sais pas » (null) de « rien à relire » (0)", () => {
    expect(countUnreadFeedbacks(undefined)).toBeNull();
    expect(countUnreadFeedbacks(null)).toBeNull();
    expect(countUnreadFeedbacks([])).toBe(0);
  });

  // Tous lus : le compteur tombe à zéro sans jamais devenir `null` — la donnée est connue.
  it("rend 0 quand tout est lu", () => {
    expect(countUnreadFeedbacks([{ coachReadAt: "2026-07-29T08:00:00.000Z" }])).toBe(0);
  });
});

describe("openedFeedback", () => {
  const read = { ...summary("f1", "Bien tenu"), coachReadAt: "2026-11-20T09:00:00.000Z" };
  // L'athlète a complété le débrief : la boîte sondée le sait, la lecture par l'id pas encore.
  const completed = {
    ...summary("f1", "Bien tenu, et la vidéo"),
    updatedAt: "2026-11-20T10:00:00.000Z",
  };

  it("prend la ligne de la boîte quand l'athlète a écrit depuis la lecture par l'id", () => {
    expect(openedFeedback(completed, read)).toBe(completed);
  });

  // À date égale, c'est le marquage lu qui vient d'écrire la lecture par l'id.
  it("garde la lecture par l'id tant que la ligne n'est pas plus récente", () => {
    expect(openedFeedback(summary("f1"), read)).toBe(read);
    expect(openedFeedback(undefined, read)).toBe(read);
  });

  // En route ou en panne, la lecture par l'id manque : le volet ne se vide pas pour autant.
  it("se contente de la ligne sans lecture par l'id, et rend null sans l'une ni l'autre", () => {
    expect(openedFeedback(completed, undefined)).toBe(completed);
    expect(openedFeedback(undefined, undefined)).toBeNull();
  });
});

describe("replyBadge", () => {
  const byM = { firstReply: { coachId: "coach-m", coachName: "M" } };

  it("ne pose aucun badge tant que personne n'a répondu", () => {
    expect(replyBadge({ firstReply: null }, "coach-c")).toBeNull();
  });

  // On ne nomme que ce qui n'est pas à soi (#607) : sa propre réponse dit « Répondu », sans nom.
  it("tait le nom quand la première réponse est celle du lecteur", () => {
    expect(replyBadge(byM, "coach-m")).toEqual({ by: null });
  });

  it("nomme le Coach qui a répondu quand ce n'est pas le lecteur", () => {
    expect(replyBadge(byM, "coach-c")).toEqual({ by: "M" });
  });

  // Session pas encore lue : nommer à tort ne trompe personne, taire à tort si.
  it("nomme le Coach tant que le lecteur n'est pas connu", () => {
    expect(replyBadge(byM, undefined)).toEqual({ by: "M" });
  });
});

describe("remainingMediaSlots", () => {
  const photo = { type: MediaType.IMAGE };
  const video = { type: MediaType.VIDEO };

  it("retranche les médias déjà joints, type par type", () => {
    const feedback = { media: [photo, photo, video] };
    expect(remainingMediaSlots(feedback, MediaType.IMAGE)).toBe(MAX_FEEDBACK_PHOTOS - 2);
    expect(remainingMediaSlots(feedback, MediaType.VIDEO)).toBe(MAX_FEEDBACK_VIDEOS - 1);
    expect(remainingMediaSlots(feedback, MediaType.AUDIO)).toBe(MAX_FEEDBACK_AUDIOS);
  });

  /**
   * Pas de débrief = tous les emplacements libres, et c'est un état LÉGITIME, pas une donnée
   * manquante : un débrief média-seul commence forcément par là. D'où un nombre et non `null`.
   */
  it("rend le quota entier quand aucun débrief n'existe encore", () => {
    expect(remainingMediaSlots(null, MediaType.IMAGE)).toBe(MAX_FEEDBACK_PHOTOS);
    expect(remainingMediaSlots(undefined, MediaType.AUDIO)).toBe(MAX_FEEDBACK_AUDIOS);
  });

  // Quota atteint : zéro, pas un négatif — c'est ce que le bouton d'ajout lit pour s'éteindre.
  it("tombe à zéro quand le quota est atteint", () => {
    const media = Array.from({ length: MAX_FEEDBACK_PHOTOS }, () => photo);
    expect(remainingMediaSlots({ media }, MediaType.IMAGE)).toBe(0);
  });
});

describe("draftAfterLoad", () => {
  /**
   * Le cas de #284 : le premier média CRÉE le débrief, sans texte. Son identité naît, le champ est
   * examiné — et la frappe, qui diffère de ce qu'on avait chargé (rien), doit rester.
   */
  it("garde la frappe quand un média fait naître le débrief", () => {
    expect(draftAfterLoad("Doigts cuits", null, null)).toBe("Doigts cuits");
  });

  // Un débrief se complète en plusieurs fois : rien n'a été tapé, le champ part de l'enregistré.
  it("reprend le texte enregistré quand rien n'a été tapé", () => {
    expect(draftAfterLoad("", null, "Bonne séance")).toBe("Bonne séance");
  });

  it("suit le texte rechargé tant que le champ est resté tel quel", () => {
    expect(draftAfterLoad("Bonne séance", "Bonne séance", "Bonne séance, longue")).toBe(
      "Bonne séance, longue",
    );
  });

  /** Écrit depuis un autre appareil pendant la frappe : la saisie en cours n'est jamais détruite. */
  it("fait gagner la frappe sur un texte écrit ailleurs entre-temps", () => {
    expect(draftAfterLoad("Bonne séance, dure", "Bonne séance", "Autre chose")).toBe(
      "Bonne séance, dure",
    );
  });

  // Champ vidé puis rempli à l'identique : il n'y a plus de saisie à protéger.
  it("tient pour intact un champ revenu au texte chargé", () => {
    expect(draftAfterLoad("", "", "Bonne séance")).toBe("Bonne séance");
  });

  // Le champ ne distingue pas « aucun texte » de « texte vide » : un débrief vide rend un champ vide.
  it("rend un champ vide pour un débrief sans texte", () => {
    expect(draftAfterLoad("", null, null)).toBe("");
  });
});
