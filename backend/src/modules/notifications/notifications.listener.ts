import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { OnEvent } from '@nestjs/event-emitter';
import { Repository } from 'typeorm';
import { NotificationLog } from './entities/notification-log.entity';
import { MailService } from './mail.service';
import type { ISmsService } from './sms.types';
import { SMS_SERVICE } from './sms.types';
import {
  NotificationDeliveryStatus,
  NotificationType,
} from '../../common/enums/notification.enum';
import {
  EVENT_LEASE_CREATED,
  EVENT_PAYMENT_OVERDUE,
  EVENT_PAYMENT_REMINDER,
} from '../../common/constants/events.const';
import { Tenant } from '../tenants/entities/tenant.entity';

@Injectable()
export class NotificationsListener {
  constructor(
    @InjectRepository(NotificationLog)
    private readonly logs: Repository<NotificationLog>,
    private readonly mail: MailService,
    @Inject(SMS_SERVICE) private readonly sms: ISmsService,
  ) {}

  @OnEvent(EVENT_PAYMENT_OVERDUE)
  async handleOverdue(payload: {
    tenant: Tenant;
    amountDue: string;
    amountPaid: string;
    branchId?: number | null;
    tenantId?: number | null;
  }) {
    const tenant = payload.tenant;
    const owing = Number(payload.amountDue) - Number(payload.amountPaid);

    const message = `Hi ${tenant.fullName}, rent of ${owing.toFixed(2)} is overdue.`;

    await this.persistAndSendSms(tenant.phone, message, payload.branchId, payload.tenantId);

    if (tenant.email) {
      const html = `<p>${message}</p>`;
      try {
        await this.mail.send(tenant.email, 'Overdue Rent Notice', html);
        await this.saveLog({
          type: NotificationType.EMAIL,
          recipient: tenant.email,
          subject: 'Overdue Rent Notice',
          message: html,
          status: NotificationDeliveryStatus.SENT,
          branchId: payload.branchId ?? null,
          tenantId: payload.tenantId ?? tenant.id,
        });
      } catch {
        await this.saveLog({
          type: NotificationType.EMAIL,
          recipient: tenant.email,
          subject: 'Overdue Rent Notice',
          message: html,
          status: NotificationDeliveryStatus.FAILED,
          branchId: payload.branchId ?? null,
          tenantId: payload.tenantId ?? tenant.id,
        });
      }
    }
  }

  @OnEvent(EVENT_PAYMENT_REMINDER)
  async handleReminder(payload: {
    tenant: Tenant;
    dueDate: string;
    amountDue: string;
    branchId?: number | null;
    tenantId?: number | null;
  }) {
    const tenant = payload.tenant;
    const sms = `Hi ${tenant.fullName}, reminder: rent ${payload.amountDue} due ${payload.dueDate}.`;

    await this.persistAndSendSms(tenant.phone, sms, payload.branchId, payload.tenantId ?? tenant.id);
  }

  @OnEvent(EVENT_LEASE_CREATED)
  async handleLeaseCreated(payload: { tenant: Tenant }) {
    const tenant = payload.tenant;
    if (!tenant.email) return;

    const html = `<p>Welcome ${tenant.fullName}, your lease is now active.</p>`;
    try {
      await this.mail.send(tenant.email, 'Lease confirmation', html);
      await this.saveLog({
        type: NotificationType.EMAIL,
        recipient: tenant.email,
        subject: 'Lease confirmation',
        message: html,
        status: NotificationDeliveryStatus.SENT,
        branchId: tenant.branchId ?? null,
        tenantId: tenant.id,
      });
    } catch {
      await this.saveLog({
        type: NotificationType.EMAIL,
        recipient: tenant.email,
        subject: 'Lease confirmation',
        message: html,
        status: NotificationDeliveryStatus.FAILED,
        branchId: tenant.branchId ?? null,
        tenantId: tenant.id,
      });
    }
  }

  private async persistAndSendSms(
    phone: string,
    body: string,
    branchId?: number | null,
    tenantId?: number | null,
  ) {
    try {
      await this.sms.sendSms(phone, body);

      await this.saveLog({
        type: NotificationType.SMS,
        recipient: phone,
        subject: null,
        message: body,
        status: NotificationDeliveryStatus.SENT,
        branchId: branchId ?? null,
        tenantId: tenantId ?? null,
      });
    } catch {
      await this.saveLog({
        type: NotificationType.SMS,
        recipient: phone,
        subject: null,
        message: body,
        status: NotificationDeliveryStatus.FAILED,
        branchId: branchId ?? null,
        tenantId: tenantId ?? null,
      });
    }
  }

  private async saveLog(payload: Omit<NotificationLog, 'id' | 'sentAt'>) {
    const row = this.logs.create({
      ...payload,
      sentAt: new Date(),
    });
    await this.logs.save(row);
  }
}
