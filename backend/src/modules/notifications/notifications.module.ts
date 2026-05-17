import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationLog } from './entities/notification-log.entity';
import { PaymentSchedule } from '../leases/entities/lease.entity';
import { MailService } from './mail.service';
import { ConsoleSmsService } from './console-sms.service';
import { SMS_SERVICE } from './sms.types';
import { NotificationsListener } from './notifications.listener';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';

@Module({
  imports: [TypeOrmModule.forFeature([NotificationLog, PaymentSchedule])],
  controllers: [NotificationsController],
  providers: [
    MailService,
    { provide: SMS_SERVICE, useClass: ConsoleSmsService },
    NotificationsListener,
    NotificationsService,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
