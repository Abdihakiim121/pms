import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Unit } from './entities/unit.entity';
import { PropertyUnitSlot } from './entities/property-unit-slot.entity';
import { Property } from '../properties/entities/property.entity';
import { CreateUnitDto } from './dto/create-unit.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';
import { ListUnitsQueryDto } from './dto/list-units-query.dto';
import { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { resolveEffectiveBranchScope } from '../../common/helpers/branch-scope-user.helper';
import { LeaseStatus, UnitStatus } from '../../common/enums';

@Injectable()
export class UnitsService {
  constructor(
    @InjectRepository(Unit)
    private readonly unitRepo: Repository<Unit>,
    @InjectRepository(Property)
    private readonly propertyRepo: Repository<Property>,
    @InjectRepository(PropertyUnitSlot)
    private readonly slotRepo: Repository<PropertyUnitSlot>,
  ) {}

  private async ensurePropertyScoped(
    user: JwtUserPayload,
    propertyId: number,
  ): Promise<Property> {
    const property = await this.propertyRepo.findOne({ where: { id: propertyId } });
    if (!property || property.deletedAt) {
      throw new NotFoundException('Property not found');
    }

    const scope = resolveEffectiveBranchScope(user, undefined);

    if (scope && property.branchId !== scope) {
      throw new ForbiddenException();
    }

    return property;
  }

  /** API shape: keep `unitNumber` as the slot label for existing clients. */
  presentUnit(u: Unit): Record<string, unknown> {
    const slot = u.propertyUnitSlot;
    return {
      id: u.id,
      propertyId: u.propertyId,
      property: u.property,
      propertyUnitSlotId: u.propertyUnitSlotId,
      propertyUnitSlot: slot
        ? {
            id: slot.id,
            label: slot.label,
            sortOrder: slot.sortOrder,
            isActive: slot.isActive,
          }
        : null,
      unitNumber: slot?.label ?? '',
      floor: u.floor,
      bedrooms: u.bedrooms,
      bathrooms: u.bathrooms,
      rentAmount: u.rentAmount,
      status: u.status,
      currentLeaseId: u.currentLeaseId,
      currentLease: u.currentLease,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    };
  }

  private async assertSlotAssignableToUnit(
    user: JwtUserPayload,
    propertyId: number,
    slotId: number,
    excludeUnitId?: number,
  ): Promise<void> {
    await this.ensurePropertyScoped(user, propertyId);
    const slot = await this.slotRepo.findOne({
      where: { id: slotId, propertyId, isActive: true },
    });
    if (!slot) {
      throw new BadRequestException(
        'Unit label not found, inactive, or not part of this property.',
      );
    }
    const qb = this.unitRepo
      .createQueryBuilder('u')
      .where('u.propertyUnitSlotId = :sid', { sid: slotId });
    if (excludeUnitId != null) {
      qb.andWhere('u.id != :ex', { ex: excludeUnitId });
    }
    if (await qb.getExists()) {
      throw new ConflictException(
        'That unit label is already assigned to another unit.',
      );
    }
  }

  async list(user: JwtUserPayload, query: ListUnitsQueryDto) {
    const scope = resolveEffectiveBranchScope(user, query.branchId);

    const qb = this.unitRepo
      .createQueryBuilder('unit')
      .leftJoinAndSelect('unit.property', 'property')
      .leftJoinAndSelect('unit.propertyUnitSlot', 'propertyUnitSlot')
      .leftJoinAndSelect('unit.currentLease', 'currentLease')
      .leftJoinAndSelect('currentLease.tenant', 'tenant');

    qb.where('property.deletedAt IS NULL');

    if (scope) {
      qb.andWhere('property.branchId = :bid', { bid: scope });
    }

    if (query.propertyId) {
      qb.andWhere('unit.propertyId = :pid', { pid: query.propertyId });
    }

    if (query.status) {
      qb.andWhere('unit.status = :st', { st: query.status });
    }

    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, 100);
    qb.orderBy('property.name', 'ASC').addOrderBy('propertyUnitSlot.label', 'ASC');
    qb.skip((page - 1) * limit).take(limit);

    const [rows, total] = await qb.getManyAndCount();
    return {
      data: rows.map((u) => this.presentUnit(u)),
      total,
      page,
      limit,
    };
  }

  async findOne(user: JwtUserPayload, id: number) {
    const unit = await this.unitRepo.findOne({
      where: { id },
      relations: [
        'property',
        'propertyUnitSlot',
        'currentLease',
        'currentLease.tenant',
      ],
    });
    if (!unit) throw new NotFoundException('Unit not found');

    const scope = resolveEffectiveBranchScope(user, undefined);

    if (scope && unit.property.branchId !== scope) throw new ForbiddenException();

    return this.presentUnit(unit);
  }

  async create(user: JwtUserPayload, dto: CreateUnitDto) {
    await this.assertSlotAssignableToUnit(
      user,
      dto.propertyId,
      dto.propertyUnitSlotId,
    );

    const { propertyUnitSlotId, propertyId, ...rest } = dto;
    const entity = this.unitRepo.create({
      propertyId,
      propertyUnitSlotId,
      ...rest,
    });
    const saved = await this.unitRepo.save(entity);
    const full = await this.unitRepo.findOneOrFail({
      where: { id: saved.id },
      relations: [
        'property',
        'propertyUnitSlot',
        'currentLease',
        'currentLease.tenant',
      ],
    });
    return this.presentUnit(full);
  }

  async update(user: JwtUserPayload, id: number, dto: UpdateUnitDto) {
    const unit = await this.unitRepo.findOne({ where: { id } });
    if (!unit) throw new NotFoundException('Unit not found');

    const propertyId = dto.propertyId ?? unit.propertyId;
    const slotId = dto.propertyUnitSlotId ?? unit.propertyUnitSlotId;

    await this.ensurePropertyScoped(user, propertyId);

    if (
      dto.propertyUnitSlotId != null &&
      dto.propertyUnitSlotId !== unit.propertyUnitSlotId
    ) {
      await this.assertSlotAssignableToUnit(
        user,
        propertyId,
        dto.propertyUnitSlotId,
        unit.id,
      );
    }

    if (dto.propertyId != null && dto.propertyId !== unit.propertyId) {
      await this.assertSlotAssignableToUnit(
        user,
        dto.propertyId,
        slotId,
        unit.id,
      );
    }

    Object.assign(unit, dto);
    const saved = await this.unitRepo.save(unit);
    const full = await this.unitRepo.findOneOrFail({
      where: { id: saved.id },
      relations: [
        'property',
        'propertyUnitSlot',
        'currentLease',
        'currentLease.tenant',
      ],
    });
    return this.presentUnit(full);
  }

  async remove(user: JwtUserPayload, id: number) {
    const unit = await this.unitRepo.findOne({
      where: { id },
      relations: ['property'],
    });

    if (!unit) throw new NotFoundException('Unit not found');
    await this.ensurePropertyScoped(user, unit.propertyId);

    if (unit.currentLeaseId !== null) {
      throw new BadRequestException(
        'Cannot delete unit: terminate the active lease first',
      );
    }

    await this.unitRepo.delete(id);
    return { id };
  }

  /** Vacant units available for leasing (within optional branch isolation). */
  async listVacantForLease(branchId?: number): Promise<Unit[]> {
    const qb = this.unitRepo
      .createQueryBuilder('unit')
      .innerJoinAndSelect('unit.property', 'property')
      .leftJoinAndSelect('unit.propertyUnitSlot', 'propertyUnitSlot')
      .where('property.deletedAt IS NULL')
      .andWhere('unit.status = :vacant', { vacant: UnitStatus.VACANT })
      .andWhere(
        `NOT EXISTS (
          SELECT 1 FROM leases lease
          WHERE lease.unitId = unit.id AND lease.status = :active
        )`,
        { active: LeaseStatus.ACTIVE },
      )
      .andWhere('unit.currentLeaseId IS NULL');

    if (branchId) {
      qb.andWhere('property.branchId = :bid', { bid: branchId });
    }

    qb.orderBy('property.name', 'ASC').addOrderBy('propertyUnitSlot.label', 'ASC');

    return qb.getMany();
  }

  async linkCurrentLease(
    unitId: number,
    leaseId: number | null,
    occupied: boolean,
  ) {
    await this.unitRepo.update(
      { id: unitId },
      {
        currentLeaseId: leaseId,
        status: occupied ? UnitStatus.OCCUPIED : UnitStatus.VACANT,
      },
    );
  }
}
