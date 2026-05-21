import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PropertyUnitSlot } from './entities/property-unit-slot.entity';
import { Unit } from './entities/unit.entity';
import { Property } from '../properties/entities/property.entity';
import { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { resolveEffectiveBranchScope } from '../../common/helpers/branch-scope-user.helper';
import { CreatePropertyUnitSlotDto } from './dto/create-property-unit-slot.dto';
import { UpdatePropertyUnitSlotDto } from './dto/update-property-unit-slot.dto';

@Injectable()
export class PropertyUnitSlotsService {
  constructor(
    @InjectRepository(PropertyUnitSlot)
    private readonly slotRepo: Repository<PropertyUnitSlot>,
    @InjectRepository(Property)
    private readonly propertyRepo: Repository<Property>,
    @InjectRepository(Unit)
    private readonly unitRepo: Repository<Unit>,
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

  /**
   * Lists slots for a property with `assignedToUnitId` when a unit already
   * occupies that label (used by the unit form to filter free labels).
   */
  async list(user: JwtUserPayload, propertyId: number) {
    await this.ensurePropertyScoped(user, propertyId);
    const slots = await this.slotRepo.find({
      where: { propertyId },
      order: { sortOrder: 'ASC', label: 'ASC', id: 'ASC' },
    });
    const units = await this.unitRepo.find({
      where: { propertyId },
      select: ['id', 'propertyUnitSlotId'],
    });
    const bySlot = new Map<number, number>();
    for (const u of units) {
      bySlot.set(u.propertyUnitSlotId, u.id);
    }
    return slots.map((s) => ({
      id: s.id,
      propertyId: s.propertyId,
      label: s.label,
      sortOrder: s.sortOrder,
      isActive: s.isActive,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      assignedToUnitId: bySlot.get(s.id) ?? null,
    }));
  }

  async create(
    user: JwtUserPayload,
    propertyId: number,
    dto: CreatePropertyUnitSlotDto,
  ): Promise<PropertyUnitSlot> {
    await this.ensurePropertyScoped(user, propertyId);
    const label = dto.label.trim().slice(0, 50);
    if (!label.length) throw new BadRequestException('Label is required');
    const exists = await this.slotRepo.exist({ where: { propertyId, label } });
    if (exists) {
      throw new ConflictException(`Label "${label}" already exists for this property.`);
    }
    let sortOrder = dto.sortOrder;
    if (sortOrder == null) {
      const maxRow = await this.slotRepo
        .createQueryBuilder('s')
        .select('MAX(s.sortOrder)', 'max')
        .where('s.propertyId = :propertyId', { propertyId })
        .getRawOne<{ max: string | null }>();
      sortOrder = (maxRow?.max != null ? Number(maxRow.max) : -1) + 1;
    }
    const row = this.slotRepo.create({
      propertyId,
      label,
      sortOrder,
      isActive: dto.isActive ?? true,
    });
    return this.slotRepo.save(row);
  }

  async bulkCreate(
    user: JwtUserPayload,
    propertyId: number,
    rawLabels: string[],
  ): Promise<{ created: number; slots: PropertyUnitSlot[] }> {
    await this.ensurePropertyScoped(user, propertyId);
    const maxRow = await this.slotRepo
      .createQueryBuilder('s')
      .select('MAX(s.sortOrder)', 'max')
      .where('s.propertyId = :propertyId', { propertyId })
      .getRawOne<{ max: string | null }>();
    let nextSort = (maxRow?.max != null ? Number(maxRow.max) : -1) + 1;

    const seen = new Set<string>();
    const slots: PropertyUnitSlot[] = [];
    for (const raw of rawLabels) {
      const label = raw.trim().slice(0, 50);
      if (!label.length) continue;
      const key = label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const exists = await this.slotRepo.exist({ where: { propertyId, label } });
      if (exists) continue;
      const row = await this.slotRepo.save(
        this.slotRepo.create({
          propertyId,
          label,
          sortOrder: nextSort++,
          isActive: true,
        }),
      );
      slots.push(row);
    }
    return { created: slots.length, slots };
  }

  async update(
    user: JwtUserPayload,
    propertyId: number,
    slotId: number,
    dto: UpdatePropertyUnitSlotDto,
  ): Promise<PropertyUnitSlot> {
    await this.ensurePropertyScoped(user, propertyId);
    const slot = await this.slotRepo.findOne({ where: { id: slotId, propertyId } });
    if (!slot) throw new NotFoundException('Unit label not found');
    if (dto.label != null) {
      const label = dto.label.trim().slice(0, 50);
      if (!label.length) throw new BadRequestException('Label cannot be empty');
      if (label !== slot.label) {
        const taken = await this.slotRepo.exist({ where: { propertyId, label } });
        if (taken) throw new ConflictException(`Label "${label}" is already used.`);
      }
      slot.label = label;
    }
    if (dto.sortOrder != null) slot.sortOrder = dto.sortOrder;
    if (dto.isActive != null) slot.isActive = dto.isActive;
    return this.slotRepo.save(slot);
  }

  async remove(
    user: JwtUserPayload,
    propertyId: number,
    slotId: number,
  ): Promise<{ id: number }> {
    await this.ensurePropertyScoped(user, propertyId);
    const slot = await this.slotRepo.findOne({ where: { id: slotId, propertyId } });
    if (!slot) throw new NotFoundException('Unit label not found');
    const inUse = await this.unitRepo.exist({ where: { propertyUnitSlotId: slotId } });
    if (inUse) {
      throw new ConflictException(
        'Cannot delete a label while a unit is assigned to it.',
      );
    }
    await this.slotRepo.delete(slotId);
    return { id: slotId };
  }
}
