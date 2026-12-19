import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC = "isPublic";

/** Lets guests call a route. Every other route requires a signed-in user. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
