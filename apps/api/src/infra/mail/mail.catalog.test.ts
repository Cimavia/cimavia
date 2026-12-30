import {
  EMAILABLE_NOTIFICATION_TYPES,
  InvitationRole,
  Locale,
  NotificationType,
  ReminderReason,
} from "@cmv/shared";
import { describe, expect, it } from "vitest";
import { en } from "./locale/en";
import { fr } from "./locale/fr";
import {
  mailCatalog,
  mailStringsFor,
  type PushStrings,
  type PushText,
  pushStringsFor,
} from "./mail.catalog";

// Une URL Better Auth réaliste : le `&` entre les paramètres est le caractère qui casse un href
// mal échappé, et le jeton qui arriverait tronqué ferait échouer la réinitialisation.
const RESET_URL =
  "https://app.cimavia.fr/reset-password?token=abc123&callbackURL=%2Freset-password";

describe("mailStringsFor — choix de la langue", () => {
  it("rend la langue demandée quand elle existe", () => {
    expect(mailStringsFor(Locale.EN)).toBe(en);
    expect(mailStringsFor(Locale.FR)).toBe(fr);
  });

  // Le repli couvre les trois façons dont la langue peut manquer : absente, nulle, ou inconnue.
  it.each([[null], [undefined], ["es"], [""]])("replie sur le français pour %p", (locale) => {
    expect(mailStringsFor(locale)).toBe(fr);
  });

  // La garde compare aux valeurs de `Locale`, pas aux clés de `STRINGS` : une propriété du
  // prototype passerait sinon pour une langue, et `STRINGS["toString"]` rendrait une fonction.
  it("ne prend pas une propriété héritée pour une langue", () => {
    expect(mailStringsFor("toString")).toBe(fr);
    expect(mailStringsFor("constructor")).toBe(fr);
  });
});

describe("catalogues — parité des deux langues", () => {
  // Le `satisfies MailStrings` garantit déjà la parité à la compilation. Ce test tient le
  // deuxième bout : qu'aucun texte ne soit vide ou resté en français côté anglais.
  it("porte exactement les mêmes clés", () => {
    expect(Object.keys(en.resetPassword).sort()).toEqual(Object.keys(fr.resetPassword).sort());
    expect(Object.keys(en.verifyEmail).sort()).toEqual(Object.keys(fr.verifyEmail).sort());
    expect(Object.keys(en.existingAccount).sort()).toEqual(Object.keys(fr.existingAccount).sort());
    expect(Object.keys(en.pendingAccount).sort()).toEqual(Object.keys(fr.pendingAccount).sort());
    expect(Object.keys(en.common).sort()).toEqual(Object.keys(fr.common).sort());
  });

  it("ne laisse aucun texte vide ni identique d'une langue à l'autre", () => {
    const texts = [
      [fr.resetPassword.subject, en.resetPassword.subject],
      [fr.resetPassword.heading, en.resetPassword.heading],
      [fr.resetPassword.intro, en.resetPassword.intro],
      [fr.resetPassword.cta, en.resetPassword.cta],
      [fr.resetPassword.ignore, en.resetPassword.ignore],
      [fr.verifyEmail.subject, en.verifyEmail.subject],
      [fr.verifyEmail.heading, en.verifyEmail.heading],
      [fr.verifyEmail.intro, en.verifyEmail.intro],
      [fr.verifyEmail.cta, en.verifyEmail.cta],
      [fr.verifyEmail.ignore, en.verifyEmail.ignore],
      [fr.existingAccount.subject, en.existingAccount.subject],
      [fr.existingAccount.heading, en.existingAccount.heading],
      [fr.existingAccount.intro, en.existingAccount.intro],
      [fr.existingAccount.hint, en.existingAccount.hint],
      [fr.existingAccount.cta, en.existingAccount.cta],
      [fr.existingAccount.ignore, en.existingAccount.ignore],
      [fr.pendingAccount.subject, en.pendingAccount.subject],
      [fr.pendingAccount.heading, en.pendingAccount.heading],
      [fr.pendingAccount.intro, en.pendingAccount.intro],
      [fr.pendingAccount.hint, en.pendingAccount.hint],
      [fr.pendingAccount.cta, en.pendingAccount.cta],
      [fr.pendingAccount.ignore, en.pendingAccount.ignore],
      [fr.common.signature, en.common.signature],
      [fr.common.linkFallback, en.common.linkFallback],
    ] as const;
    for (const [french, english] of texts) {
      expect(french.length).toBeGreaterThan(0);
      expect(english.length).toBeGreaterThan(0);
      expect(english).not.toBe(french);
    }
  });

  // Une heure au singulier, plusieurs au pluriel — dans les deux langues.
  it("accorde la durée de validité au nombre d'heures", () => {
    expect(fr.common.linkExpiry(1)).toContain("une heure");
    expect(fr.common.linkExpiry(3)).toContain("3 heures");
    expect(en.common.linkExpiry(1)).toContain("one hour");
    expect(en.common.linkExpiry(3)).toContain("3 hours");
  });
});

