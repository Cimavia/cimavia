import { Module } from "@nestjs/common";
import { ErasureModule } from "../erasure/erasure.module";
import { StorageModule } from "../infra/storage/storage.module";
import { ReminderController } from "./controller/reminder.controller";
import { ReminderTickController } from "./controller/reminder-tick.controller";
import { ReminderService } from "./service/reminder.service";
import { ReminderTickService } from "./service/reminder-tick.service";

/**
 * Rappels (#44) — outil privé du coach, création manuelle.
 *
 * `ReminderService` est exporté pour trois appelants hors module, et aucun autre :
 * - `PlanService`, qui purge les rappels d'un cycle supprimé dans SA transaction ;
 * - `InvoiceService`, qui clôt le rappel « en retard » d'une facture réglée ou annulée (#349) ;
 * - le centre de notifications (#51), qui fait remonter les rappels dus.
 *
 * Deux imports, pour le tick : le stockage, dont il vide la file des objets à retirer (#256), et
 * l'effacement, qui purge à son passage les données périmées (#944). Les cycles et les factures
 * sont lus par des requêtes scopées sur `TENANT_PRISMA`, pas via `PlanService`/`InvoiceService` —
 * ce qui évite un cycle de modules avec `PlanModule` et `InvoiceModule`, qui dépendent de celui-ci.
 */
@Module({
  imports: [StorageModule, ErasureModule],
  // `ReminderTickController` est à part de `ReminderController` : celui-ci porte la capacité coach
  // au niveau classe, le tick n'a aucun acteur (cf. son en-tête).
  controllers: [ReminderController, ReminderTickController],
  providers: [ReminderService, ReminderTickService],
  exports: [ReminderService],
})
export class ReminderModule {}
