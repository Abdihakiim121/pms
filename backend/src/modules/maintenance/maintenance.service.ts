import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MaintenanceRequest } from './entities/maintenance-request.entity';
import { Unit } from '../units/entities/unit.entity';
import { Tenant } from '../tenants/entities/tenant.entity';
import { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { resolveEffectiveBranchScope } from '../../common/helpers/branch-scope-user.helper';
import { MaintenanceStatus } from '../../common/enums';
import { CreateMaintenanceDto } from './dto/create-maintenance.dto';
import { UpdateMaintenanceDto } from './dto/update-maintenance.dto';
import { ListMaintenanceQueryDto } from './dto/list-maintenance-query.dto';

@Injectable()
export class MaintenanceService {
  constructor(
    @InjectRepository(MaintenanceRequest)
    private readonly mrRepo: Repository<MaintenanceRequest>,
    @InjectRepository(Unit)
    private readonly unitRepo: Repository<Unit>,
    @InjectRepository(Tenant)
    private readonly tenantRepo: Repository<Tenant>,
  ) {}

  private async assertUnitScoped(user: JwtUserPayload, unitId: number) {
    const unit = await this.unitRepo.findOne({
      where: { id: unitId },
      relations: ['property'],
    });

    if (!unit) throw new NotFoundException('Unit not found');
    if (!unit.property || unit.property.deletedAt) {
      throw new NotFoundException('Property inactive');
    }

    const scope = resolveEffectiveBranchScope(user, undefined);
    if (scope && unit.property.branchId !== scope) {
      throw new ForbiddenException();
    }

    return unit;
  }

  async list(user: JwtUserPayload, query: ListMaintenanceQueryDto) {
    const scope = resolveEffectiveBranchScope(user, query.branchId);

    const qb = this.mrRepo
      .createQueryBuilder('mr')
      .leftJoinAndSelect('mr.unit', 'unit')
      .leftJoinAndSelect('unit.property', 'property')
      .leftJoinAndSelect('mr.tenant', 'tenant')
      .leftJoinAndSelect('mr.assignedTo', 'assignedTo')
      .where('property.deletedAt IS NULL');

    if (scope) qb.andWhere('property.branchId = :bid', { bid: scope });

    if (query.status) qb.andWhere('mr.status = :st', { st: query.status });

    qb.orderBy('mr.createdAt', 'DESC');

    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 15, 100);
    qb.skip((page - 1) * limit).take(limit);

    const [rows, total] = await qb.getManyAndCount();
    return { data: rows, total, page, limit };
  }

  async create(user: JwtUserPayload, dto: CreateMaintenanceDto) {
    const unit = await this.assertUnitScoped(user, dto.unitId);

    if (dto.tenantId != null) {
      const tenant = await this.tenantRepo.findOne({ where: { id: dto.tenantId } });
      if (!tenant || tenant.deletedAt) throw new NotFoundException('Tenant not found');
      if (tenant.branchId !== unit.property.branchId) {
        throw new ForbiddenException('Tenant does not belong to the same branch as the unit');
      }
    }

    const mr = this.mrRepo.create({
      title: dto.title,
      description: dto.description,
      unitId: dto.unitId,
      tenantId: dto.tenantId !== undefined ? dto.tenantId : null,
      cost: dto.cost ?? null,
      assignedToId: dto.assignedToId !== undefined ? dto.assignedToId : null,
      status: MaintenanceStatus.PENDING,
      resolvedAt: null,
    });

    return this.mrRepo.save(mr);
  }

  async update(user: JwtUserPayload, id: number, dto: UpdateMaintenanceDto) {
    const existing = await this.mrRepo.findOne({
      where: { id },
      relations: ['unit', 'unit.property'],
    });

    if (!existing) throw new NotFoundException('Maintenance request not found');

    await this.assertUnitScoped(user, existing.unitId);

    Object.assign(existing, dto);

    if (dto.status === MaintenanceStatus.COMPLETED && !existing.resolvedAt) {
      existing.resolvedAt = new Date();
    }

    return this.mrRepo.save(existing);
  }

  async remove(user: JwtUserPayload, id: number) {
    const existing = await this.mrRepo.findOne({
      where: { id },
      relations: ['unit', 'unit.property'],
    });

    if (!existing) throw new NotFoundException('Maintenance request not found');

    await this.assertUnitScoped(user, existing.unitId);

    await this.mrRepo.delete(id);
    return { id };
  }
}