/**
 * Chaque push d'une langue, rendu avec ou sans les noms qu'il cite : un nom introuvable a sa propre
 * formule (#937), qui doit exister et être traduite comme le reste.
 */
function everyPush(push: PushStrings, name: string | null): PushText[] {
  const debrief = { athleteName: name, sessionTitle: "Bloc force" };
  return [
    push.planPublished("Cycle hiver"),
    push.planUpdated("Bloc force"),
    push.planSessionsReordered,
    push.planRescheduled({ planTitle: "Cycle hiver", weeks: 1, fromWeekNumber: 1 }),
    push.planRescheduled({ planTitle: "Cycle hiver", weeks: 2, fromWeekNumber: 3 }),
    push.planSessionAdded("Bloc force"),
    push.planSessionRemoved("Bloc force"),
    push.feedbackReceived(debrief),
    push.feedbackCompleted(debrief),
    push.messageReceived(name),
    push.invoiceIssued,
    push.invitationReceived(name),
    push.organizationInvitationReceived(name),
    push.organizationCoachJoined({ coachName: name, organizationName: name }),
    push.relationEndedByCoach(name),
    push.relationEndedByAthlete(name),
    push.invitationAccepted(name),
    push.invitationDeclined(name),
    ...Object.values(ReminderReason).map((reason) => ({
      title: push.reminder.title,
      body: push.reminder.reason[reason],
    })),
  ];
}

describe("catalogues — les push (#937)", () => {
  it("rend les textes de push de la langue demandée, français par défaut", () => {
    expect(pushStringsFor(Locale.EN)).toBe(en.push);
    expect(pushStringsFor(null)).toBe(fr.push);
    expect(pushStringsFor("es")).toBe(fr.push);
  });

  it.each([
    ["avec les noms", "Noa"],
    ["sans les noms", null],
  ])("traduit chaque push, %s", (_case, name) => {
    const french = everyPush(fr.push, name);
    const english = everyPush(en.push, name);
    for (const [index, text] of english.entries()) {
      expect(text.title.length).toBeGreaterThan(0);
      expect(text.body.length).toBeGreaterThan(0);
      // Le push entier, pas chaque champ : « Invitation » s'écrit pareil dans les deux langues, et
      // le titre d'un message est le nom de son expéditeur.
      expect(text).not.toEqual(french[index]);
    }
  });

  // Une semaine au singulier, plusieurs au pluriel, et le point de départ quand ce n'est pas la 1re.
  it("accorde le décalage d'un cycle, dans les deux langues", () => {
    const once = { planTitle: "Cycle hiver", weeks: 1, fromWeekNumber: 1 };
    const later = { planTitle: "Cycle hiver", weeks: 2, fromWeekNumber: 3 };
    expect(fr.push.planRescheduled(once).body).toBe(
      "Ton coach a reporté « Cycle hiver » d'une semaine.",
    );
    expect(fr.push.planRescheduled(later).body).toBe(
      "Ton coach a décalé « Cycle hiver » de 2 semaines à partir de la semaine 3.",
    );
    expect(en.push.planRescheduled(once).body).toBe(
      'Your coach postponed "Cycle hiver" by one week.',
    );
    expect(en.push.planRescheduled(later).body).toBe(
      'Your coach shifted "Cycle hiver" by 2 weeks, starting from week 3.',
    );
  });
});

