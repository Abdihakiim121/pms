import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private readonly config: ConfigService) {
    const host = this.config.get<string>('MAIL_HOST');
    const user = this.config.get<string>('MAIL_USER');
    const pass = this.config.get<string>('MAIL_PASS');
    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port: Number(this.config.get<string>('MAIL_PORT', '587')),
        secure: false,
        auth: { user, pass },
      });
    } else {
      this.logger.warn('Mail not configured; emails will be skipped');
    }
  }

  async send(to: string, subject: string, html: string): Promise<void> {
    if (!this.transporter) {
      this.logger.debug(`(no mail) to=${to} subject=${subject}`);
      return;
    }

    await this.transporter.sendMail({
      from: this.config.get<string>('MAIL_USER'),
      to,
      subject,
      html,
    });
  }
}
