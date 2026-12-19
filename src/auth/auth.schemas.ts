import { z } from "zod";

const phone = z
  .string()
  .transform((value) => value.replace(/[\s()-]/g, ""))
  .pipe(
    z.string().regex(/^\+[1-9]\d{7,14}$/, "Enter a mobile number with country code, e.g. +91…"),
  );

export const requestOtpSchema = z.object({ phone });
export const verifyOtpSchema = z.object({
  phone,
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export type RequestOtpBody = z.output<typeof requestOtpSchema>;
export type VerifyOtpBody = z.output<typeof verifyOtpSchema>;
