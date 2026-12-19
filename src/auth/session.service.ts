import { createHash, randomBytes } from "node:crypto";

import { Injectable } from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";

export const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService) {}

  /** Returns the raw token. Only its hash is stored, so a leaked database exposes no sessions. */
  async create(userId: string) {
    const token = randomBytes(32).toString("base64url");
    await this.prisma.session.deleteMany({ where: { userId, expiresAt: { lte: new Date() } } });
    await this.prisma.session.create({
      data: {
        userId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + SESSION_LIFETIME_MS),
      },
    });
    return token;
  }

  async findUserId(token: string) {
    const session = await this.prisma.session.findFirst({
      where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
      select: { userId: true },
    });
    return session?.userId ?? null;
  }

  async revoke(token: string) {
    await this.prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
