import type { EmailableNotificationType, InvitationRole, ReminderReason } from "@cmv/shared";
import { isLocale, Locale } from "@cmv/shared";
import { en } from "./locale/en";
import { fr } from "./locale/fr";

/**
 * Catalogue serveur : les textes des messages transactionnels et des push (#937), par langue.
 *
 * **Pourquoi pas i18next** — l'API n'est pas une UI. Elle rend une poignée de gabarits, jamais
 * dans un contexte de requête utilisateur (Better Auth appelle `sendResetPassword` sans que
 * personne ne soit authentifié), et l'image dépasse déjà 1 Go (dette P7-1). Un objet typé donne
 * plus : une clé oubliée en anglais casse le `satisfies` à la compilation, là où i18next l'aurait
 * laissée passer jusqu'au premier envoi.
 *
 * **Chaque texte part dans la langue de son destinataire**, `User.locale`, que l'inscription
 * prend à l'appareil et que l'écran de compte règle (#88). Seule exception, l'invitation part dans
 * celle de l'inviteur (#951) : l'invité n'a pas encore de compte.
 *
 * **Aucune couleur dans le rendu**, et ce n'est pas un oubli : la règle dure n°3 interdit tout
 * `#xxxxxx` hors `@cmv/tokens`, un client mail ne lit aucune classe Tailwind, et la palette est
 * sombre par construction — `text.hi` est illisible sur le fond blanc d'un client mail, que Gmail
 * et Outlook réinversent de toute façon en mode sombre. Un message sans couleur rend correctement
 * partout.
 */

// Sortie en constante plutôt qu'inline : la pile contient des apostrophes, illisibles au milieu
// d'un gabarit. Volontairement courte — un client mail qui ne connaît aucune de ces polices tombe
// sur `sans-serif`, ce qui est le bon résultat.
const FONT_STACK = "-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif";

export type MailTemplate = {
  subject: string;
  text: string;
  html: string;
};

/**
 * Les textes d'une langue. `code` en fait partie parce que le gabarit en a besoin : c'est lui qui
 * remplit `<html lang>`, dont dépend la prononciation par un lecteur d'écran et la césure.
 */
/**
 * Ce qu'une notification a pour dire son événement : un acteur et un sujet, tous deux nullables.
 *
 * Ce sont EXACTEMENT les paramètres persistés par `Notification` (#48) — l'e-mail ne dira donc
 * jamais rien de plus que ce que le centre affiche, et n'a aucune donnée à collecter en plus.
 *
 * Chaque gabarit traite le `null` comme « pas de sujet à nommer », jamais comme une chaîne vide :
 * une phrase avec des guillemets vides serait pire qu'une phrase générique bien tournée.
 */
export type NotificationMailParams = {
  actorName: string | null;
  subjectLabel: string | null;
};

/**
 * Ce qu'une invitation a pour se présenter : QUI invite (#146). Plus de code depuis #390 : c'est
 * l'adresse qui reçoit le message qui fait le verrou.
 *
 * `coachName` est nullable et chaque gabarit a donc deux formulations, comme les notifications :
 * un nom introuvable ne doit pas empêcher l'e-mail de partir — c'est la seule chose qui atteindra
 * jamais cette adresse, personne n'ayant de compte pour lire autre chose.
 */
export type InvitationMailParams = {
  coachName: string | null;
  /** Durée de validité réelle, passée par l'appelant — jamais réécrite ici (cf. `resetPassword`). */
  expiresInDays: number;
};

