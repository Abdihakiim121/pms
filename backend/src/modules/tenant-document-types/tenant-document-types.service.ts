import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TenantDocumentType } from '../tenants/entities/tenant-document-type.entity';
import { TenantDocument } from '../tenants/entities/tenant-document.entity';
import { CreateTenantDocumentTypeDto } from './dto/create-tenant-document-type.dto';
import { UpdateTenantDocumentTypeDto } from './dto/update-tenant-document-type.dto';

@Injectable()
export class TenantDocumentTypesService {
  constructor(
    @InjectRepository(TenantDocumentType)
    private readonly typeRepo: Repository<TenantDocumentType>,
    @InjectRepository(TenantDocument)
    private readonly docRepo: Repository<TenantDocument>,
  ) {}

  listAll(): Promise<TenantDocumentType[]> {
    return this.typeRepo.find({
      order: { sortOrder: 'ASC', id: 'ASC' },
    });
  }

  async create(dto: CreateTenantDocumentTypeDto): Promise<TenantDocumentType> {
    const exists = await this.typeRepo.exist({
      where: { code: dto.code },
    });
    if (exists) {
      throw new ConflictException(`Document type code "${dto.code}" already exists`);
    }
    const row = this.typeRepo.create({
      code: dto.code,
      name: dto.name,
      description: dto.description ?? null,
      isActive: dto.isActive ?? true,
      sortOrder: dto.sortOrder ?? 0,
    });
    return this.typeRepo.save(row);
  }

  async update(
    id: number,
    dto: UpdateTenantDocumentTypeDto,
  ): Promise<TenantDocumentType> {
    const row = await this.typeRepo.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Document type not found');

    if (dto.code != null && dto.code !== row.code) {
      const taken = await this.typeRepo.exist({ where: { code: dto.code } });
      if (taken) {
        throw new ConflictException(`Document type code "${dto.code}" already exists`);
      }
    }

    Object.assign(row, dto);
    return this.typeRepo.save(row);
  }

  async remove(id: number): Promise<{ id: number }> {
    const row = await this.typeRepo.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Document type not found');

    const inUse = await this.docRepo.exist({ where: { documentTypeId: id } });
    if (inUse) {
      throw new ConflictException(
        'This type is linked to uploaded tenant documents. Set it inactive instead of deleting.',
      );
    }

    await this.typeRepo.delete(id);
    return { id };
  }
}
