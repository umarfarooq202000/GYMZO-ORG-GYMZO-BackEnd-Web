import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";

import { IS_PUBLIC } from "./public.decorator.js";
import { readSessionToken } from "./session-cookie.js";
import { SessionService } from "./session.service.js";

type AuthenticatedRequest = Request & { userId?: string };

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readSessionToken(request);
    const userId = token ? await this.sessions.findUserId(token) : null;
    if (!userId) throw new UnauthorizedException("Sign in to continue");

    request.userId = userId;
    return true;
  }
}

/** The signed-in user's id. Only valid on routes that are not marked @Public(). */
export const CurrentUserId = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const { userId } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!userId) throw new UnauthorizedException("Sign in to continue");
  return userId;
});