describe("mailCatalog — gabarit de réinitialisation", () => {
  it("rend le sujet et les deux corps dans la langue demandée", () => {
    const mail = mailCatalog(Locale.EN).resetPassword({ url: RESET_URL, expiresInHours: 1 });
    expect(mail.subject).toBe(en.resetPassword.subject);
    expect(mail.text).toContain(en.resetPassword.cta);
    expect(mail.html).toContain('lang="en"');
    expect(mail.html).toContain(en.common.signature);
  });

  // La partie texte n'est pas décorative : certains clients refusent le HTML, et un message qui
  // en est dépourvu part plus souvent en indésirable.
  it("porte le lien en clair dans la version texte", () => {
    const mail = mailCatalog(Locale.FR).resetPassword({ url: RESET_URL, expiresInHours: 1 });
    expect(mail.text).toContain(RESET_URL);
    expect(mail.text).toContain(fr.resetPassword.ignore);
  });

  it("interpole la durée de validité qu'on lui donne, sans la réécrire", () => {
    const mail = mailCatalog(Locale.FR).resetPassword({ url: RESET_URL, expiresInHours: 6 });
    expect(mail.text).toContain("6 heures");
    expect(mail.html).toContain("6 heures");
  });

  // Le vrai piège du HTML : un `&` brut dans un href peut être relu comme le début d'une entité,
  // et le jeton arriverait tronqué — un lien qui ne marche « que parfois ».
  it("échappe l'esperluette de l'url dans le html, jamais dans le texte", () => {
    const mail = mailCatalog(Locale.FR).resetPassword({ url: RESET_URL, expiresInHours: 1 });
    expect(mail.html).toContain("token=abc123&amp;callbackURL");
    expect(mail.html).not.toContain("token=abc123&callbackURL");
    expect(mail.text).toContain("token=abc123&callbackURL");
  });

  // Une URL hostile ne doit pas pouvoir fermer l'attribut href et injecter du balisage.
  it("neutralise une url qui tenterait de sortir de son attribut", () => {
    const mail = mailCatalog(Locale.FR).resetPassword({
      url: 'https://x.fr/"><script>alert(1)</script>',
      expiresInHours: 1,
    });
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&quot;&gt;&lt;script&gt;");
  });
});

describe("mailCatalog — vérification d'adresse et adresse déjà inscrite (#270)", () => {
  it("rend le lien de vérification et sa durée dans la langue demandée", () => {
    const mail = mailCatalog(Locale.EN).verifyEmail({ url: RESET_URL, expiresInHours: 24 });
    expect(mail.subject).toBe(en.verifyEmail.subject);
    expect(mail.text).toContain(RESET_URL);
    expect(mail.text).toContain("24 hours");
    expect(mail.html).toContain(en.verifyEmail.cta);
  });

  it("propose la connexion au propriétaire quand le lien est connu", () => {
    const mail = mailCatalog(Locale.FR).existingAccount({
      loginUrl: "https://app.cimavia.fr/login",
    });
    expect(mail.subject).toBe(fr.existingAccount.subject);
    expect(mail.text).toContain(`${fr.existingAccount.cta} : https://app.cimavia.fr/login`);
    expect(mail.text).toContain(fr.existingAccount.ignore);
  });

  // La consigne seule, sans libellé de lien orphelin.
  it("garde la consigne et retire le lien quand il est inconnu", () => {
    const mail = mailCatalog(Locale.FR).existingAccount({ loginUrl: null });
    expect(mail.text).toContain(fr.existingAccount.hint);
    expect(mail.text).not.toContain(fr.existingAccount.cta);
  });
});