export type MailStrings = {
  code: Locale;
  common: {
    signature: string;
    linkFallback: string;
    /** Pied de page. Omis quand `WEB_URL` n'est pas configurée — le message part quand même. */
    manageNotifications: string;
    /** Durée de validité d'un lien à usage unique : réinitialisation et vérification d'adresse. */
    linkExpiry: (hours: number) => string;
  };
  resetPassword: {
    subject: string;
    heading: string;
    intro: string;
    cta: string;
    ignore: string;
  };
  /**
   * Vérification de l'adresse, juste après l'inscription (#270). Sans elle, le compte ne se
   * connecte pas : c'est ce qui prouve que l'inscrit possède l'adresse sur laquelle reposent les
   * invitations.
   */
  verifyEmail: {
    subject: string;
    heading: string;
    intro: string;
    cta: string;
    ignore: string;
  };
  /**
   * Quelqu'un a voulu s'inscrire avec une adresse qui a DÉJÀ un compte (#270). L'inscription lui a
   * répondu comme à une adresse neuve — c'est ce qui empêche de deviner quelles adresses sont
   * inscrites —, c'est donc ici, dans la boîte du propriétaire, que l'information arrive. Deux
   * lecteurs possibles : celui qui a oublié son compte, et celui dont on vient d'essayer l'adresse.
   */
  existingAccount: {
    subject: string;
    heading: string;
    intro: string;
    hint: string;
    cta: string;
    ignore: string;
  };
  /** La confirmation d'une suppression de compte (#256), aussi l'alerte si ce n'était pas lui. */
  accountErased: {
    subject: string;
    heading: string;
    intro: string;
    backups: string;
    notYou: string;
  };
  /**
   * Même déclencheur, sur une adresse dont le compte n'a JAMAIS été confirmé (#270). Son mot de
   * passe vient d'être effacé : rien ne prouve que celui qui l'a choisi possède l'adresse, et le
   * garder laisserait un lien de confirmation ouvert par le vrai propriétaire valider le compte
   * d'un autre. Le propriétaire choisit donc le sien — et la réinitialisation, qui passe par sa
   * boîte, confirme l'adresse au passage.
   */
  pendingAccount: {
    subject: string;
    heading: string;
    intro: string;
    hint: string;
    cta: string;
    ignore: string;
  };
  /**
   * Invitation d'un athlète qui n'a pas encore de compte (#146) — le SEUL e-mail du produit adressé
   * à quelqu'un qui n'en est pas encore utilisateur.
   *
   * Deux conséquences sur la rédaction. La **consigne** est le contenu, pas un détail : s'inscrire
   * avec l'adresse qui a reçu le message, la seule à laquelle l'invitation apparaîtra (#390). Elle
   * doit rester lisible même quand `WEB_URL` n'est pas configurée et que le lien disparaît. Et le message dit **qui invite**, parce que le destinataire n'a aucun
   * autre contexte — contrairement à toutes les notifications, qui s'adressent à quelqu'un qui
   * connaît déjà son coach.
   */
  invitation: {
    subject: (coachName: string | null) => string;
    heading: string;
    intro: (coachName: string | null) => string;
    addressLine: string;
    expiry: (days: number) => string;
    cta: string;
    ignore: string;
  };
  /**
   * Invitation d'une entreprise, vers une adresse SANS compte : à rejoindre son équipe de Coachs
   * (#601), ou à devenir l'un de ses athlètes (#602). Même consigne que `invitation` — s'inscrire
   * avec cette adresse —, plus la case à cocher : seul un compte qui porte la capacité du rôle
   * peut accepter. Le nom de l'entreprise n'est pas nullable : c'est elle qui émet, depuis sa
   * session, et son nom est celui de son compte. L'échéance reprend `invitation.expiry`.
   *
   * Un texte par rôle, en `Record` : un rôle ajouté ne compile plus tant que ses textes manquent.
   */
  organizationInvitation: Record<
    InvitationRole,
    {
      subject: (organizationName: string) => string;
      heading: (organizationName: string) => string;
      intro: (organizationName: string) => string;
      addressLine: string;
      cta: string;
      ignore: string;
    }
  >;
  /**
   * L'information de la personne invitée (#943), en pied des deux invitations. Son adresse vient
   * de celui qui l'invite, pas d'elle : RGPD art. 14 veut qu'elle sache, dès ce premier message,
   * qui la traite, d'où elle vient et pourquoi. L'essentiel ici, le détail dans la politique — et
   * pas la durée de conservation, que la politique porte seule : #944 la changera, et l'e-mail
   * finirait par la contredire.
   */
  invitationPrivacy: {
    /** L'inviteur : un Coach, nullable, ou une entreprise. Le paragraphe se lit sans le lien. */
    notice: (inviterName: string | null) => string;
    /** Précède l'URL de la politique, ponctuation comprise — elle diffère d'une langue à l'autre. */
    linkLabel: string;
  };
  /**
   * Un gabarit par type envoyable. `Record<EmailableNotificationType, …>` et non un objet libre :
   * élargir `EMAILABLE_NOTIFICATION_TYPES` ne compile plus tant que les textes manquent, dans LES
   * DEUX langues.
   */
  notification: Record<
    EmailableNotificationType,
    (params: NotificationMailParams) => { subject: string; heading: string; body: string }
  >;
  push: PushStrings;
};

