import { updateAvatarColorSchema } from "@cmv/shared";
import { createZodDto } from "../../zod/zod.util";

export class UpdateAvatarColorDto extends createZodDto(updateAvatarColorSchema) {}
