import { requestAvatarUploadUrlSchema } from "@cmv/shared";
import { createZodDto } from "../../zod/zod.util";

export class RequestAvatarUploadUrlDto extends createZodDto(requestAvatarUploadUrlSchema) {}