/** Ce qu'affiche un push : son titre et son corps. */
export type PushText = { title: string; body: string };

/** Le nom de l'athlète qui débriefe, et la séance débriefée. */
type FeedbackPushParams = { athleteName: string | null; sessionTitle: string };

/**
 * Les textes du push (#937), dans la langue de son DESTINATAIRE. Ils vivent ici plutôt que dans
 * `NotificationService` pour la raison qui a fait ce catalogue (#63) : aucun client ne traduit au
 * moment de la livraison, le texte part rendu. Une entrée par ÉVÉNEMENT et non par type : le dépôt
 * et le complément d'un débrief partagent un type, le décalage d'un cycle a ses propres paramètres.
 *
 * Un nom nullable a sa formule de repli ICI, pas chez l'appelant : « Un de tes athlètes » est de la
 * langue, comme le reste de la phrase.
 */
export type PushStrings = {
  planPublished: (planTitle: string) => PushText;
  planUpdated: (sessionTitle: string) => PushText;
  planSessionsReordered: PushText;
  planRescheduled: (params: {
    planTitle: string;
    weeks: number;
    fromWeekNumber: number;
  }) => PushText;
  planSessionAdded: (sessionTitle: string) => PushText;
  planSessionRemoved: (sessionTitle: string) => PushText;
  feedbackReceived: (params: FeedbackPushParams) => PushText;
  feedbackCompleted: (params: FeedbackPushParams) => PushText;
  messageReceived: (senderName: string | null) => PushText;
  invoiceIssued: PushText;
  invitationReceived: (inviterName: string | null) => PushText;
  organizationInvitationReceived: (organizationName: string | null) => PushText;
  organizationCoachJoined: (params: {
    coachName: string | null;
    organizationName: string | null;
  }) => PushText;
  relationEndedByCoach: (coachName: string | null) => PushText;
  relationEndedByAthlete: (athleteName: string | null) => PushText;
  invitationAccepted: (athleteName: string | null) => PushText;
  invitationDeclined: (athleteName: string | null) => PushText;
  /**
   * Un rappel dû : titre générique, et en corps la note du coach ou, sans note, son motif. Un
   * `Record` : un motif ajouté ne compile plus tant que ses deux textes manquent.
   */
  reminder: { title: string; reason: Record<ReminderReason, string> };
};

export type ResetPasswordParams = {
  url: string;
  /** Durée de validité réelle du jeton, passée par l'appelant — jamais réécrite ici, sous peine
   * de mentir au premier ajustement (même principe que les plafonds médias de `@cmv/shared`). */
  expiresInHours: number;
};

export type ExistingAccountMailInput = {
  /** Lien vers la connexion. `null` quand `WEB_URL` n'est pas configurée — la consigne reste. */
  loginUrl: string | null;
};

export type PendingAccountMailInput = {
  /** Lien vers « mot de passe oublié ». `null` sans `WEB_URL` — la consigne reste. */
  forgotPasswordUrl: string | null;
};

