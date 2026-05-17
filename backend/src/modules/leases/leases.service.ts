import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Lease, PaymentSchedule } from './entities/lease.entity';
import { Unit } from '../units/entities/unit.entity';
import { Tenant } from '../tenants/entities/tenant.entity';
import { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { resolveEffectiveBranchScope } from '../../common/helpers/branch-scope-user.helper';
import {
  addMonthsUtcPreserveDay,
  compareDateOnlyUtc,
  formatDateOnlyUtc,
  parseDateOnlyUtc,
} from '../../common/helpers/date.helpers';
import { CreateLeaseDto } from './dto/create-lease.dto';
import { ListLeasesQueryDto } from './dto/list-leases-query.dto';
import { EVENT_LEASE_CREATED } from '../../common/constants/events.const';
import {
  LeaseStatus,
  PaymentScheduleStatus,
  Role,
  UnitStatus,
} from '../../common/enums';

function attachUnitNumberFromSlot(lease: Lease): Lease {
  const u = lease.unit;
  if (u) {
    (u as unknown as { unitNumber?: string }).unitNumber =
      u.propertyUnitSlot?.label ?? '';
  }
  return lease;
}

@Injectable()
export class LeasesService {
  constructor(
    @InjectRepository(Lease)
    private readonly leaseRepo: Repository<Lease>,
    private readonly ds: DataSource,
    private readonly emitter: EventEmitter2,
  ) {}

  private assertBranchConsistency(tenantBranchId: number, propertyBranchId: number) {
    if (tenantBranchId !== propertyBranchId) {
      throw new ForbiddenException('Tenant branch must match property branch');
    }
  }

  async list(user: JwtUserPayload, query: ListLeasesQueryDto) {
    const branchScope = resolveEffectiveBranchScope(user, query.branchId);
    const qb = this.leaseRepo
      .createQueryBuilder('lease')
      .leftJoinAndSelect('lease.unit', 'unit')
      .leftJoinAndSelect('unit.property', 'property')
      .leftJoinAndSelect('unit.propertyUnitSlot', 'propertyUnitSlot')
      .leftJoinAndSelect('lease.tenant', 'tenant');

    qb.where('property.deletedAt IS NULL');

    if (branchScope) qb.andWhere('tenant.branchId = :bid', { bid: branchScope });

    if (query.status) qb.andWhere('lease.status = :st', { st: query.status });

    qb.orderBy('lease.startDate', 'DESC');

    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 15, 100);
    qb.skip((page - 1) * limit).take(limit);

    const [rows, total] = await qb.getManyAndCount();
    return {
      data: rows.map((row) => attachUnitNumberFromSlot(row)),
      total,
      page,
      limit,
    };
  }

  async findOne(user: JwtUserPayload, id: number) {
    const lease = await this.leaseRepo.findOne({
      where: { id },
      relations: [
        'unit',
        'unit.property',
        'unit.propertyUnitSlot',
        'tenant',
        'paymentSchedules',
      ],
    });
    if (!lease) throw new NotFoundException('Lease not found');

    const branchScope = resolveEffectiveBranchScope(user, undefined);

    if (branchScope && lease.tenant.branchId !== branchScope) {
      throw new ForbiddenException();
    }

    return attachUnitNumberFromSlot(lease);
  }

  async schedules(user: JwtUserPayload, id: number) {
    const lease = await this.findOne(user, id);
    return lease.paymentSchedules ?? [];
  }

  async create(user: JwtUserPayload, dto: CreateLeaseDto) {
    if ([Role.ACCOUNTANT, Role.STAFF].includes(user.role)) {
      throw new ForbiddenException();
    }

    if (compareDateOnlyUtc(dto.startDate, dto.endDate) > 0) {
      throw new BadRequestException('endDate must be on or after startDate');
    }

    const tenant = await this.ds.getRepository(Tenant).findOne({
      where: { id: dto.tenantId },
    });
    if (!tenant || tenant.deletedAt) throw new NotFoundException('Tenant not found');

    const unit = await this.ds.getRepository(Unit).findOne({
      where: { id: dto.unitId },
      relations: ['property', 'propertyUnitSlot'],
    });
    if (!unit) throw new NotFoundException('Unit not found');
    if (!unit.property || unit.property.deletedAt)
      throw new NotFoundException('Property inactive');

    this.assertBranchConsistency(tenant.branchId, unit.property.branchId);

    const branchScope = resolveEffectiveBranchScope(user, undefined);

    if (branchScope && tenant.branchId !== branchScope) throw new ForbiddenException();

    if (unit.status !== UnitStatus.VACANT || !!unit.currentLeaseId) {
      throw new BadRequestException('Unit is not vacant');
    }

    const conflicting = await this.leaseRepo.exist({
      where: { unitId: unit.id, status: LeaseStatus.ACTIVE },
    });
    if (conflicting) {
      throw new BadRequestException('Unit already has an active lease');
    }

    const monthlyRent = dto.monthlyRent ?? `${unit.rentAmount}`;

    const deposit = dto.deposit ?? '0';

    let leaseId!: number;

    await this.ds.transaction(async (manager) => {
      const leases = manager.getRepository(Lease);
      const schedules = manager.getRepository(PaymentSchedule);
      const unitsRepo = manager.getRepository(Unit);

      const leaseEntity = leases.create({
        tenantId: tenant.id,
        unitId: unit.id,
        startDate: dto.startDate,
        endDate: dto.endDate,
        monthlyRent,
        deposit,
        status: LeaseStatus.ACTIVE,
        contractFilePath: dto.contractFilePath ?? null,
      });
      const savedLease = await leases.save(leaseEntity);
      leaseId = savedLease.id;

      let cursor = parseDateOnlyUtc(dto.startDate);

      const rows: Partial<PaymentSchedule>[] = [];

      while (
        compareDateOnlyUtc(formatDateOnlyUtc(cursor), dto.endDate) <= 0
      ) {
        rows.push({
          leaseId: savedLease.id,
          dueDate: formatDateOnlyUtc(cursor),
          amountDue: monthlyRent,
          amountPaid: '0',
          status: PaymentScheduleStatus.PENDING,
        });

        cursor = addMonthsUtcPreserveDay(cursor, 1);
      }

      if (!rows.length)
        throw new BadRequestException('Lease has no payment schedules');

      await schedules.save(schedules.create(rows));

      await unitsRepo.update(
        { id: unit.id },
        { status: UnitStatus.OCCUPIED, currentLeaseId: savedLease.id },
      );
    });

    const saved = await this.leaseRepo.findOne({
      where: { id: leaseId },
      relations: [
        'tenant',
        'unit',
        'unit.property',
        'unit.propertyUnitSlot',
        'paymentSchedules',
      ],
    });

    const leaseForEvent = saved!;
    attachUnitNumberFromSlot(leaseForEvent);

    this.emitter.emit(EVENT_LEASE_CREATED, {
      tenant,
      lease: leaseForEvent,
    });

    return leaseForEvent;
  }

  async terminate(user: JwtUserPayload, leaseId: number) {
    if ([Role.ACCOUNTANT, Role.STAFF].includes(user.role)) {
      throw new ForbiddenException();
    }

    const lease = await this.leaseRepo.findOne({
      where: { id: leaseId },
      relations: ['unit', 'tenant'],
    });

    if (!lease) throw new NotFoundException('Lease not found');

    const branchScope = resolveEffectiveBranchScope(user, undefined);

    if (branchScope && lease.tenant.branchId !== branchScope) {
      throw new ForbiddenException();
    }

    if (lease.status !== LeaseStatus.ACTIVE) {
      throw new BadRequestException('Only active leases can be terminated');
    }

    await this.ds.transaction(async (manager) => {
      const leases = manager.getRepository(Lease);
      const schedules = manager.getRepository(PaymentSchedule);
      const unitsRepo = manager.getRepository(Unit);

      lease.status = LeaseStatus.TERMINATED;
      await leases.save(lease);

      await schedules
        .createQueryBuilder()
        .update(PaymentSchedule)
        .set({ status: PaymentScheduleStatus.WAIVED })
        .where('leaseId = :lid', { lid: lease.id })
        .andWhere('status = :pending', {
          pending: PaymentScheduleStatus.PENDING,
        })
        .execute();

      await unitsRepo.update(
        { id: lease.unitId },
        { status: UnitStatus.VACANT, currentLeaseId: null },
      );
    });

    return { id: leaseId, status: LeaseStatus.TERMINATED };
  }
}
