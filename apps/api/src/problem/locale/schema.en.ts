import type { CatalogIn, SchemaMessages } from "@cmv/shared";

/** L'anglais des messages écrits par les schémas partagés, dont `@cmv/shared` porte le français. */
export const schemaEn: CatalogIn<SchemaMessages> = {
  "access.citedTwice": "An item can't be listed twice.",
  "access.coachCitedTwice": "A Coach can't be listed twice.",
  "access.companyCitedTwice": "A company can't be listed twice.",
  "access.noChange": "There are no changes to apply.",
  "block.onePerNeedsSlots":
    "“Only one per…” needs at least as many beeps or intervals as there are exercises.",
  "block.oneSource":
    "A block comes from a ready-made structure or from one of the Coach's own, not both.",
  "block.tooManyRows": "The grid has more rows than the exercise has rounds or passes.",
  "capability.atLeastOne": "at least one capability is required",
  "composition.newKey": "A replacement needs a new key.",
  "composition.noSource": "An exercise without a source can't be applied anywhere.",
  "composition.noTarget": "The change doesn't target any session.",
  "document.linkProtocol": "A link must start with http or https.",
  "document.tooLong": ({ max }: { max: number }) => `The text is longer than ${max} characters.`,
  "exercise.duplicateMetric": "An exercise can't suggest the same metric twice.",
  "exercise.duplicateTag": "An exercise can't have the same tag twice.",
  "exercise.imageFormat": "An image in the instructions must be a PNG, JPEG or WebP file.",
  "grid.duplicateColumn": "Two columns can't share the same identifier.",
  "grid.duplicateRow": "Two rows can't share the same identifier.",
  "grid.invalidValue": "This value doesn't suit its column.",
  "grid.unknownMetric": "This column refers to a metric that can't be found.",
  "grid.valueWithoutColumn": "A row has a value for a column that doesn't exist.",
  "invoice.period": "The period must be in the YYYY-MM format",
  "message.participantOnce": "A participant can only be named once",
  "metric.distinctSteps": "The levels of a scale must all be different.",
  "metric.durationMax": "A duration can't exceed 24 hours.",
  "metric.scaleNeedsSteps": "A scale metric needs levels, and no other metric can have them.",
  "metric.unit": "This metric doesn't accept that unit.",
  "metric.unknownStep": "This level isn't part of the column's scale.",
  "page.beforeOrSince": "before and since are mutually exclusive",
  "plan.startsOnMonday": "The start date must be a Monday",
  "push.invalidSecret": "Invalid installation secret",
  "push.invalidToken": "Invalid Expo notification token",
  "reminder.dueOrNote": "Enter at least a due date or a note",
  "session.citedTwice": "A session is listed twice.",
  "session.duplicateBlockId": "Two blocks can't share the same identifier.",
  "session.duplicateExerciseKey": "Two exercises in a session can't share the same key.",
  "session.exerciseKeptOnce":
    "An exercise from the template session can only be kept or replaced once.",
  "session.tooManyBlocks": ({ max }: { max: number }) =>
    `A session can't have more than ${max} blocks.`,
  "session.tooManyExercises": ({ max }: { max: number }) =>
    `A session can't have more than ${max} exercises.`,
  "structure.lockedSetting": "This setting is greyed out by the other answers: it can't be chosen.",
  "structure.onePerNeedsPace": "“Only one per…” needs a beep, or a fixed work and rest time.",
  "tracking.checkedTwice": "A box can only be ticked once.",
  "tracking.tooManyBlocks": ({ max }: { max: number }) =>
    `Tracking can't list more than ${max} blocks.`,
};