export type NotificationMailInput = NotificationMailParams & {
  /** Lien « gérer mes notifications ». `null` quand `WEB_URL` n'est pas configurée. */
  settingsUrl: string | null;
};

/**
 * La politique de confidentialité, dans la langue de l'e-mail. `null` sans `WEB_URL` : le
 * paragraphe d'information part seul, il nomme la politique sans y mener.
 */
type PrivacyMailInput = { privacyUrl: string | null };

export type InvitationMailInput = InvitationMailParams &
  PrivacyMailInput & {
    /** Lien vers l'inscription. `null` quand `WEB_URL` n'est pas configurée — la consigne reste. */
    registerUrl: string | null;
  };

export type OrganizationInvitationMailInput = PrivacyMailInput & {
  /** Ce que l'invité deviendra : Coach de l'entreprise, ou l'un de ses athlètes. */
  role: InvitationRole;
  organizationName: string;
  /** Durée de validité réelle, passée par l'appelant — jamais réécrite ici. */
  expiresInDays: number;
  /** Lien vers l'inscription. `null` quand `WEB_URL` n'est pas configurée — la consigne reste. */
  registerUrl: string | null;
};

export type MailCatalog = {
  resetPassword(params: ResetPasswordParams): MailTemplate;
  /** Même forme que la réinitialisation : un lien à usage unique et sa durée réelle. */
  verifyEmail(params: ResetPasswordParams): MailTemplate;
  existingAccount(params: ExistingAccountMailInput): MailTemplate;
  pendingAccount(params: PendingAccountMailInput): MailTemplate;
  notification(type: EmailableNotificationType, params: NotificationMailInput): MailTemplate;
  invitation(params: InvitationMailInput): MailTemplate;
  organizationInvitation(params: OrganizationInvitationMailInput): MailTemplate;
  accountErased(): MailTemplate;
};

// `Record<Locale, …>` et non un objet libre : ajouter une valeur à `Locale` sans écrire son
// catalogue devient une erreur de compilation, pas un e-mail en français chez un anglophone.
const STRINGS: Record<Locale, MailStrings> = {
  [Locale.FR]: fr,
  [Locale.EN]: en,
};

/**
 * Les textes de la langue demandée, français par défaut.
 *
 * Le repli ne contredit pas la règle « nullable, pas de fallback silencieux » : une locale n'est
 * pas une donnée métier manquante dont l'absence signifierait quelque chose, c'est un réglage
 * d'affichage dont la base garantit déjà le défaut (`User.locale @default("fr")`). Un e-mail sans
 * langue résolue n'a pas de « — » à afficher : il doit partir.
 */
export function mailStringsFor(locale: string | null | undefined): MailStrings {
  return locale != null && isLocale(locale) ? STRINGS[locale] : STRINGS[Locale.FR];
}

/** Les textes du push dans la langue demandée, avec le même repli que les e-mails. */
export function pushStringsFor(locale: string | null | undefined): PushStrings {
  return mailStringsFor(locale).push;
}