describe("mailCatalog — compte jamais confirmé (#270)", () => {
  it("mène au choix d'un mot de passe, dans la langue demandée", () => {
    const mail = mailCatalog(Locale.EN).pendingAccount({
      forgotPasswordUrl: "https://app.cimavia.fr/forgot-password",
    });
    expect(mail.subject).toBe(en.pendingAccount.subject);
    expect(mail.text).toContain(en.pendingAccount.hint);
    expect(mail.text).toContain(
      `${en.pendingAccount.cta} : https://app.cimavia.fr/forgot-password`,
    );
    expect(mail.html).toContain('lang="en"');
  });

  it("garde la consigne et retire le lien quand il est inconnu", () => {
    const mail = mailCatalog(Locale.FR).pendingAccount({ forgotPasswordUrl: null });
    expect(mail.text).toContain(fr.pendingAccount.hint);
    expect(mail.text).not.toContain(fr.pendingAccount.cta);
  });
});

describe("mailCatalog — gabarits de notification", () => {
  const SETTINGS = "https://app.cimavia.fr/settings";

  // Le `Record<EmailableNotificationType, …>` l'impose déjà à la compilation. Ce test tient
  // l'autre bout : qu'aucun gabarit ne rende un sujet ou un corps vide, dans l'une ou l'autre
  // langue — une chaîne vide compile parfaitement.
  it.each([...EMAILABLE_NOTIFICATION_TYPES])("rend les deux langues pour %s", (type) => {
    for (const locale of [Locale.FR, Locale.EN]) {
      const mail = mailCatalog(locale).notification(type, {
        actorName: "Léa",
        subjectLabel: "Cycle force",
        settingsUrl: SETTINGS,
      });
      expect(mail.subject.length).toBeGreaterThan(0);
      expect(mail.text.length).toBeGreaterThan(0);
      expect(mail.html).toContain("</html>");
    }
  });

  /**
   * `actorName` et `subjectLabel` sont nullables (règle dure n°5). Le repli doit être une SECONDE
   * RÉDACTION, pas une interpolation vide : ce test refuse les guillemets vides et le mot
   * « null », les deux formes que prend une valeur manquante mal traitée.
   */
  it.each([...EMAILABLE_NOTIFICATION_TYPES])(
    "tourne une phrase complète sans acteur ni sujet pour %s",
    (type) => {
      for (const locale of [Locale.FR, Locale.EN]) {
        const mail = mailCatalog(locale).notification(type, {
          actorName: null,
          subjectLabel: null,
          settingsUrl: SETTINGS,
        });
        expect(mail.subject).not.toContain("null");
        expect(mail.text).not.toContain("null");
        expect(mail.text).not.toContain("«  »");
        expect(mail.text).not.toContain('""');
        expect(mail.subject).not.toMatch(/:\s*$/);
      }
    },
  );

  it("porte le lien de réglages quand il est configuré", () => {
    const mail = mailCatalog(Locale.FR).notification(NotificationType.MESSAGE_RECEIVED, {
      actorName: "Léa",
      subjectLabel: null,
      settingsUrl: SETTINGS,
    });
    expect(mail.text).toContain(SETTINGS);
    expect(mail.html).toContain(`href="${SETTINGS}"`);
  });

  /**
   * Sans `WEB_URL`, le pied disparaît — mais le message part. Le rendu ne doit alors porter
   * AUCUN vestige : ni ancre vide, ni « si le lien ne fonctionne pas » sans lien dessous.
   */
  it("se rend proprement sans lien de réglages", () => {
    const strings = mailStringsFor(Locale.FR);
    const mail = mailCatalog(Locale.FR).notification(NotificationType.MESSAGE_RECEIVED, {
      actorName: "Léa",
      subjectLabel: null,
      settingsUrl: null,
    });
    expect(mail.html).not.toContain("<a href");
    expect(mail.text).not.toContain(strings.common.linkFallback);
    expect(mail.text).toContain(strings.common.signature);
  });

  // Une conversation peut parler d'une douleur ou d'une blessure : son contenu ne doit jamais
  // transiter par une boîte mail qu'on ne maîtrise pas. Le gabarit n'a d'ailleurs pas de quoi le faire —
  // `Notification` ne persiste pas le texte du message. Ce test fige l'invariant.
  it("ne peut pas divulguer le contenu d'un message", () => {
    const mail = mailCatalog(Locale.FR).notification(NotificationType.MESSAGE_RECEIVED, {
      actorName: "Léa",
      subjectLabel: "texte confidentiel du message",
      settingsUrl: null,
    });
    expect(mail.text).not.toContain("texte confidentiel");
    expect(mail.subject).not.toContain("texte confidentiel");
  });
});

