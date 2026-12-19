import { Body, Controller, Get, Patch } from "@nestjs/common";

import { CurrentUserId } from "../auth/session.guard.js";
import { type UpdateProfileBody, updateProfileSchema } from "./users.schemas.js";
import { UsersService } from "./users.service.js";

@Controller("users/me")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  getProfile(@CurrentUserId() userId: string) {
    return this.users.getProfile(userId);
  }

  @Patch()
  updateProfile(
    @CurrentUserId() userId: string,
    @Body({ schema: updateProfileSchema }) body: UpdateProfileBody,
  ) {
    return this.users.updateProfile(userId, body);
  }
}