export function mailCatalog(locale: string | null | undefined): MailCatalog {
  const strings = mailStringsFor(locale);
  function render(subject: string, body: MailBody): MailTemplate {
    return { subject, text: renderText(body, strings), html: renderHtml(body, strings) };
  }
  /**
   * Les deux avis d'inscription sur une adresse déjà prise (#270) : la consigne AVANT le lien, pour
   * qu'elle reste seule debout quand `WEB_URL` manque.
   */
  function accountNotice(notice: MailStrings["existingAccount"], url: string | null) {
    return render(notice.subject, {
      heading: notice.heading,
      paragraphs: [notice.intro, notice.hint, notice.ignore],
      ...(url != null && { cta: notice.cta, url }),
    });
  }
  function invitationFooter(inviterName: string | null, privacyUrl: string | null): MailFooter {
    return {
      paragraph: strings.invitationPrivacy.notice(inviterName),
      ...(privacyUrl != null && { label: strings.invitationPrivacy.linkLabel, url: privacyUrl }),
    };
  }
  return {
    accountErased: () =>
      render(strings.accountErased.subject, {
        heading: strings.accountErased.heading,
        paragraphs: [
          strings.accountErased.intro,
          strings.accountErased.backups,
          strings.accountErased.notYou,
        ],
      }),
    resetPassword: ({ url, expiresInHours }) =>
      render(strings.resetPassword.subject, {
        heading: strings.resetPassword.heading,
        paragraphs: [
          strings.resetPassword.intro,
          strings.common.linkExpiry(expiresInHours),
          strings.resetPassword.ignore,
        ],
        cta: strings.resetPassword.cta,
        url,
      }),
    verifyEmail: ({ url, expiresInHours }) =>
      render(strings.verifyEmail.subject, {
        heading: strings.verifyEmail.heading,
        paragraphs: [
          strings.verifyEmail.intro,
          strings.common.linkExpiry(expiresInHours),
          strings.verifyEmail.ignore,
        ],
        cta: strings.verifyEmail.cta,
        url,
      }),
    existingAccount: ({ loginUrl }) => accountNotice(strings.existingAccount, loginUrl),
    pendingAccount: ({ forgotPasswordUrl }) =>
      accountNotice(strings.pendingAccount, forgotPasswordUrl),
    invitation: ({ registerUrl, privacyUrl, coachName, expiresInDays }) => {
      const body = {
        heading: strings.invitation.heading,
        paragraphs: [
          strings.invitation.intro(coachName),
          // La consigne AVANT le lien : c'est elle le contenu du message, et elle reste seule
          // debout quand `WEB_URL` n'est pas configurée.
          strings.invitation.addressLine,
          strings.invitation.expiry(expiresInDays),
          strings.invitation.ignore,
        ],
        ...(registerUrl != null && { cta: strings.invitation.cta, url: registerUrl }),
        footer: invitationFooter(coachName, privacyUrl),
      };
      return render(strings.invitation.subject(coachName), body);
    },
    organizationInvitation: ({
      role,
      registerUrl,
      privacyUrl,
      organizationName,
      expiresInDays,
    }) => {
      const texts = strings.organizationInvitation[role];
      return render(texts.subject(organizationName), {
        heading: texts.heading(organizationName),
        paragraphs: [
          texts.intro(organizationName),
          // La consigne avant le lien, comme pour l'invitation d'un athlète.
          texts.addressLine,
          strings.invitation.expiry(expiresInDays),
          texts.ignore,
        ],
        ...(registerUrl != null && { cta: texts.cta, url: registerUrl }),
        footer: invitationFooter(organizationName, privacyUrl),
      });
    },
    notification: (type, { settingsUrl, ...params }) => {
      const template = strings.notification[type](params);
      const body = {
        heading: template.heading,
        paragraphs: [template.body],
        // Pas de lien vers l'ENTITÉ : l'API devrait pour cela porter la table de routage des
        // clients, qui diffèrent (le builder est web-only, le planning de l'athlète est mobile) et
        // qui changent sans elle. Le seul lien est celui des réglages, quand il est configuré.
        ...(settingsUrl != null && { cta: strings.common.manageNotifications, url: settingsUrl }),
      };
      return {
        subject: template.subject,
        text: renderText(body, strings),
        html: renderHtml(body, strings),
      };
    },
  };
}

/**
 * `cta` et `url` vont ENSEMBLE ou pas du tout : un libellé de lien sans adresse ne se rend pas, une
 * adresse sans libellé ne se lit pas. Le couple est donc optionnel d'un bloc.
 */
type MailBody = {
  heading: string;
  paragraphs: readonly string[];
  footer?: MailFooter;
} & ({ cta: string; url: string } | { cta?: undefined; url?: undefined });

