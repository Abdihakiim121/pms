import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Repository } from 'typeorm';
import { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { resolveEffectiveBranchScope } from '../../common/helpers/branch-scope-user.helper';
import { NotificationLog } from './entities/notification-log.entity';
import { PaymentSchedule } from '../leases/entities/lease.entity';
import { PaymentScheduleStatus } from '../../common/enums';
import { EVENT_PAYMENT_REMINDER } from '../../common/constants/events.const';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(NotificationLog)
    private readonly logs: Repository<NotificationLog>,
    @InjectRepository(PaymentSchedule)
    private readonly schedules: Repository<PaymentSchedule>,
    private readonly emitter: EventEmitter2,
  ) {}

  async logsForUser(user: JwtUserPayload, branchId?: number) {
    const scope = resolveEffectiveBranchScope(user, branchId);

    const qb = this.logs.createQueryBuilder('log').orderBy('log.sentAt', 'DESC');

    if (scope) qb.where('log.branchId = :bid', { bid: scope });

    return qb.take(500).getMany();
  }

  async manualBulkReminders(user: JwtUserPayload, branchId?: number) {
    const scope = resolveEffectiveBranchScope(user, branchId);

    const qb = this.schedules
      .createQueryBuilder('schedule')
      .innerJoinAndSelect('schedule.lease', 'lease')
      .innerJoinAndSelect('lease.tenant', 'tenant');

    qb.where(
      '(schedule.status = :pending OR schedule.status = :partial OR schedule.status = :overdue)',
      {
        pending: PaymentScheduleStatus.PENDING,
        partial: PaymentScheduleStatus.PARTIAL,
        overdue: PaymentScheduleStatus.OVERDUE,
      },
    );

    if (scope) qb.andWhere('tenant.branchId = :bid', { bid: scope });

    const items = await qb.getMany();

    for (const schedule of items) {
      const tenant = schedule.lease.tenant;

      await this.emitter.emitAsync(EVENT_PAYMENT_REMINDER, {
        tenant,
        dueDate: schedule.dueDate,
        amountDue: schedule.amountDue,
        branchId: tenant.branchId ?? null,
        tenantId: tenant.id,
      });
    }

    return { dispatched: items.length };
  }
}
