import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { Property } from './entities/property.entity';
import { Unit } from '../units/entities/unit.entity';
import { CreatePropertyDto } from './dto/create-property.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { ListPropertiesQueryDto } from './dto/list-properties-query.dto';
import { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { resolveEffectiveBranchScope } from '../../common/helpers/branch-scope-user.helper';
import { Role, UnitStatus } from '../../common/enums';

@Injectable()
export class PropertiesService {
  constructor(
    @InjectRepository(Property)
    private readonly propertyRepo: Repository<Property>,
    @InjectRepository(Unit)
    private readonly unitRepo: Repository<Unit>,
  ) {}

  private assertBranchMatchesUser(user: JwtUserPayload, branchId: number) {
    if (user.role === Role.SUPER_ADMIN) return;
    if (!user.branchId || user.branchId !== branchId) {
      throw new ForbiddenException('Cannot manage property for this branch');
    }
  }

  async list(user: JwtUserPayload, query: ListPropertiesQueryDto) {
    const scoped = resolveEffectiveBranchScope(user, query.branchId);
    const qb = this.propertyRepo
      .createQueryBuilder('property')
      .leftJoinAndSelect('property.branch', 'branch')
      .where('property.deletedAt IS NULL');

    if (scoped) {
      qb.andWhere('property.branchId = :bid', { bid: scoped });
    }

    if (query.search?.trim()) {
      qb.andWhere('property.name LIKE :s', { s: `%${query.search!.trim()}%` });
    }

    qb.loadRelationCountAndMap('property.unitCount', 'property.units');
    qb.loadRelationCountAndMap(
      'property.occupiedCount',
      'property.units',
      'occupiedUnit',
      (sub) =>
        sub.andWhere('occupiedUnit.status = :occ', {
          occ: UnitStatus.OCCUPIED,
        }),
    );

    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 10, 100);
    qb.orderBy('property.name', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [rows, total] = await qb.getManyAndCount();

    return { data: rows, total, page, limit };
  }

  async findOne(user: JwtUserPayload, id: number) {
    const prop = await this.propertyRepo.findOne({
      where: { id },
      relations: ['units', 'branch'],
    });
    if (!prop || prop.deletedAt) throw new NotFoundException('Property not found');

    const scoped = resolveEffectiveBranchScope(user, undefined);
    if (scoped && prop.branchId !== scoped) throw new ForbiddenException();

    const units = prop.units ?? [];
    const occupied = units.filter((u) => u.status === UnitStatus.OCCUPIED).length;

    return {
      ...prop,
      unitCount: units.length,
      occupiedCount: occupied,
    };
  }

  async create(user: JwtUserPayload, dto: CreatePropertyDto) {
    this.assertBranchMatchesUser(user, dto.branchId);

    const entity = this.propertyRepo.create({
      ...dto,
      images: dto.images ?? [],
      description: dto.description ?? null,
    });
    return this.propertyRepo.save(entity);
  }

  async update(user: JwtUserPayload, id: number, dto: UpdatePropertyDto) {
    const existing = await this.propertyRepo.findOne({ where: { id } });
    if (!existing || existing.deletedAt) throw new NotFoundException();

    const nextBranchId = dto.branchId ?? existing.branchId;
    this.assertBranchMatchesUser(user, nextBranchId);
    Object.assign(existing, {
      ...dto,
      branchId: nextBranchId,
      images:
        dto.images !== undefined ? dto.images : existing.images ?? [],
      description:
        dto.description !== undefined ? dto.description : existing.description,
    });

    return this.propertyRepo.save(existing);
  }

  async remove(user: JwtUserPayload, id: number) {
    const existing = await this.propertyRepo.findOne({ where: { id } });
    if (!existing || existing.deletedAt) throw new NotFoundException();
    this.assertBranchMatchesUser(user, existing.branchId);

    const hasActiveLease = await this.unitRepo.exist({
      where: { propertyId: id, currentLeaseId: Not(IsNull()) },
    });
    if (hasActiveLease) {
      throw new BadRequestException(
        'Cannot delete property: terminate all active leases first',
      );
    }

    await this.propertyRepo.softRemove(existing);
    return { id };
  }
}