/**
 * Ce qui suit la signature, en petit : une information, pas une action — son lien n'est pas le
 * bouton du message. `label` et `url` vont ensemble, comme `cta` et `url` : sans `WEB_URL`, le
 * paragraphe reste seul.
 */
type MailFooter = { paragraph: string } & (
  | { label: string; url: string }
  | { label?: undefined; url?: undefined }
);

/**
 * Échappement HTML, `&` en premier — sinon les entités produites juste après seraient
 * ré-échappées. Ce n'est pas une précaution de principe : une URL Better Auth porte
 * `?token=…&callbackURL=…`, et un `&` brut dans un attribut `href` peut être relu comme le début
 * d'une entité par un client mail — le jeton arriverait tronqué, et le lien ne marcherait « que
 * parfois ».
 */
function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Version texte : servie telle quelle aux clients qui refusent le HTML, et c'est aussi elle que
// lisent les filtres anti-spam — un message sans partie texte est plus souvent classé indésirable.
function renderText(body: MailBody, strings: MailStrings): string {
  return [
    body.heading,
    body.paragraphs.join("\n\n"),
    ...(body.url != null ? [`${body.cta} : ${body.url}`] : []),
    strings.common.signature,
    ...(body.footer != null ? [renderFooterText(body.footer)] : []),
  ].join("\n\n");
}

function renderFooterText(footer: MailFooter): string {
  return footer.url == null
    ? footer.paragraph
    : `${footer.paragraph}\n${footer.label} ${footer.url}`;
}

function renderHtml(body: MailBody, strings: MailStrings): string {
  const paragraphs = body.paragraphs
    .map((text) => `<p style="margin:0 0 12px">${escapeHtml(text)}</p>`)
    .join("");
  return [
    `<!doctype html><html lang="${strings.code}"><head><meta charset="utf-8">`,
    `<meta name="viewport" content="width=device-width"><title>${escapeHtml(body.heading)}</title></head>`,
    `<body style="margin:0;padding:24px;font-family:${FONT_STACK};line-height:1.5">`,
    `<div style="max-width:520px;margin:0 auto">`,
    `<h1 style="font-size:20px;margin:0 0 16px">${escapeHtml(body.heading)}</h1>`,
    paragraphs,
    body.url == null ? "" : renderLink(body.url, body.cta, strings),
    `<p style="margin:0;font-size:13px">${escapeHtml(strings.common.signature)}</p>`,
    body.footer == null ? "" : renderFooterHtml(body.footer),
    `</div></body></html>`,
  ].join("");
}

/**
 * L'URL est le texte même du lien : on lit où il mène avant de cliquer, sans la répéter dessous
 * comme `renderLink` le fait pour un bouton.
 */
function renderFooterHtml(footer: MailFooter): string {
  const paragraph = `<p style="margin:24px 0 0;font-size:12px">${escapeHtml(footer.paragraph)}</p>`;
  if (footer.url == null) return paragraph;
  const href = escapeHtml(footer.url);
  return `${paragraph}<p style="margin:4px 0 0;font-size:12px;word-break:break-all">${escapeHtml(footer.label)} <a href="${href}">${href}</a></p>`;
}

/**
 * Le lien, puis son adresse répétée en clair juste dessous.
 *
 * La répétition n'est pas une maladresse : certains clients mail n'affichent pas les liens
 * cliquables, et un destinataire méfiant doit pouvoir LIRE où on l'envoie avant de cliquer — ce
 * qui compte d'autant plus sur un lien de réinitialisation de mot de passe.
 */
function renderLink(url: string, cta: string, strings: MailStrings): string {
  const href = escapeHtml(url);
  return [
    `<p style="margin:24px 0"><a href="${href}" style="font-weight:bold">${escapeHtml(cta)}</a></p>`,
    `<p style="margin:0 0 4px;font-size:13px">${escapeHtml(strings.common.linkFallback)}</p>`,
    `<p style="margin:0 0 24px;font-size:13px;word-break:break-all">${href}</p>`,
  ].join("");
}
