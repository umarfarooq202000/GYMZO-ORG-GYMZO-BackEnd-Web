import type { CookieOptions, Request } from "express";

export const SESSION_COOKIE = "gymzo_session";

export function sessionCookieOptions(isProduction: boolean): CookieOptions {
  return { httpOnly: true, sameSite: "lax", secure: isProduction, path: "/" };
}

export function readSessionToken(request: Request): string | null {
  const token: unknown = request.cookies?.[SESSION_COOKIE];
  return typeof token === "string" && token ? token : null;
}