describe("mailCatalog — gabarit d'invitation", () => {
  const PARAMS = { coachName: "Marc Keller", expiresInDays: 7, privacyUrl: null };

  /**
   * La CONSIGNE est le contenu de ce message (#390) : sans code à recopier, la seule chose à
   * faire est de s'inscrire avec l'adresse qui l'a reçu. Elle doit donc figurer dans les deux
   * corps — et le test le vérifie AUSSI sans lien, parce que c'est le cas où elle porte le message
   * toute seule.
   */
  it("porte la consigne d'adresse dans les deux corps, avec ou sans lien d'inscription", () => {
    const withLink = mailCatalog(Locale.FR).invitation({
      ...PARAMS,
      registerUrl: "https://app.cimavia.fr/register",
    });
    expect(withLink.text).toContain(fr.invitation.addressLine);
    expect(withLink.html).toContain("https://app.cimavia.fr/register");

    const withoutLink = mailCatalog(Locale.FR).invitation({ ...PARAMS, registerUrl: null });
    expect(withoutLink.text).toContain(fr.invitation.addressLine);
    expect(withoutLink.html).not.toContain("<a href");
  });

  // Plus de code nulle part (#390) : il n'y a plus rien à transmettre de la main à la main.
  it.each([fr, en])("ne parle plus de code", (strings) => {
    expect(strings.invitation.addressLine).not.toMatch(/code/i);
    expect(strings.invitation.expiry(7)).not.toMatch(/code/i);
  });

  /**
   * Le destinataire n'a AUCUN contexte — pas de compte, pas d'application, rien qui dise de qui
   * vient ce message. Le nom du coach est donc dans l'objet, et c'est ce qui distingue cet e-mail
   * d'un courrier non sollicité.
   */
  it.each([Locale.FR, Locale.EN])(
    "%s : nomme l'inviteur dans l'objet, et se replie sans mentir quand le nom manque",
    (locale) => {
      const named = mailCatalog(locale).invitation({ ...PARAMS, registerUrl: null });
      expect(named.subject).toContain("Marc Keller");
      expect(named.text).toContain("Marc Keller");

      const anonymous = mailCatalog(locale).invitation({
        ...PARAMS,
        coachName: null,
        registerUrl: null,
      });
      expect(anonymous.subject.length).toBeGreaterThan(0);
      expect(anonymous.subject).not.toContain("null");
      expect(anonymous.text).not.toContain("null");
    },
  );

  // Comme la validité du lien de réinitialisation : la durée annoncée est celle qu'on reçoit,
  // jamais une valeur réécrite dans le gabarit.
  it("interpole la durée de validité qu'on lui donne, dans les deux langues", () => {
    expect(
      mailCatalog(Locale.FR).invitation({ ...PARAMS, expiresInDays: 3, registerUrl: null }).text,
    ).toContain("3 jours");
    expect(
      mailCatalog(Locale.EN).invitation({ ...PARAMS, expiresInDays: 3, registerUrl: null }).text,
    ).toContain("3 days");
    expect(fr.invitation.expiry(1)).toContain("une journée");
    expect(en.invitation.expiry(1)).toContain("one day");
  });

  /**
   * Le message part vers une adresse dont on ne sait RIEN — elle peut appartenir à quelqu'un qui
   * n'a jamais entendu parler du produit. Il doit donc dire comment l'ignorer, et surtout ne rien
   * révéler en retour : recevoir cet e-mail n'apprend à personne d'autre qu'on l'a reçu.
   */
  it("dit comment l'ignorer, dans les deux langues", () => {
    expect(fr.invitation.ignore.length).toBeGreaterThan(0);
    expect(en.invitation.ignore.length).toBeGreaterThan(0);
    expect(en.invitation.ignore).not.toBe(fr.invitation.ignore);
  });
});

