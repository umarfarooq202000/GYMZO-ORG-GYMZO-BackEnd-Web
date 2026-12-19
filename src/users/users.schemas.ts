import { z } from "zod";

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    email: z.email().max(254).nullable(),
  })
  .partial();

export type UpdateProfileBody = z.output<typeof updateProfileSchema>;
