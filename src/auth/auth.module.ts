import { Module } from "@nestjs/common";

import { UsersModule } from "../users/users.module.js";
import { AuthController } from "./auth.controller.js";
import { ConsoleOtpSender, OtpSender } from "./otp-sender.js";
import { OtpService } from "./otp.service.js";
import { SessionService } from "./session.service.js";

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [OtpService, SessionService, { provide: OtpSender, useClass: ConsoleOtpSender }],
  exports: [SessionService],
})
export class AuthModule {}