describe("mailCatalog — invitation d'une entreprise (#601, #602)", () => {
  const PARAMS = {
    role: InvitationRole.COACH,
    organizationName: "Fontainebleau Escalade",
    expiresInDays: 7,
    privacyUrl: null,
  };
  const ROLES = [InvitationRole.COACH, InvitationRole.ATHLETE];
  const LOCALES = [Locale.FR, Locale.EN];

  // Le destinataire n'a aucun contexte : le nom de l'entreprise est dans l'objet et dans le titre.
  it.each(LOCALES.flatMap((locale) => ROLES.map((role) => [locale, role] as const)))(
    "%s, %s : nomme l'entreprise dans l'objet et le corps",
    (locale, role) => {
      const mail = mailCatalog(locale).organizationInvitation({
        ...PARAMS,
        role,
        registerUrl: null,
      });

      expect(mail.subject).toContain("Fontainebleau Escalade");
      expect(mail.text).toContain("Fontainebleau Escalade");
      expect(mail.html).not.toContain("<a href");
    },
  );

  // Un athlète inscrit en Coach seul ne verrait jamais l'invitation : la case est celle du rôle.
  it("dit à l'athlète de cocher « Je m'entraîne », et où l'attend son invitation", () => {
    const mail = mailCatalog(Locale.FR).organizationInvitation({
      ...PARAMS,
      role: InvitationRole.ATHLETE,
      registerUrl: null,
    });

    expect(mail.text).toContain(fr.organizationInvitation.ATHLETE.addressLine);
    expect(fr.organizationInvitation.ATHLETE.addressLine).toContain("Je m'entraîne");
    expect(fr.organizationInvitation.ATHLETE.addressLine).toContain("Mes coachs");
    expect(en.organizationInvitation.ATHLETE.addressLine).toContain("I train");
  });

  /**
   * La consigne porte la case à cocher : un compte créé sans « Je coache » ne pourrait pas accepter
   * l'invitation. Elle figure avec ou sans lien d'inscription.
   */
  it("dit de s'inscrire avec cette adresse en cochant « Je coache »", () => {
    const mail = mailCatalog(Locale.FR).organizationInvitation({
      ...PARAMS,
      registerUrl: "https://app.cimavia.fr/register",
    });

    expect(mail.text).toContain(fr.organizationInvitation.COACH.addressLine);
    expect(fr.organizationInvitation.COACH.addressLine).toContain("Je coache");
    expect(en.organizationInvitation.COACH.addressLine).toContain("I coach");
    expect(mail.html).toContain("https://app.cimavia.fr/register");
  });

  it("annonce la durée qu'on lui donne, et comment l'ignorer", () => {
    const mail = mailCatalog(Locale.FR).organizationInvitation({
      ...PARAMS,
      expiresInDays: 3,
      registerUrl: null,
    });

    expect(mail.text).toContain("3 jours");
    expect(mail.text).toContain(fr.organizationInvitation.COACH.ignore);
  });
});

