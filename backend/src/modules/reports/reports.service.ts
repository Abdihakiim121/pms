import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Property } from '../properties/entities/property.entity';
import { Unit } from '../units/entities/unit.entity';
import { Payment } from '../payments/entities/payment.entity';
import { PaymentSchedule } from '../leases/entities/lease.entity';
import { Lease } from '../leases/entities/lease.entity';
import { Tenant } from '../tenants/entities/tenant.entity';
import { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { resolveEffectiveBranchScope } from '../../common/helpers/branch-scope-user.helper';
import {
  LeaseStatus,
  PaymentScheduleStatus,
  UnitStatus,
} from '../../common/enums';
import {
  addDaysUtcPreserve,
  formatDateOnlyUtc,
  parseDateOnlyUtc,
} from '../../common/helpers/date.helpers';

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Property)
    private readonly propertyRepo: Repository<Property>,
    @InjectRepository(Unit)
    private readonly unitRepo: Repository<Unit>,
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,
    @InjectRepository(PaymentSchedule)
    private readonly scheduleRepo: Repository<PaymentSchedule>,
    @InjectRepository(Lease)
    private readonly leaseRepo: Repository<Lease>,
    @InjectRepository(Tenant)
    private readonly tenantRepo: Repository<Tenant>,
  ) {}

  async dashboard(user: JwtUserPayload, branchId?: number) {
    const scoped = resolveEffectiveBranchScope(user, branchId);

    const propertyQ = this.propertyRepo
      .createQueryBuilder('p')
      .where('p.deletedAt IS NULL');
    if (scoped) propertyQ.andWhere('p.branchId = :bid', { bid: scoped });

    const totalProperties = await propertyQ.getCount();

    const unitQ = this.unitRepo
      .createQueryBuilder('u')
      .innerJoin('u.property', 'prop')
      .where('prop.deletedAt IS NULL');
    if (scoped) unitQ.andWhere('prop.branchId = :bid', { bid: scoped });

    const totalUnits = await unitQ.getCount();
    const occupiedUnits = await unitQ.clone()
      .andWhere('u.status = :st', { st: UnitStatus.OCCUPIED })
      .getCount();
    const vacantUnits = await unitQ
      .clone()
      .andWhere('u.status = :st', { st: UnitStatus.VACANT })
      .getCount();

    const occupancyRate =
      totalUnits === 0 ? 0 : Number(((occupiedUnits / totalUnits) * 100).toFixed(2));

    const now = new Date();
    const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

    const revenueRow = await this.paymentRepo
      .createQueryBuilder('pay')
      .innerJoin('pay.schedule', 'sched')
      .innerJoin('sched.lease', 'lease')
      .innerJoin('lease.tenant', 'tenant')
      .where(`DATE_FORMAT(pay.paidAt,'%Y-%m') = :ym`, { ym: ym });
    if (scoped) revenueRow.andWhere(`tenant.branchId = :bid`, { bid: scoped });

    const monthlyRevenue = Number(
      (
        await revenueRow
          .select(`COALESCE(SUM(CAST(pay.amount AS DECIMAL(10,2))),0)`, 'total')
          .getRawOne<{ total: string }>()
      )?.total ?? '0',
    );

    const overdueFilters = this.scheduleRepo
      .createQueryBuilder('sched')
      .innerJoin(`sched.lease`, `lease`)
      .innerJoin(`lease.tenant`, `tenant`)
      .where(`sched.status = :ov`, {
        ov: PaymentScheduleStatus.OVERDUE,
      });
    if (scoped) overdueFilters.andWhere(`tenant.branchId = :bid`, { bid: scoped });

    const overdueCount = await overdueFilters.getCount();
    const overdueAmount = Number(
      (
        await overdueFilters.clone()
          .select(
            `COALESCE(SUM(CAST(sched.amountDue AS DECIMAL(10,2)) - CAST(sched.amountPaid AS DECIMAL(10,2))), 0)`,
            `amt`,
          )
          .getRawOne<{ amt: string }>()
      )?.amt ?? '0',
    );

    const leasesExpiringSoon = await this.countExpiringLeases(scoped);

    const tenantsQ = this.tenantRepo
      .createQueryBuilder(`tenant`)
      .where(`tenant.deletedAt IS NULL`);
    if (scoped) tenantsQ.andWhere(`tenant.branchId = :bid`, { bid: scoped });
    tenantsQ.orderBy(`tenant.createdAt`, `DESC`).take(10);

    const recentTenants = await tenantsQ.getMany();

    return {
      totalProperties,
      totalUnits,
      occupiedUnits,
      vacantUnits,
      occupancyRate,
      monthlyRevenue,
      overdueCount,
      overdueAmount,
      leasesExpiringSoon,
      recentTenants,
    };
  }

  async revenue(user: JwtUserPayload, branchId?: number, year?: string) {
    const scoped = resolveEffectiveBranchScope(user, branchId);
    const y = Number(year ?? new Date().getUTCFullYear());

    const qb = this.paymentRepo
      .createQueryBuilder(`pay`)
      .innerJoin(`pay.schedule`, `sched`)
      .innerJoin(`sched.lease`, `lease`)
      .innerJoin(`lease.tenant`, `tenant`);

    qb.where(`YEAR(pay.paidAt) = :y`, { y });
    if (scoped) qb.andWhere(`tenant.branchId = :bid`, { bid: scoped });

    qb.groupBy(`DATE_FORMAT(pay.paidAt,'%Y-%m')`);
    qb.orderBy(`DATE_FORMAT(pay.paidAt,'%Y-%m')`, `ASC`);

    qb.select(`DATE_FORMAT(pay.paidAt,'%Y-%m')`, `month`);

    qb.addSelect(`SUM(CAST(pay.amount AS DECIMAL(10,2)))`, `total`);

    const rows = await qb.getRawMany<{ month: string; total: string }>();

    return rows.map((r) => ({ month: r.month, total: Number(r.total ?? 0) }));
  }

  async occupancy(
    user: JwtUserPayload,
    branchId?: number,
    propertyId?: number,
  ) {
    const scoped = resolveEffectiveBranchScope(user, branchId ?? undefined);

    const qb = this.unitRepo
      .createQueryBuilder(`u`)
      .innerJoin(`u.property`, `prop`)
      .where(`prop.deletedAt IS NULL`);

    if (scoped) qb.andWhere(`prop.branchId = :bid`, { bid: scoped });
    if (propertyId) qb.andWhere(`prop.id = :pid`, { pid: propertyId });

    const rowsRaw = await qb
      .select(`prop.name`, `name`)
      .addSelect(`COUNT(*)`, `total`)
      .addSelect(
        `SUM(CASE WHEN u.status='${UnitStatus.OCCUPIED}' THEN 1 ELSE 0 END)`,
        `occupied`,
      )
      .groupBy(`prop.id`)
      .addGroupBy(`prop.name`)
      .getRawMany<{ name: string; total: string; occupied: string }>();

    return rowsRaw.map((r) => ({
      propertyName: r.name,
      totalUnits: Number(r.total),
      occupiedUnits: Number(r.occupied ?? 0),
      rate:
        Number(r.total) === 0
          ? 0
          : Number(((Number(r.occupied) / Number(r.total)) * 100).toFixed(2)),
    }));
  }

  async overdue(user: JwtUserPayload, branchId?: number) {
    const scoped = resolveEffectiveBranchScope(user, branchId);

    const qb = this.scheduleRepo
      .createQueryBuilder(`sched`)
      .innerJoinAndSelect(`sched.lease`, `lease`)
      .innerJoinAndSelect(`lease.tenant`, `tenant`)
      .innerJoinAndSelect(`lease.unit`, `unit`)
      .leftJoinAndSelect(`unit.propertyUnitSlot`, `propertyUnitSlot`);
    qb.where(`sched.status = :ov`, { ov: PaymentScheduleStatus.OVERDUE });
    if (scoped) qb.andWhere(`tenant.branchId = :bid`, { bid: scoped });

    const rows = await qb.getMany();

    return rows.map((s) => ({
      tenant: s.lease.tenant,
      unitLabel: `${s.lease.unit.propertyUnitSlot?.label ?? ''}`,
      dueDate: s.dueDate,
      amountDue: s.amountDue,
      amountPaid: s.amountPaid,
      balanceOwing: Number(s.amountDue) - Number(s.amountPaid),
    }));
  }

  async paymentHistory(user: JwtUserPayload, tenantId?: number) {
    if (tenantId === undefined || tenantId === null) {
      throw new BadRequestException('tenantId is required');
    }

    const scoped = resolveEffectiveBranchScope(user, undefined);
    const tenant = await this.tenantRepo.findOne({ where: { id: tenantId } });

    if (!tenant || tenant.deletedAt) {
      throw new NotFoundException('Tenant not found');
    }

    if (scoped && tenant.branchId !== scoped) throw new ForbiddenException();

    return this.paymentRepo
      .createQueryBuilder(`pay`)
      .leftJoinAndSelect(`pay.schedule`, `sched`)
      .leftJoinAndSelect(`pay.recordedBy`, `rec`)
      .leftJoinAndSelect(`sched.lease`, `lease`)
      .where(`lease.tenantId = :tid`, { tid: tenantId })
      .orderBy(`pay.paidAt`, `DESC`)
      .getMany();
  }

  private async countExpiringLeases(branchId?: number) {
    const todayIso = formatDateOnlyUtc(new Date());

    const horizonIso = formatDateOnlyUtc(
      addDaysUtcPreserve(parseDateOnlyUtc(todayIso), 30),
    );

    const qb = this.leaseRepo
      .createQueryBuilder(`lease`)
      .innerJoin(`lease.unit`, `unit`)
      .innerJoin(`unit.property`, `prop`)
      .where(`lease.status = :act`, {
        act: LeaseStatus.ACTIVE,
      });

    qb.andWhere(`lease.endDate BETWEEN :from AND :to`, {
      from: todayIso,
      to: horizonIso,
    });

    if (branchId)
      qb.andWhere(`prop.branchId = :bid`, {
        bid: branchId,
      });

    return qb.getCount();
  }
}
