import { Injectable, type OnApplicationShutdown } from "@nestjs/common";
import { InjectPinoLogger, type PinoLogger } from "nestjs-pino";
import { PendingTasks } from "../../util/pending-tasks.util";
import { type MailMessage, MailService } from "./mail.service";

/**
 * Envoie un e-mail SANS que la requête qui le demande l'attende (#924).
 *
 * Pour les e-mails qui ne partent que selon qu'un compte existe : le lien de réinitialisation, le
 * lien de vérification, l'avis « adresse déjà inscrite », l'invitation. La réponse HTTP est la même
 * dans les deux cas, mais l'attendre lui faisait payer l'aller-retour SMTP (connexion, TLS, envoi)
 * d'un seul côté — des centaines de millisecondes, de quoi deviner, depuis l'extérieur, quelles
 * adresses ont un compte.
 *
 * Détaché ICI, et pas par `advanced.backgroundTasks` de Better Auth : `/send-verification-email`
 * appelle son callback sans passer par ce mécanisme, et il aurait mis en arrière-plan avec l'avis
 * l'effacement du mot de passe d'un compte jamais confirmé (`onExistingUserSignUp`). Voir l'encadré
 * « Tranché en #924 ».
 *
 * `MailService.send` absorbe et journalise déjà ses échecs ; ce qui lui échapperait est journalisé
 * ici (Pino → Axiom, et Sentry par son intégration Pino).
 */
@Injectable()
export class MailDispatcher implements OnApplicationShutdown {
  private readonly pending: PendingTasks;

  constructor(
    @InjectPinoLogger(MailDispatcher.name) logger: PinoLogger,
    private readonly mail: MailService,
  ) {
    this.pending = new PendingTasks((error) => {
      logger.error({ err: error }, "Échec d'un e-mail parti après la réponse");
    });
  }

  /**
   * `onSettled` reçoit ce qu'a rendu `MailService.send` — `false` pour un envoi qui n'est pas
   * parti — pour qui doit défaire ce qu'il avait réservé en l'attendant (le plafond des avis).
   */
  dispatch(message: MailMessage, onSettled?: (sent: boolean) => void): void {
    this.pending.run(this.mail.send(message).then(onSettled));
  }

  /** Attend les e-mails DÉJÀ partis — voir `PendingTasks.settled`. */
  async settled(): Promise<void> {
    await this.pending.settled();
  }

  /**
   * Un redémarrage de l'API laisse finir un e-mail en route.
   *
   * À l'ARRÊT de l'application, pas à la destruction du module : Nest détruit les modules AVANT de
   * fermer le serveur HTTP, et une requête encore servie à ce moment lancerait un envoi que plus
   * personne n'attendrait — un 200 sans e-mail. Après la fermeture du serveur, plus aucune requête
   * ne peut en lancer : l'attente voit tout. Rien à lire en base, l'envoi a tout reçu en partant :
   * Prisma déjà déconnecté n'y change rien.
   *
   * La borne est le délai de grâce du conteneur ; un fournisseur lent au même moment y perd son
   * envoi (dette AV-4).
   */
  async onApplicationShutdown(): Promise<void> {
    await this.settled();
  }
}
