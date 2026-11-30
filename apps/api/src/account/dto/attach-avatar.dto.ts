import { attachAvatarSchema } from "@cmv/shared";
import { createZodDto } from "../../zod/zod.util";

export class AttachAvatarDto extends createZodDto(attachAvatarSchema) {}
