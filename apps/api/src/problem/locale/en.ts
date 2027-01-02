import type { CatalogIn } from "@cmv/shared";
import type { fr } from "./fr";

export const en: CatalogIn<typeof fr> = {
  "access.itemsNotFound": "One or more items can't be found",
  "access.notYourColleague":
    "You can only set access for a Coach in your companies, other than yourself",
  "access.notYourCompany": "You can only give access to a company you're a member of",
  "access.ownerDeletes": "Only the owner can delete this item",
  "access.ownerReassigns": "Only the owner can hand this plan over to another athlete",
  "access.ownerShares": "Only the owner can manage access to this item",
  "access.readOnly": "Read-only access: you can't edit this item",
  "account.busy": "Your account was just used elsewhere: try again in a moment",
  "account.notFound": "Account not found",
  "account.outOfPurge": "Account confirmed or updated since: not due for clean-up",
  "account.photoChanged":
    "Your profile photo was just changed from another device: check it, then try again if needed",
  "account.tooManyAttempts": "Too many attempts: try again later",
  "account.wrongPassword": "Incorrect password",
  "athlete.notYours": "This athlete isn't one of yours",
  "athlete.unknown": "Unknown athlete",
  "capability.activeAthletes": "Athletes are still linked to this coach",
  "capability.activeCoach": "This athlete is still linked to a coach",
  "capability.asInvalid": ({ param }: { param: string }) =>
    `${param}: expected “coach” or “athlete”`,
  "capability.asRequired": ({ param }: { param: string }) =>
    `${param} required: this account has both roles, specify “coach” or “athlete”`,
  "capability.athleteOnly": "Only athletes can do this",
  "capability.coachOnly": "Only Coaches can do this",
  "capability.coachOrAthleteOnly": "Only Coaches and athletes can do this",
  "capability.company": "a Company account neither coaches nor trains",
  "capability.companyOnly": "Only Company accounts can do this",
  "company.alreadyAthlete": "You're already an athlete in this company",
  "company.alreadyMember": "You're already a member of this company",
  "company.athleteAlreadyFollowed": "Your company already coaches this athlete",
  "company.coachAlreadyMember": "This coach is already a member of your company",
  "composition.keyFromTemplate": "A new exercise can't reuse a key from the template session",
  "composition.locked": "The structure is locked in a planned session",
  "composition.notACopy": ({ id }: { id: string }) =>
    `Session ${id} isn't a copy of this template session`,
  "composition.refused": ({ date, reason }: { date: string; reason: string }) =>
    `The session on ${date} refuses this change (${reason})`,
  "conversation.notFound": "Conversation not found",
  "conversation.unknownParticipant": "Unknown participant",
  "conversation.withSelf": "You can't open a thread with yourself",
  "dosage.composition": "Dosage doesn't change the session's composition",
  "dosage.lostMetric": "A custom metric without a definition can't be dosed",
  "dosage.removedBlock": "A removed block can't be dosed",
  "exercise.citedMeanwhile": "A session has just used this exercise: try deleting it again",
  "exercise.documentNotFound": "Document not found",
  "exercise.foreignImage": "The instructions use an image that doesn't belong to this exercise",
  "exercise.notFound": "Exercise not found",
  "exercise.unknown": "One or more exercises are unknown",
  "exercise.usedInSessions": ({ count }: { count: number }) =>
    `Exercise used in ${count} ${count === 1 ? "session" : "sessions"}: remove it from there first`,
  "feedback.mediaNotFound": "Media not found",
  "feedback.misfitBlocks": ({ ids }: { ids: readonly string[] }) =>
    `The tracking ticks a box the block doesn't have: ${ids.join(", ")}`,
  "feedback.notFound": "Feedback not found",
  "feedback.photoQuota": ({ max }: { max: number }) => `At most ${max} photos per feedback`,
  "feedback.unknownBlocks": ({ ids }: { ids: readonly string[] }) =>
    `The tracking lists a block that isn't in this session: ${ids.join(", ")}`,
  "feedback.videoQuota": ({ max }: { max: number }) => `At most ${max} videos per feedback`,
  "feedback.voiceQuota": ({ max }: { max: number }) => `At most ${max} voice notes per feedback`,
  "follow.ended": "This coaching has ended",
  "invitation.alreadyUsed": "Invitation already used",
  "invitation.expired": "Invitation expired",
  "invitation.notFound": "Invitation not found",
  "invitation.notFoundOrUsed": "Invitation not found or already used",
  "invitation.onlyDeclinedRemoved": "Only a declined invitation can be cleared",
  "invitation.onlyPendingRevoked": "Only a pending invitation can be withdrawn",
  "invitation.ownCoach": "You can't be your own coach",
  "invitation.revokedByCoach": "Invitation withdrawn by the coach",
  "invitation.revokedByCompany": "Invitation withdrawn by the company",
  "invoice.athleteRequired":
    "This cycle has billing filled in: assign it to another athlete rather than leaving it without a recipient",
  "invoice.cancelledIsFinal": "Invoice cancelled: its status can no longer change",
  "invoice.chooseAthlete": "Choose this cycle's athlete before filling in its billing",
  "invoice.documentBlocksAthlete":
    "A supporting document is attached to this cycle's billing: remove it before changing the athlete",
  "invoice.documentForAnotherAthlete":
    "The attached supporting document was prepared for another athlete: remove or replace it before publishing",
  "invoice.frozen": "Cycle already published: its billing is frozen",
  "invoice.notFound": "Invoice not found",
  "invoice.onlyPendingCancelled": "Only an invoice awaiting payment can be cancelled",
  "invoice.requiredToPublish": "Fill in the billing before publishing the cycle",
  "invoice.saveBeforeDocument": "Save the billing before attaching a PDF",
  "invoice.selfCoached": "A cycle you write for yourself can't be billed",
  "message.foreignFeedback": "This feedback isn't part of this thread",
  "message.foreignSession": "This session isn't part of this thread",
  "message.unknownFeedback": "Unknown feedback",
  "message.unknownSession": "Unknown session",
  "metric.nameTaken": "A metric already has this name",
  "metric.notFound": "Metric not found",
  "metric.notInCatalog":
    "A custom metric used here doesn't exist in the catalogue of the exercise's owner",
  "notification.foreignDevice": "This device is registered to another account",
  "notification.notFound": "Notification not found",
  "page.unreadableCursor": "Unreadable page cursor",
  "plan.alreadyPublished": "Plan already published",
  "plan.chooseAthlete": "Choose this cycle's athlete before publishing it",
  "plan.coachNotFollowing": "This Coach doesn't coach this cycle's athlete",
  "plan.copyOnItself": "A week can't be copied onto itself",
  "plan.cycleNotFound": "Cycle not found",
  "plan.dateOutOfCycle": ({ date }: { date: string }) =>
    `The date ${date} isn't in any week of the cycle`,
  "plan.dateOutOfWeek": ({ date, week }: { date: string; week: number }) =>
    `The date ${date} isn't in week ${week} of the cycle`,
  "plan.foreignSession": ({ id }: { id: string }) => `Session ${id} doesn't belong to this cycle`,
  "plan.neverEarlier":
    "A published cycle can't be brought forward: it can only be postponed to a later date",
  "plan.noOtherCoach": "Nobody else in this company coaches this cycle's athlete",
  "plan.noWeek": "A cycle without weeks has nothing to publish",
  "plan.notFound": "Plan not found",
  "plan.orderIncomplete": "The order must list ALL the sessions already set on that day",
  "plan.publishedHeader":
    "The header of a published cycle can no longer be rewritten: its athlete trains on it",
  "plan.publishedKeepsAthlete":
    "The recipient of a published cycle can no longer change: they've already been notified",
  "plan.publishedKeepsWeeks":
    "A published cycle can no longer lose weeks: its athlete trains on it",
  "plan.publishedNoCopy": "A published cycle can't receive a copy",
  "plan.publishedNotDeleted":
    "A published cycle can no longer be deleted: its invoice has been issued and its athlete trains on it",
  "plan.sessionHasFeedback":
    "The athlete has given feedback on this session: it can no longer be deleted, but you can still edit it",
  "plan.sessionListedTwice": "A session is listed twice in the requested order",
  "plan.sessionNotFound": "Planned session not found",
  "plan.settled":
    "A session in this cycle is already done or skipped: the whole cycle can no longer be postponed",
  "plan.tooManyWeeks": ({ max }: { max: number }) => `A cycle can't be longer than ${max} weeks`,
  "plan.unknownSourceWeek": "Unknown source week",
  "plan.unknownTemplate": "Unknown template session",
  "plan.weekNotFound": "Week not found",
  "plan.weeksSettled":
    "A session from this week onwards is already done or skipped: the following weeks can no longer be moved",
  "relation.alreadyFollowed": "This coach already coaches you",
  "relation.coachedByCompanyAthlete":
    "An athlete in this company already coaches you, directly or not",
  "relation.cycle": "This link would create a loop with your own athletes",
  "relation.notFound": "Link not found",
  "reminder.notFound": "Reminder not found",
  "reminder.targetNotFound": "The reminder's subject can't be found",
  "session.notFound": "Session not found",
  "storage.foreignPath": "This storage path doesn't belong here",
  "storage.incompleteUpload": ({ received, expected }: { received: number; expected: number }) =>
    `Incomplete upload: ${received} of ${expected} parts received`,
  "storage.mismatch": "The uploaded file doesn't match the declared type or size",
  "storage.nothingUploaded": "No file was uploaded to this storage path",
  "storage.uploadNotFound": "Upload not found (abandoned or expired)",
  "structure.nameTaken": "The Coach already has a structure with this name",
  "structure.notFound": "Structure not found",
  "write.stale": "This change was based on an outdated version",
};
