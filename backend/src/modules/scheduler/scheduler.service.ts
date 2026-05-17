import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, Repository } from 'typeorm';
import { PaymentSchedule } from '../leases/entities/lease.entity';
import { PaymentScheduleStatus } from '../../common/enums';
import {
  EVENT_PAYMENT_OVERDUE,
  EVENT_PAYMENT_REMINDER,
} from '../../common/constants/events.const';
import {
  formatDateOnlyUtc,
  parseDateOnlyUtc,
  addDaysUtcPreserve,
} from '../../common/helpers/date.helpers';

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    @InjectRepository(PaymentSchedule)
    private readonly schedules: Repository<PaymentSchedule>,
    private readonly emitter: EventEmitter2,
  ) {}

  /** Daily 08:00 server time — mark arrears overdue and notify. */
  @Cron('0 8 * * *')
  async markOverduePayments() {
    const todayUtc = formatDateOnlyUtc(new Date());

    const overdueCandidates = await this.schedules.find({
      where: {
        dueDate: LessThan(todayUtc),
        status: In([
          PaymentScheduleStatus.PENDING,
          PaymentScheduleStatus.PARTIAL,
        ]),
      },
      relations: ['lease', 'lease.tenant'],
    });

    let updated = 0;

    for (const schedule of overdueCandidates) {
      schedule.status = PaymentScheduleStatus.OVERDUE;
      await this.schedules.save(schedule);
      updated++;

      const tenant = schedule.lease.tenant;

      await this.emitter.emitAsync(EVENT_PAYMENT_OVERDUE, {
        tenant,
        amountDue: schedule.amountDue,
        amountPaid: schedule.amountPaid,
        branchId: tenant.branchId ?? null,
        tenantId: tenant.id,
      });
    }

    this.logger.debug(
      `Marked ${updated} overdue schedules for dueDate < ${todayUtc}`,
    );
  }

  /** Daily 09:00 — reminders 3 days before due date for pending instalments. */
  @Cron('0 9 * * *')
  async reminderThreeDaysAhead() {
    const todayUtc = formatDateOnlyUtc(new Date());
    const target = formatDateOnlyUtc(
      addDaysUtcPreserve(parseDateOnlyUtc(todayUtc), 3),
    );

    const reminders = await this.schedules.find({
      where: { dueDate: target, status: PaymentScheduleStatus.PENDING },
      relations: ['lease', 'lease.tenant'],
    });

    for (const schedule of reminders) {
      const tenant = schedule.lease.tenant;

      await this.emitter.emitAsync(EVENT_PAYMENT_REMINDER, {
        tenant,
        dueDate: schedule.dueDate,
        amountDue: schedule.amountDue,
        branchId: tenant.branchId ?? null,
        tenantId: tenant.id,
      });
    }

    this.logger.debug(`Reminder batch size ${reminders.length} (${target})`);
  }
}
