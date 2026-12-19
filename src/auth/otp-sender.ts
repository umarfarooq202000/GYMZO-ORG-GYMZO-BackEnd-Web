import { Injectable, Logger } from "@nestjs/common";

/** Replace the provider for this class in AuthModule to connect an SMS service. */
export abstract class OtpSender {
  abstract send(phone: string, code: string): Promise<void>;
}

/** Development only: src/config/env.ts refuses this delivery method in production. */
@Injectable()
export class ConsoleOtpSender extends OtpSender {
  private readonly logger = new Logger("OTP");

  async send(phone: string, code: string) {
    this.logger.log(`Code for ${phone}: ${code}`);
  }
}
