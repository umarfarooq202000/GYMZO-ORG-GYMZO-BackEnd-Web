import { z } from "zod";

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    WEB_ORIGINS: z
      .string()
      .default("http://localhost:3000")
      .transform((value) =>
        value
          .split(",")
          .map((origin) => origin.trim())
          .filter(Boolean),
      ),
    OTP_SECRET: z.string().min(32),
    OTP_DELIVERY: z.enum(["console"]).default("console"),
  })
  .refine((env) => !(env.NODE_ENV === "production" && env.OTP_DELIVERY === "console"), {
    path: ["OTP_DELIVERY"],
    message: "Connect an SMS provider before running in production",
  });

export type Env = z.output<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