/**
 * L'information de la personne invitée (#943) : son adresse vient de l'inviteur, et RGPD art. 14
 * veut qu'elle sache dès ce premier message qui la traite, d'où elle vient et où lire le reste.
 */
describe("mailCatalog — information de la personne invitée (#943)", () => {
  const PRIVACY_URL = "https://app.cimavia.fr/legal/fr/privacy";
  const BASE = { expiresInDays: 7, registerUrl: null };
  const ORGANIZATION = {
    ...BASE,
    role: InvitationRole.ATHLETE,
    organizationName: "Fontainebleau Escalade",
  };

  // Les deux invitations, dans les deux langues : aucune ne doit partir sans l'information.
  const MAILS = [Locale.FR, Locale.EN].flatMap((locale) => [
    [
      `${locale}, coach`,
      (privacyUrl: string | null) =>
        mailCatalog(locale).invitation({ ...BASE, coachName: "Marc Keller", privacyUrl }),
      mailStringsFor(locale),
      "Marc Keller",
    ] as const,
    [
      `${locale}, entreprise`,
      (privacyUrl: string | null) =>
        mailCatalog(locale).organizationInvitation({ ...ORGANIZATION, privacyUrl }),
      mailStringsFor(locale),
      "Fontainebleau Escalade",
    ] as const,
  ]);

  it.each(MAILS)(
    "%s : nomme l'inviteur et lie la politique, dans le texte comme dans le html",
    (_, render, strings, inviter) => {
      const mail = render(PRIVACY_URL);

      expect(mail.text).toContain(strings.invitationPrivacy.notice(inviter));
      expect(mail.text).toContain(`${strings.invitationPrivacy.linkLabel} ${PRIVACY_URL}`);
      expect(mail.html).toContain(`<a href="${PRIVACY_URL}">${PRIVACY_URL}</a>`);
    },
  );

  // Sans WEB_URL, le paragraphe reste entier : il nomme la politique sans y mener.
  it.each(MAILS)(
    "%s : garde le paragraphe sans lien quand l'url manque",
    (_, render, strings, inviter) => {
      const mail = render(null);

      expect(mail.text).toContain(strings.invitationPrivacy.notice(inviter));
      expect(mail.text).not.toContain(strings.invitationPrivacy.linkLabel);
      expect(mail.html).not.toContain("<a href");
    },
  );

  // L'information suit la signature : le bouton d'inscription reste l'action du message.
  it("place l'information après la signature", () => {
    const mail = mailCatalog(Locale.FR).invitation({
      ...BASE,
      coachName: "Marc Keller",
      registerUrl: "https://app.cimavia.fr/register",
      privacyUrl: PRIVACY_URL,
    });

    expect(mail.text.indexOf(fr.common.signature)).toBeLessThan(mail.text.indexOf(PRIVACY_URL));
    expect(mail.html.indexOf(fr.common.signature)).toBeLessThan(mail.html.indexOf(PRIVACY_URL));
  });

  // Un Coach sans nom lisible : la phrase dit quand même d'où vient l'adresse, sans « null ».
  it.each([fr, en])("se replie sur une source générique sans nom d'inviteur", (strings) => {
    const notice = strings.invitationPrivacy.notice(null);

    expect(notice).not.toContain("null");
    expect(notice).not.toBe(strings.invitationPrivacy.notice("Marc Keller"));
  });

  it("ne laisse aucun texte identique d'une langue à l'autre", () => {
    expect(en.invitationPrivacy.notice(null)).not.toBe(fr.invitationPrivacy.notice(null));
    expect(en.invitationPrivacy.linkLabel).not.toBe(fr.invitationPrivacy.linkLabel);
  });
});
