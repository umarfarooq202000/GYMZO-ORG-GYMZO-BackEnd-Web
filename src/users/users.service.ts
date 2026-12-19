import { Injectable } from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { UpdateProfileBody } from "./users.schemas.js";

const profileSelect = {
  id: true,
  phone: true,
  name: true,
  email: true,
  gyms: { select: { role: true, gym: { select: { id: true, slug: true, name: true } } } },
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findOrCreateByPhone(phone: string) {
    return this.prisma.user.upsert({
      where: { phone },
      create: { phone },
      update: {},
      select: profileSelect,
    });
  }

  getProfile(id: string) {
    return this.prisma.user.findUniqueOrThrow({ where: { id }, select: profileSelect });
  }

  updateProfile(id: string, data: UpdateProfileBody) {
    return this.prisma.user.update({ where: { id }, data, select: profileSelect });
  }
}
