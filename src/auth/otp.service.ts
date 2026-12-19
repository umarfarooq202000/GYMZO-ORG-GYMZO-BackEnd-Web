import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

import { HttpException, HttpStatus, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import type { Env } from "../config/env.js";
import { PrismaService } from "../database/prisma.service.js";
import { OtpSender } from "./otp-sender.js";

const SECOND = 1000;
const HOUR = 60 * 60 * SECOND;
const CODE_LIFETIME_SECONDS = 5 * 60;
const RESEND_AFTER_SECONDS = 60;
const MAX_CODES_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

@Injectable()
export class OtpService {
  private readonly secret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly sender: OtpSender,
    config: ConfigService<Env, true>,
  ) {
    this.secret = config.get("OTP_SECRET", { infer: true });
  }

  async request(phone: string) {
    const code = randomInt(1_000_000).toString().padStart(6, "0");

    await this.prisma.$transaction(async (tx) => {
      // One request at a time per phone, so parallel calls cannot skip the limits below.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${phone}, 0))`;

      const now = Date.now();
      const hourAgo = new Date(now - HOUR);
      await tx.otpCode.deleteMany({ where: { phone, createdAt: { lt: hourAgo } } });
      const recent = await tx.otpCode.findMany({
        where: { phone },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      });

      const latest = recent[0];
      if (latest && now - latest.createdAt.getTime() < RESEND_AFTER_SECONDS * SECOND) {
        throw tooMany("Please wait a minute before requesting another code");
      }
      if (recent.length >= MAX_CODES_PER_HOUR) {
        throw tooMany("Too many codes requested. Try again in an hour");
      }

      await tx.otpCode.create({
        data: {
          phone,
          codeHash: this.hash(phone, code),
          createdAt: new Date(now),
          expiresAt: new Date(now + CODE_LIFETIME_SECONDS * SECOND),
        },
      });
    });

    await this.sender.send(phone, code);
    return { expiresInSeconds: CODE_LIFETIME_SECONDS, resendAfterSeconds: RESEND_AFTER_SECONDS };
  }

  /** Resolves when the code is correct and has now been used up; throws otherwise. */
  async verify(phone: string, code: string) {
    // Only the newest code counts, even when it has already been used.
    const otp = await this.prisma.otpCode.findFirst({
      where: { phone },
      orderBy: { createdAt: "desc" },
    });
    if (!otp || otp.consumedAt || otp.expiresAt <= new Date()) throw invalidCode();

    // Count the attempt before comparing, so parallel guesses cannot exceed the limit.
    const attempt = await this.prisma.otpCode.updateMany({
      where: { id: otp.id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (attempt.count === 0) throw invalidCode();

    const expected = Buffer.from(otp.codeHash, "hex");
    const actual = Buffer.from(this.hash(phone, code), "hex");
    if (!timingSafeEqual(expected, actual)) throw invalidCode();

    const consumed = await this.prisma.otpCode.updateMany({
      where: { id: otp.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (consumed.count === 0) throw invalidCode();
  }

  private hash(phone: string, code: string) {
    return createHmac("sha256", this.secret).update(`${phone}:${code}`).digest("hex");
  }
}

function invalidCode() {
  return new UnauthorizedException("That code is incorrect or has expired");
}

function tooMany(message: string) {
  return new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
}
