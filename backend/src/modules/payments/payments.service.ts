import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Payment } from './entities/payment.entity';
import { PaymentSchedule } from '../leases/entities/lease.entity';
import { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { resolveEffectiveBranchScope } from '../../common/helpers/branch-scope-user.helper';
import { PaymentScheduleStatus, Role } from '../../common/enums';
import { RecordPaymentDto } from './dto/record-payment.dto';
import { ListPaymentsQueryDto } from './dto/list-payments-query.dto';
import { ReceiptPdfService } from './receipt/pdf.service';
import { EVENT_PAYMENT_RECEIVED } from '../../common/constants/events.const';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,
    @InjectRepository(PaymentSchedule)
    private readonly scheduleRepo: Repository<PaymentSchedule>,
    private readonly ds: DataSource,
    private readonly emitter: EventEmitter2,
    private readonly pdfService: ReceiptPdfService,
  ) {}

  async listSchedules(user: JwtUserPayload, query: ListPaymentsQueryDto) {
    const qb = this.scheduleRepo
      .createQueryBuilder('schedule')
      .innerJoinAndSelect('schedule.lease', 'lease')
      .innerJoinAndSelect('lease.tenant', 'tenant')
      .innerJoinAndSelect('lease.unit', 'unit')
      .leftJoinAndSelect('unit.propertyUnitSlot', 'propertyUnitSlot')
      .innerJoinAndSelect('unit.property', 'property')
      .where('property.deletedAt IS NULL');

    const scoped = resolveEffectiveBranchScope(user, query.branchId);
    if (scoped) qb.andWhere('tenant.branchId = :bid', { bid: scoped });

    if (query.tenantId) qb.andWhere('tenant.id = :tid', { tid: query.tenantId });

    if (query.status) qb.andWhere('schedule.status = :st', { st: query.status });

    if (query.month?.trim()) {
      const [year, month] = query.month.split('-').map((p) => Number(p));
      if (!year || !month) throw new BadRequestException('month must be yyyy-MM');

      qb.andWhere('DATE_FORMAT(schedule.dueDate, "%Y-%m") = :ym', {
        ym: `${year}-${String(month).padStart(2, '0')}`,
      });
    }

    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, 100);
    qb.orderBy('schedule.dueDate', 'DESC');

    qb.skip((page - 1) * limit).take(limit);

    const [rows, total] = await qb.getManyAndCount();

    const data = rows.map((schedule) => {
      const due = Number(schedule.amountDue);
      const paid = Number(schedule.amountPaid);
      const tenant = schedule.lease.tenant;
      const unit = schedule.lease.unit;
      const property = unit.property;
      const lease = schedule.lease;

      return {
        id: schedule.id,
        dueDate: schedule.dueDate,
        amountDue: schedule.amountDue,
        amountPaid: schedule.amountPaid,
        status: schedule.status,
        lease,
        tenant,
        unitNumber: unit.propertyUnitSlot?.label ?? '',
        propertyName: property.name,
        balance: due - paid,
      };
    });

    return { data, total, page, limit };
  }

  async recordPayment(actor: JwtUserPayload, dto: RecordPaymentDto) {
    const allowedRecordRoles: Role[] = [
      Role.SUPER_ADMIN,
      Role.BRANCH_ADMIN,
      Role.ACCOUNTANT,
      Role.STAFF,
      Role.PROPERTY_MANAGER,
    ];
    if (!allowedRecordRoles.includes(actor.role)) {
      throw new ForbiddenException();
    }

    const amount = Number(dto.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Invalid amount');
    }

    let savedPayment!: Payment;

    await this.ds.transaction(async (manager) => {
      const payments = manager.getRepository(Payment);
      const schedules = manager.getRepository(PaymentSchedule);

      const schedule = await schedules.findOne({
        where: { id: dto.scheduleId },
        relations: [
          'lease',
          'lease.tenant',
          'lease.unit',
          'lease.unit.property',
          'lease.unit.propertyUnitSlot',
        ],
        lock: { mode: 'pessimistic_write' },
      });

      if (!schedule) throw new NotFoundException('Schedule not found');

      const branchScope = resolveEffectiveBranchScope(actor, undefined);

      if (
        branchScope &&
        schedule.lease.tenant.branchId !== branchScope
      ) {
        throw new ForbiddenException();
      }

      if (schedule.status === PaymentScheduleStatus.WAIVED) {
        throw new BadRequestException('Cannot pay a waived schedule');
      }

      const due = Number(schedule.amountDue);
      const prevPaid = Number(schedule.amountPaid);
      const nextPaid = prevPaid + amount;

      if (nextPaid > due + 0.0001) {
        throw new BadRequestException('Amount exceeds remaining balance');
      }

      const receiptNumber = await this.nextReceiptNumber(manager.getRepository(Payment));

      const paidAt = dto.paidAt ? new Date(dto.paidAt) : new Date();

      const payment = payments.create({
        amount: amount.toFixed(2),
        method: dto.method,
        reference: dto.reference ?? null,
        receiptNumber,
        notes: dto.notes ?? null,
        scheduleId: schedule.id,
        recordedById: actor.sub,
        paidAt,
      });

      savedPayment = await payments.save(payment);

      schedule.amountPaid = nextPaid.toFixed(2);

      if (nextPaid >= due) {
        schedule.status = PaymentScheduleStatus.PAID;
      } else if (nextPaid > 0) {
        schedule.status = PaymentScheduleStatus.PARTIAL;
      }

      await schedules.save(schedule);
    });

    const schedule = await this.scheduleRepo.findOne({
      where: { id: savedPayment.scheduleId },
      relations: ['lease', 'lease.tenant'],
    });

    this.emitter.emit(EVENT_PAYMENT_RECEIVED, {
      payment: savedPayment,
      schedule,
    });

    return savedPayment;
  }

  async findPaymentScoped(user: JwtUserPayload, id: number) {
    const payment = await this.paymentRepo.findOne({
      where: { id },
      relations: ['schedule', 'schedule.lease', 'schedule.lease.tenant'],
    });

    if (!payment) throw new NotFoundException('Payment not found');

    const scoped = resolveEffectiveBranchScope(user, undefined);
    if (
      scoped &&
      payment.schedule.lease.tenant.branchId !== scoped
    ) {
      throw new ForbiddenException();
    }

    return payment;
  }

  async receiptPdf(user: JwtUserPayload, id: number) {
    const payment = await this.findPaymentScoped(user, id);
    const schedule = await this.scheduleRepo.findOne({
      where: { id: payment.scheduleId },
    });
    if (!schedule) throw new NotFoundException('Schedule missing');

    return this.pdfService.buildReceiptBuffer(payment, schedule);
  }

  async getOverdueByBranch(user: JwtUserPayload, branchId?: number) {
    const scoped = resolveEffectiveBranchScope(user, branchId);

    const qb = this.scheduleRepo
      .createQueryBuilder('schedule')
      .innerJoinAndSelect('schedule.lease', 'lease')
      .innerJoinAndSelect('lease.tenant', 'tenant')
      .innerJoinAndSelect('lease.unit', 'unit')
      .leftJoinAndSelect('unit.propertyUnitSlot', 'propertyUnitSlot')
      .innerJoinAndSelect('unit.property', 'property')
      .where('schedule.status = :ov', { ov: PaymentScheduleStatus.OVERDUE })
      .andWhere('property.deletedAt IS NULL');

    if (scoped) qb.andWhere('tenant.branchId = :bid', { bid: scoped });

    qb.orderBy('schedule.dueDate', 'ASC');

    return qb.getMany();
  }

  private async nextReceiptNumber(paymentRepo: Repository<Payment>): Promise<string> {
    const day = new Date();
    const y = day.getUTCFullYear();
    const m = `${day.getUTCMonth() + 1}`.padStart(2, '0');
    const d = `${day.getUTCDate()}`.padStart(2, '0');
    const prefix = `RCP-${y}${m}${d}-`;

    const last = await paymentRepo
      .createQueryBuilder('p')
      .where('p.receiptNumber LIKE :pfx', { pfx: `${prefix}%` })
      .orderBy('p.receiptNumber', 'DESC')
      .getOne();

    let next = 1;
    if (last?.receiptNumber) {
      const tail = last.receiptNumber.split('-').pop();
      const parsed = Number(tail);
      if (Number.isFinite(parsed)) next = parsed + 1;
    }

    return `${prefix}${String(next).padStart(4, '0')}`;
  }
}
