import { Body, Controller, HttpCode, Post, Req, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Throttle } from "@nestjs/throttler";
import type { CookieOptions, Request, Response } from "express";

import type { Env } from "../config/env.js";
import { UsersService } from "../users/users.service.js";
import {
  type RequestOtpBody,
  requestOtpSchema,
  type VerifyOtpBody,
  verifyOtpSchema,
} from "./auth.schemas.js";
import { OtpService } from "./otp.service.js";
import { Public } from "./public.decorator.js";
import { readSessionToken, SESSION_COOKIE, sessionCookieOptions } from "./session-cookie.js";
import { SESSION_LIFETIME_MS, SessionService } from "./session.service.js";

@Public()
@Throttle({ default: { limit: 10, ttl: 60_000 } })
@Controller("auth")
export class AuthController {
  private readonly cookieOptions: CookieOptions;

  constructor(
    private readonly otp: OtpService,
    private readonly sessions: SessionService,
    private readonly users: UsersService,
    config: ConfigService<Env, true>,
  ) {
    this.cookieOptions = sessionCookieOptions(
      config.get("NODE_ENV", { infer: true }) === "production",
    );
  }

  @Post("otp/request")
  @HttpCode(200)
  requestOtp(@Body({ schema: requestOtpSchema }) body: RequestOtpBody) {
    return this.otp.request(body.phone);
  }

  /** Signs in, creating the account on first use. A new user has `name: null`. */
  @Post("otp/verify")
  @HttpCode(200)
  async verifyOtp(
    @Body({ schema: verifyOtpSchema }) body: VerifyOtpBody,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.otp.verify(body.phone, body.code);
    const user = await this.users.findOrCreateByPhone(body.phone);
    const token = await this.sessions.create(user.id);
    response.cookie(SESSION_COOKIE, token, { ...this.cookieOptions, maxAge: SESSION_LIFETIME_MS });
    return user;
  }

  @Post("logout")
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = readSessionToken(request);
    if (token) await this.sessions.revoke(token);
    response.clearCookie(SESSION_COOKIE, this.cookieOptions);
  }
}
