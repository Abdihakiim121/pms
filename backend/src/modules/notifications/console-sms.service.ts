import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ISmsService } from './sms.types';

@Injectable()
export class ConsoleSmsService implements ISmsService {
  private readonly logger = new Logger(ConsoleSmsService.name);

  constructor(private readonly config: ConfigService) {}

  async sendSms(to: string, message: string): Promise<void> {
    const sender = this.config.get<string>('SMS_SENDER_ID', 'PMS');
    this.logger.log(`SMS [${sender}] -> ${to}: ${message}`);
  }
}
